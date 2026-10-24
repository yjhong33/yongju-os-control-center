// Local configuration generation only; never logs in, creates resources, migrates or deploys.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';

const file=process.argv[2];if(!file)throw Error('Usage: node scripts/prepare-cloudflare.mjs <private-settings.json>');
const settings=JSON.parse(readFileSync(file,'utf8'));
if(!/^[a-f0-9]{32}$/.test(settings.accountId??'') || !/^[a-f0-9-]{36}$/.test(settings.databaseId??'') || settings.databaseId.startsWith('00000000-'))throw Error('Confirmed new account/DB identifiers required');
if(settings.databaseName!=='yongju-os-private-trial')throw Error('Only the new trial DB is allowed');
const vars={OIDC_OWNER_EMAIL:settings.ownerEmail,PUBLIC_ORIGIN:settings.publicOrigin,BE8_NOTION_ENABLED:'disabled',...(settings.ownerSub?{OIDC_OWNER_SUB:settings.ownerSub}:{})};
if(!/^https:\/\/yongju-os-private-trial\.[a-z0-9-]+\.workers\.dev$/.test(vars.PUBLIC_ORIGIN)||!/^[-_.a-zA-Z0-9]+@gmail\.com$/i.test(vars.OIDC_OWNER_EMAIL))throw Error('Exact trial origin and owner Gmail required');
// GOOGLE_OIDC_CLIENT_ID/SECRET and OIDC_SESSION_KEY are registered separately as server secrets.
const built=JSON.parse(readFileSync('dist/server/wrangler.json','utf8'));
if(built.assets?.run_worker_first!==true||built.preview_urls!==false||built.observability?.enabled!==false)throw Error('Unsafe build configuration');
const out=resolve('.sites-runtime/cloudflare-deploy/wrangler.json');
const config={...built,account_id:settings.accountId,vars,main:resolve('dist/server/index.js'),assets:{...built.assets,directory:resolve('dist/client')},d1_databases:[{binding:'DB',database_name:settings.databaseName,database_id:settings.databaseId,migrations_dir:resolve('drizzle')}]};
mkdirSync(dirname(out),{recursive:true,mode:0o700});writeFileSync(out,JSON.stringify(config,null,2)+'\n',{mode:0o600});
console.log('Prepared private local config only; no remote operation performed.');
