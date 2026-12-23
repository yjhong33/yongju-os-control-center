// Friends' Worker ("curlio") on the owner's Cloudflare account: a separate Worker and D1 database
// built from the same source with APP_EDITION=friends. The private trial Worker and its D1 are never touched.
//
//   node scripts/friends-deploy.mjs build     build with APP_EDITION=friends and check the bundles
//   node scripts/friends-deploy.mjs migrate   create the D1 database if missing, apply drizzle/ migrations
//   node scripts/friends-deploy.mjs deploy    build + check, then upload the Worker (only the morning 고비 알림 Cron)
//
// Requires CLOUDFLARE_API_TOKEN (and CLOUDFLARE_ACCOUNT_ID when the token sees several accounts).
// Secrets are set separately and never read here: GOOGLE_OIDC_CLIENT_ID, GOOGLE_OIDC_CLIENT_SECRET,
// OIDC_SESSION_KEY, OIDC_OWNER_EMAIL, OIDC_ALLOWED_EMAILS, and for each friend's own Google Calendar
// GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET, CALENDAR_TOKEN_KEY, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET,
// GMAIL_TOKEN_KEY and OIDC_INVITE_CODE (self sign-up through /join?code=…), and for Kakao sign-in (D-020)
// KAKAO_CLIENT_ID (REST API key) and KAKAO_CLIENT_SECRET.
import {spawnSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkFriendsBundle} from './friends-bundle-check.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const WORKER=process.env.FRIENDS_WORKER_NAME||'curlio';
const DATABASE=process.env.FRIENDS_D1_NAME||'curlio-friends';
const ORIGIN=process.env.FRIENDS_PUBLIC_ORIGIN||`https://${WORKER}.yongju5138.workers.dev`;
const PRIVATE_TRIAL=new Set(['yongju-os-private-trial','e04c7fec-66e9-439c-8c06-4ffd786b3bf1']);
const wrangler=path.join(root,'node_modules/wrangler/bin/wrangler.js');
const [command]=process.argv.slice(2);

function run(args,{capture=false,env=process.env}={}){
 const r=spawnSync(process.execPath,args,{cwd:root,env,stdio:capture?['inherit','pipe','pipe']:'inherit',encoding:'utf8'});
 if(r.status!==0){if(capture)process.stderr.write((r.stderr||'')+(r.stdout||''));process.exit(r.status??1);}
 return capture?r.stdout:'';
}
function guard(){if(PRIVATE_TRIAL.has(WORKER)||PRIVATE_TRIAL.has(DATABASE))throw Error('Refusing to target the private trial Worker or its database');}
function databases(){const out=run([wrangler,'d1','list','--json'],{capture:true});return JSON.parse(out.slice(out.indexOf('[')));}
function databaseId({create}){
 let db=databases().find(d=>d.name===DATABASE);
 if(!db&&create){run([wrangler,'d1','create',DATABASE]);db=databases().find(d=>d.name===DATABASE);}
 if(!db)throw Error(`D1 database ${DATABASE} not found; run migrate first`);
 const id=db.uuid??db.id;if(PRIVATE_TRIAL.has(id))throw Error('Resolved the private trial database');return id;
}
async function writeConfig(id){
 const config=JSON.parse(await readFile(path.join(root,'dist/server/wrangler.json'),'utf8'));
 config.name=WORKER;
 if(process.env.CLOUDFLARE_ACCOUNT_ID)config.account_id=process.env.CLOUDFLARE_ACCOUNT_ID;
 config.main=path.join(root,'dist/server/index.js');
 config.assets={...config.assets,directory:path.join(root,'dist/client')};
 config.d1_databases=[{binding:'DB',database_name:DATABASE,database_id:id,migrations_dir:path.join(root,'drizzle')}];
 config.triggers={crons:['30 22 * * *']}; // only the morning 고비 알림 (2026-12-08); no owner Gmail/Notion/notice jobs
 config.workers_dev=true;config.preview_urls=false;
 // read_only: Google Calendar may be configured (per-user connections, explicit manual writes only); Notion stays off.
 config.vars={BE8_NOTION_ENABLED:'disabled',TRIAL_EXTERNAL_MODE:'read_only',PUBLIC_ORIGIN:ORIGIN,GOOGLE_CALENDAR_REDIRECT_URI:`${ORIGIN}/api/calendar/callback`,GMAIL_REDIRECT_URI:`${ORIGIN}/api/gmail/callback`,
  // Friends stay signed in for 14 idle days (60 days at most); the installed app is not asked to log in every 30 minutes.
  OIDC_SESSION_IDLE_TTL:'1209600',OIDC_SESSION_ABSOLUTE_TTL:'5184000',
  // New people land on /onboarding before any screen is drawn (no Home flash).
  ONBOARDING_GATE:'on',
  // Anyone with the link can sign up with Google (owner, 2026-11-26); /join?code=… links keep working.
  OIDC_OPEN_SIGNUP:'on'};
 config.keep_vars=false;
 delete config.previews;delete config.env;delete config.routes;delete config.route;
 const dir=path.join(root,'.sites-runtime/friends-deploy');await mkdir(dir,{recursive:true});
 const file=path.join(dir,'wrangler.json');await writeFile(file,JSON.stringify(config,null,2)+'\n',{mode:0o600});return file;
}
async function build(){
 run([path.join(root,'scripts/build-private-trial.mjs')],{env:{...process.env,APP_EDITION:'friends'}});
 spawnSync('git',['checkout','--','lib/projects/dev-history.generated.json'],{cwd:root});
 const hits=await checkFriendsBundle();
 if(hits.length){console.error('Owner-only content found in the friends build:\n'+hits.join('\n'));process.exit(1);}
 console.log('Friends bundle check passed.');
}
guard();
if(command==='build')await build();
else if(command==='migrate'){const id=databaseId({create:true});const file=await writeConfig(id);process.env.CI??='1';run([wrangler,'d1','migrations','apply',DATABASE,'--remote','--config',file]);}
else if(command==='deploy'){await build();const id=databaseId({create:false});const file=await writeConfig(id);run([wrangler,'deploy','--config',file]);console.log(`\nFriends' Worker deployed: ${ORIGIN}`);}
else{console.error('Usage: node scripts/friends-deploy.mjs <build|migrate|deploy>');process.exit(1);}
