import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {sealGmail} from '../lib/gmail/crypto.mjs';
import {GMAIL_READ_SCOPE} from '../lib/gmail/transport.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='http://127.0.0.1:5429',key=Buffer.alloc(32,47).toString('base64url'),owner='google:synthetic-google-owner',ids=['daily00029','daily00030','daily00031'],requests=[];
const h=await oidcWorkerFixture({origin,port:5429,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GMAIL_TOKEN_KEY:key,GMAIL_CLIENT_ID:'fixture',GMAIL_CLIENT_SECRET:'fixture',GMAIL_REDIRECT_URI:origin+'/api/gmail/callback'},outbound:async(url,opts)=>{
 const u=new URL(url);if(u.hostname==='oauth2.googleapis.com'&&new URLSearchParams(opts.body).get('grant_type')==='refresh_token')return Response.json({access_token:'fixture',scope:GMAIL_READ_SCOPE});
 if(u.hostname!=='gmail.googleapis.com')return null;requests.push(u.pathname);
 if(u.pathname.endsWith('/profile'))return Response.json({emailAddress:'owner@gmail.com'});
 if(u.pathname.endsWith('/labels'))return Response.json({labels:[{id:'Label_1',name:'Daily',type:'user'}]});
 const id=u.pathname.split('/').at(-1);assert.ok(ids.includes(id));const day=29+ids.indexOf(id),date=`2026-10-${day-5}`;
 return Response.json({id,threadId:id,labelIds:['Label_1'],internalDate:String(Date.parse(date+'T00:00:00Z')),payload:{mimeType:'text/html',headers:[{name:'Subject',value:'[Daily 브리핑] '+date},{name:'From',value:'owner@gmail.com'},{name:'To',value:'owner@gmail.com'}],body:{data:Buffer.from(`<h1>Daily 브리핑</h1><p>${date}</p><h2>D · Lam FPE 스터디 — Day ${day}</h2><p>${'Synthetic learning. '.repeat(35)}</p><h2>C · 시장</h2><p>not learning</p>`).toString('base64url')}}});
}});let browser;
try{
 await h.login();const db=h.db();await db.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('lam',?,'LAM','active','1','1')").bind(owner).run();
 await db.prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation) VALUES(?,?,?,'connected',1)").bind(owner,await sealGmail('refresh',key,owner),GMAIL_READ_SCOPE).run();
 await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,'Label_1','Daily','lam','lam_study',1,1,1,1)").bind(owner).run();
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});const c=await browser.newContext();const cookie=h.session().split(';')[0],i=cookie.indexOf('=');await c.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();
 for(let attempt=0;attempt<2;attempt++){
  await p.goto(origin+'/api/gmail/reprocess-learning');await p.getByLabel(/Message IDs/).fill(ids.join('\n'));await p.getByRole('button',{name:'Recover selected learning sections'}).click();
  const result=JSON.parse(await p.locator('pre').innerText());assert.equal(result.ok,true);assert.equal(result.scheduledRun,false);assert.equal(result.lessons.length,3);assert.ok(result.results.every(r=>attempt===0?r.importedSections===1:r.duplicateSections===1));
 }
 assert.equal((await db.prepare("SELECT count(*) AS n FROM library_items WHERE user_id=? AND kind='learning_sheet'").bind(owner).first()).n,3);assert.ok(requests.every(path=>!path.endsWith('/messages')),'no mailbox/list query');
 mkdirSync('.sites-runtime/lam-recovery-browser',{recursive:true});await p.screenshot({path:'.sites-runtime/lam-recovery-browser/retry.png',fullPage:true});
 console.log('PASS built Worker owner recovery form: 3 explicit messages, original label checks, append-only save, retry duplicates=3, no mailbox list or schedule mutation');
}finally{await browser?.close();await h.close();}
