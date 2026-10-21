// Built private Worker + real app APIs + isolated D1. Google endpoints are SYNTHETIC wire responses only.
// Never reads a real mailbox or creates a real Google event.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seal} from '../lib/calendar/crypto.mjs';
import {scope,emailScope} from '../lib/calendar/transport.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const origin='https://yj.test',key=randomBytes(32).toString('base64url'),events=new Map(),sent=[];
const SCOPE=scope+' '+emailScope;
const outbound=async(url,{method,body})=>{
 const u=new URL(url);
 if(u.href==='https://oauth2.googleapis.com/token'&&new URLSearchParams(body).get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar-access',scope:SCOPE});
 if(u.href==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(u.host!=='www.googleapis.com'||!u.pathname.startsWith('/calendar/v3/calendars/primary/events'))return null;
 if(method==='POST'){const payload=JSON.parse(body);sent.push({url,body:payload});assert.equal(u.searchParams.get('sendUpdates'),'none');assert.equal(payload.attendees,undefined);assert.deepEqual(payload.reminders,{useDefault:false});const event={...payload,etag:'synthetic-etag',organizer:{self:true,email:'owner@gmail.com'},status:'confirmed'};events.set(event.id,event);return Response.json(event);}
 const id=u.pathname.split('/events/')[1];return id?Response.json(events.get(id)??{},{status:events.has(id)?200:404}):Response.json({items:[...events.values()]});
};
const h=await oidcWorkerFixture({origin,outbound,bindings:{GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-secret-not-real',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:key,TRIAL_EXTERNAL_MODE:'read_only',TRIAL_CALENDAR_MODE:'synthetic_write'}});
const J={'content-type':'application/json'};
const api=async(path,body,method='POST')=>{const r=await h.fetch(path,{method:body===undefined?'GET':method,headers:J,...(body===undefined?{}:{body:JSON.stringify(body)})});const data=await r.json();assert.ok(r.ok,path+' '+JSON.stringify(data));return data;};
const out='.sites-runtime/ux08-backend-test';mkdirSync(out,{recursive:true});let browser;
try{
 assert.equal((await h.login()).status,303);
 const project=(await api('/api/life',{type:'project',title:'[합성 테스트] Lam backend 검증',status:'active'})).item;
 const owner=(await h.db().prepare('SELECT user_id AS owner FROM life_projects WHERE id=?').bind(project.id).first()).owner;
 await api('/api/project-modules/'+project.id,{module:'lam',expectedVersion:null},'PUT');
 const cipher=await seal('synthetic-refresh-only',key,owner);
 await h.db().prepare("INSERT INTO calendar_connection(user_id,token_enc,scopes,state,generation,last_success_at,source) VALUES(?,?,?,'connected',1,?,'google_remote')").bind(owner,cipher,SCOPE,Date.now()).run();
 const baseline=(await api('/api/projects')).items.find(p=>p.id===project.id);
 await api('/api/projects/'+project.id,{expectedVersion:baseline.version,pinned:true,plannedOn:'2026-11-02',targetDate:'2026-11-03'},'PATCH');
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844}});
 await context.route(origin+'/**',async route=>{const q=route.request(),headers=await q.allHeaders();delete headers['content-length'];const response=await h.dispatch(q.url(),{method:q.method(),headers,...(['GET','HEAD'].includes(q.method())?{}:{body:q.postDataBuffer()})});const hs={};response.headers.forEach((v,k)=>{if(k!=='set-cookie')hs[k]=v;});if(response.headers.getSetCookie().length)hs['set-cookie']=response.headers.getSetCookie().join('\n');await route.fulfill({status:response.status,headers:hs,body:Buffer.from(await response.arrayBuffer())});});
 await context.route(/^https:\/\/fonts\./,r=>r.abort());
 const ck=h.session().split(';')[0],split=ck.indexOf('=');await context.addCookies([{name:ck.slice(0,split),value:ck.slice(split+1),domain:'yj.test',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/');await page.getByRole('heading',{name:'Today',exact:true}).waitFor();
 assert.equal(await page.getByRole('heading',{name:/^(지금 할 일|Now)$/}).count(),0);
 await page.getByRole('button',{name:'Add event',exact:true}).click();
 let editor=page.locator('form').filter({has:page.getByRole('heading',{name:'New event',exact:true})});
 await editor.getByLabel('Title',{exact:true}).fill('[합성 테스트] 홈에서 수동 일정');await editor.getByLabel('All day',{exact:true}).check();await editor.getByRole('button',{name:'Save',exact:true}).click();
 await page.getByText('[합성 테스트] 홈에서 수동 일정',{exact:true}).first().waitFor();assert.equal(sent.length,1);
 const op=(await h.db().prepare('SELECT id FROM calendar_write_ops WHERE user_id=?').bind(owner).first()).id;
 const operation=await api('/api/calendar/operations/'+op);assert.equal(operation.operation.state,'succeeded');assert.equal(events.size,1);
 await page.screenshot({path:out+'/home-created-390.png',fullPage:true});
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
 await page.goto(origin+'/calendar?date='+today+'&view=day');await page.getByRole('button',{name:'Add event',exact:true}).click();
 editor=page.locator('form').filter({has:page.getByRole('heading',{name:'New event',exact:true})});await editor.getByLabel('Title',{exact:true}).fill('[합성 테스트] 캘린더에서 수동 일정');await editor.getByRole('button',{name:'Save',exact:true}).click();
 await page.getByText('[합성 테스트] 캘린더에서 수동 일정',{exact:true}).first().waitFor();assert.equal(sent.length,2);assert.equal(events.size,2);
 await page.goto(origin+'/projects?id='+project.id+'&pt=onboarding');
 await page.locator('button.v2-prog-check[aria-pressed=false]').first().click();
 await page.locator('button.v2-prog-check[aria-pressed=true]').first().waitFor();
 let rows=(await api('/api/lam-onboarding?projectId='+project.id)).items;const reviewed=rows.find(i=>i.reviewed);assert.ok(reviewed);assert.ok(reviewed.reviewedAt);
 await page.reload();await page.locator('button.v2-prog-check[aria-pressed=true]').first().waitFor();await page.locator('button.v2-prog-check[aria-pressed=true]').first().click();await page.waitForFunction(()=>!document.querySelector('button.v2-prog-check[aria-pressed=true]'));
 rows=(await api('/api/lam-onboarding?projectId='+project.id)).items;assert.equal(rows.find(i=>i.sourceId===reviewed.sourceId).reviewed,false);
 // A prior review of a now-confirmed source revision must still offer re-review and undo.
 const confirmed=(await api('/api/lam-onboarding?projectId='+project.id)).items.find(i=>i.certainty==='confirmed');
 await h.db().prepare('INSERT INTO lam_source_reviews(user_id,project_id,source_id,source_revision,reviewed,reviewed_at,version,updated_at) VALUES(?,?,?,?,1,?,1,?)').bind(owner,project.id,confirmed.sourceId,'prior-source-revision','2026-10-01T00:00:00.000Z','2026-10-01T00:00:00.000Z').run();
 await page.reload();await page.getByText('Changed · review again',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Mark '+confirmed.title+' as reviewed',exact:true}).click();
 const confirmedUndo=page.getByRole('button',{name:confirmed.title+' reviewed. Undo review',exact:true});await confirmedUndo.waitFor();
 let checked=(await api('/api/lam-onboarding?projectId='+project.id)).items.find(i=>i.sourceId===confirmed.sourceId);assert.equal(checked.reviewed,true);assert.equal(checked.needsReview,false);assert.equal(checked.certainty,'confirmed');
 await confirmedUndo.click();await page.waitForFunction(()=>!document.querySelector('button.v2-prog-check[aria-pressed=true]'));
 const unchanged=(await api('/api/projects')).items.find(p=>p.id===project.id);assert.equal(unchanged.plannedOn,'2026-11-02');assert.equal(unchanged.targetDate,'2026-11-03');assert.equal(unchanged.pinned,true);
 await page.screenshot({path:out+'/lam-reviewed-390.png',fullPage:true});
 // A connected legacy grant keeps data but exposes the direct reauthorization action without disconnecting.
 await h.db().prepare('UPDATE calendar_connection SET scopes=? WHERE user_id=?').bind(scope,owner).run();
 await page.goto(origin+'/settings#gcal-h');const reconnect=page.getByRole('link',{name:'Reconnect Google Calendar',exact:true});await reconnect.waitFor();assert.equal(await reconnect.getAttribute('href'),'/api/calendar/connect');
 assert.equal(events.size,2,'no extra event was generated for a reauthorization check');
 assert.equal((await h.dispatch(origin+'/api/lam-onboarding?projectId='+project.id)).status,401);assert.deepEqual(errors,[]);
 console.log('UX-08 integrated Worker flows PASS: home/calendar manual creation, Lam review save/cancel/reload, date/pin preservation; Google wire SYNTHETIC ONLY.');
}finally{await browser?.close();await h.close();}
