// UX-18: brand positions, start screen, Today sync state, Next Actions 2-column cards, Edit Home (order, cancel, save,
// failure, conflict, restore default, reload), project icon/colour/description, Mail Library labels, mail dates,
// 지원 사업, note delete/undo/failure, LAM diary sections, overflow and bottom bar.
// Built Worker + isolated D1 + synthetic owner + installed Chrome (emulation, not a real Android device).
// LOCAL FAKES (labelled, not live evidence): Google OAuth/Calendar/Gmail endpoints are answered in-process with synthetic
// data; /api/display-settings is answered by the TEST-ONLY contract mock (tests/ux18-contract-mock.mjs) while Codex's
// route is not in this branch (the mock steps aside as soon as the Worker answers anything but 404).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,existsSync,readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {sealGmail} from '../lib/gmail/crypto.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx18} from './ux18-seed.mjs';
import {today,shift} from './ux09-seed.mjs';
import {createDisplaySettingsMock} from './ux18-contract-mock.mjs';
import {selectionScope} from '../lib/calendar/api.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5383),origin=`http://127.0.0.1:${port}`,out='docs/evidence/ux-18/after';mkdirSync(out,{recursive:true});
const GKEY=randomBytes(32).toString('base64url'),GMAIL='gmail-fixture.apps.googleusercontent.com',GSCOPE='https://www.googleapis.com/auth/gmail.readonly';
const gevent=(id,summary,start,end,allDay)=>({id,etag:'"'+id+'"',status:'confirmed',summary,start:allDay?{date:start}:{dateTime:start},end:allDay?{date:end}:{dateTime:end},organizer:{self:true},htmlLink:null});
const calendarItems=[gevent('ux18allday','[합성] 종일 일정 · 워크숍',today,shift(today,1),true),gevent('ux18timed','[합성] 시간 일정 · 특허법인 통화',`${today}T10:00:00+09:00`,`${today}T11:00:00+09:00`,false),gevent('ux18multi','[합성] 여러 날 출장',shift(today,2),shift(today,4),true)];
const gmailLabels=[{id:'INBOX',name:'INBOX',type:'system',messagesTotal:9},{id:'Label_31',name:'합성 지원사업',type:'user',messagesTotal:3},{id:'Label_32',name:'합성 특허법인',type:'user',messagesTotal:5},{id:'Label_91',name:'합성 특허',type:'user',messagesTotal:4}];
let calendarSyncs=0;
const outbound=async(url,{method,body})=>{
 const u=new URL(url);
 if(u.href==='https://oauth2.googleapis.com/token'&&method==='POST'){const p=new URLSearchParams(body);
  if(p.get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar',refresh_token:'synthetic-refresh',scope:selectionScope+' email openid',expires_in:3600});
  if(p.get('client_id')===GMAIL)return Response.json({access_token:'synthetic-gmail',refresh_token:'synthetic-gmail-refresh',scope:GSCOPE,expires_in:3600});}
 if(u.href==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(u.href.startsWith('https://www.googleapis.com/calendar/v3/users/me/calendarList'))return Response.json(u.pathname.includes('/calendarList/')?{id:'primary',accessRole:'owner'}:{items:[{id:'primary',summary:'primary',accessRole:'owner',primary:true}]});
 if(u.href.startsWith('https://www.googleapis.com/calendar/v3/calendars/')){calendarSyncs++;return Response.json({items:calendarItems});}
 if(u.host==='gmail.googleapis.com'){const path=u.pathname.replace('/gmail/v1/users/me/','');
  if(path==='profile')return Response.json({emailAddress:'owner@gmail.com'});
  if(path==='labels')return Response.json({labels:gmailLabels});
  if(path==='messages')return Response.json({resultSizeEstimate:0});
  return Response.json({error:{code:404}},{status:404});}
 return null;
};
const h=await oidcWorkerFixture({origin,port,outbound,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-only',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:Buffer.alloc(32,9).toString('base64url'),
 GMAIL_CLIENT_ID:GMAIL,GMAIL_CLIENT_SECRET:'synthetic-gmail-secret-not-real',GMAIL_TOKEN_KEY:GKEY,GMAIL_REDIRECT_URI:origin+'/api/gmail/callback'}});
const J={'content-type':'application/json'};let browser;
const browser0=async()=>browser??=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
const api=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
try{
 assert.equal((await h.login()).status,303);
 const s=await seedUx18(h);
 await browser0();
 // Real connect flows against the synthetic Google endpoints (server-side; no consent page is opened).
 for(const svc of ['calendar']){const c=await h.fetch(`/api/${svc}/connect${svc==='calendar'?'?select=true':''}`),loc=c.headers.get('location');assert.ok(loc,svc+' connect redirect '+c.status+' '+await c.clone().text());
  const state=new URL(loc).searchParams.get('state'),cb=await h.fetch(`/api/${svc}/callback?code=synthetic&state=${encodeURIComponent(state)}`,{headers:{cookie:[h.session(),`yj_${svc}_state=${state}`].filter(Boolean).join('; ')}});assert.ok([302,303].includes(cb.status),svc+' callback '+cb.status+' '+await cb.text());}
 // Gmail: a connected owner row sealed with the app's own sealGmail (the HTTPS-only OAuth redirect can't run on this
 // port-based fixture). Labels and status are then read through the real Gmail routes from the synthetic endpoint.
 {const o=s.owner;await h.db().prepare("INSERT INTO gmail_connection(user_id,token_enc,scopes,state,generation,last_read_at,failure) VALUES(?,?,?,'configured',1,NULL,NULL)").bind(o,await sealGmail('synthetic-gmail-refresh',GKEY,o),GSCOPE).run();}
 // Mail dates: one row the server added from a clear date (agent_assisted) and one candidate whose date isn't clear.
 const owner=s.owner,now=Date.now(),db=h.db();
 await db.prepare("INSERT INTO project_mail_actions(user_id,id,project_id,message_id,action_key,title,evidence_excerpt,due_on,due_state,due_evidence,state,created_by,version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)")
  .bind(owner,'ux18-auto',s.pat.id,'m-a1','auto-1','[합성] 청구서 결제','출원인변경 신청이 완료되어 청구서를 보내드립니다.',shift(today,5),'confirmed','2026-10-28','candidate','agent_assisted',now,now).run();
 await db.prepare("INSERT INTO project_mail_actions(user_id,id,project_id,message_id,action_key,title,evidence_excerpt,due_on,due_state,due_evidence,state,created_by,version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,NULL,?,?,?,?,1,?,?)")
  .bind(owner,'ux18-cand',s.pat.id,'m-c1','cand-1','[합성] 2027 공고 일정 확인','2027년 공고 일정은 아직 발표되지 않았습니다.','uncertain','아직 발표되지 않았습니다','candidate','agent_assisted',now,now).run();
 await api(`/api/project-mail-actions/ux18-auto`,{expectedVersion:1,state:'open',confirmed:true},'PATCH');
 // 지원 사업: one tracked notice that is open now (dates checked by the owner) and one upcoming.
 const prog=(await api('/api/project-programs',{projectId:s.pat.id,title:'[합성] 2027 예비창업패키지',targetYear:2027,sourceUrl:'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=999001',eligibilityChecklist:['[합성] 사업자등록 없음','[합성] 만 39세 이하'],requiredMaterials:['[합성] 사업계획서']})).item;
 await api(`/api/project-programs/${prog.id}`,{expectedVersion:prog.version,applicationOpensOn:shift(today,-2),applicationClosesOn:shift(today,5),datesConfirmed:true},'PATCH');
 const prog2=(await api('/api/project-programs',{projectId:s.pat.id,title:'[합성] 창업성장기술개발 디딤돌',targetYear:2027,sourceUrl:'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=999002',eligibilityChecklist:[],requiredMaterials:[]})).item;
 await api(`/api/project-programs/${prog2.id}`,{expectedVersion:prog2.version,applicationOpensOn:shift(today,10),applicationClosesOn:shift(today,30),datesConfirmed:true},'PATCH');

 // Codex's display-settings route, when present in this build: first the honest "not available" state before its pending
 // table exists (503 schema_required), then the table is created in this isolated D1 only (test setup, not a migration).
 const pending=new URL('../db/pending/0024_account_display_settings.sql',import.meta.url).pathname,realSettings=existsSync(pending);
 if(realSettings){assert.equal((await h.fetch('/api/display-settings')).status,503,'schema_required before the table exists');
  const b=await browser0();const c=await b.newContext({viewport:{width:390,height:844}}),ck0=h.session().split(';')[0],i0=ck0.indexOf('=');
  await c.addCookies([{name:ck0.slice(0,i0),value:ck0.slice(i0+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});await p.getByRole('button',{name:'Edit Home'}).click();
  await p.getByText('Saving your layout isn’t available yet, so Home uses the default order.').waitFor();assert.ok(await p.getByRole('button',{name:'Save',exact:true}).isDisabled(),'no fake save');
  await p.screenshot({path:`${out}/edit-home-schema-required-390.png`,fullPage:true});await c.close();
  for(const stmt of readFileSync(pending,'utf8').split(';').map(x=>x.replace(/^--.*$/gm,'').trim()).filter(Boolean))await h.db().prepare(stmt).run();
  assert.equal((await h.fetch('/api/display-settings')).status,200,'real route after table setup');}
 const ids=(await (await h.fetch('/api/projects')).json()).items.map(p=>p.id),mock=createDisplaySettingsMock({projectIds:ids,listIds:async()=>(await (await h.fetch('/api/projects')).json()).items.map(p=>p.id)});
 // Both modes read the same way: the stored document (real route or mock), every PUT body the browser sent, one injected
 // failure, and a conflict made by a save from "another device" (a server-side PUT) or a version bump in the mock.
 const settings=async()=>realSettings?(await (await h.fetch('/api/display-settings')).json()).item:mock.item();
 const puts=[];let failOnce=null;
 const otherDevice=async()=>{if(!realSettings){mock.state.version++;return;}const it=await settings();await api('/api/display-settings',{expectedVersion:it.version,sectionOrder:it.sectionOrder,projectOrder:it.projectOrder,projectAppearance:it.projectAppearance},'PUT');};
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const ctx=async(width,theme='dark',height=844)=>{const c=await browser.newContext({viewport:{width,height},isMobile:width<1024,hasTouch:width<1024,deviceScaleFactor:2});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);if(!realSettings)await mock.attach(c);
  await c.route('**/api/display-settings',async r=>{if(r.request().method()==='PUT'){puts.push(JSON.parse(r.request().postData()||'{}'));if(failOnce){const f=failOnce;failOnce=null;return r.fulfill({status:f.status,contentType:'application/json',body:JSON.stringify({ok:false,code:f.code})});}}return r.fallback();});return c;};
 const noOverflow=async(p,label)=>{const o=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bar:getComputedStyle(document.querySelector('.v2-tabs')).position}));
  assert.ok(o.sw<=o.cw,`${label}: horizontal overflow ${o.sw}>${o.cw}`);assert.equal(o.bar,'fixed',label+': bottom bar fixed');};

 // 1. Brand positions + start screen. Manifest/title keep "YH manager"; header says "Yongju Hong"; the cold start shows
 //    [Y icon][YH] centred, painted dark first and repainted Light before paint in a Light browser tab.
 const manifest=await (await h.fetch('/manifest.webmanifest')).json();assert.equal(manifest.name,'YH manager');
 const shell=await (await h.fetch('/')).text();assert.ok(shell.includes('<title>YH manager</title>'),'document title');
 assert.ok(shell.includes('yh-launch')&&shell.includes('yh-mark'),'static shell starts with the start screen');assert.ok(!/[가-힣]{2,}|합성/.test(shell),'no user data in the shell');
 for(const theme of ['dark','light']){
  const c=await ctx(390,theme),p=await c.newPage();let release;const gate=new Promise(r=>{release=r;});
  await p.route('**/api/life?view=home',async r=>{await gate;await r.continue();});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});await p.locator('.yh-launch').waitFor();
  const start=await p.evaluate(()=>{const l=document.querySelector('.yh-launch'),i=l.querySelector('.yh-icon').getBoundingClientRect(),m=l.querySelector('.yh-mark').getBoundingClientRect();
   return {bg:getComputedStyle(l).backgroundColor,html:getComputedStyle(document.documentElement).backgroundColor,iconLeft:i.right<=m.left,dy:Math.abs((i.top+i.bottom)/2-(m.top+m.bottom)/2),cx:Math.abs((i.left+m.right)/2-innerWidth/2),cy:Math.abs((i.top+i.bottom)/2-innerHeight/2)};});
  assert.equal(start.bg,theme==='dark'?'rgb(14, 15, 17)':'rgb(242, 242, 239)',`${theme}: start screen in the page colour`);assert.equal(start.bg,start.html,'no colour jump from page to start screen');
  assert.ok(start.iconLeft&&start.dy<=2&&start.cx<=2&&start.cy<=2,JSON.stringify(start));
  await p.screenshot({path:`${out}/start-${theme}-390.png`});
  release();await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});
  assert.equal(await p.locator('.yh-launch').count(),0,'start screen shown once, then gone');
  await p.getByRole('link',{name:'Yongju Hong, Home'}).first().waitFor();
  const head=await p.evaluate(()=>{const b=document.querySelector('.v2-mobile-top .yh-brand').getBoundingClientRect(),s=document.querySelector('.v2-mobile-top a[aria-label="Search"]').getBoundingClientRect();return {gap:s.left-b.right,dy:Math.abs((b.top+b.bottom)/2-(s.top+s.bottom)/2)};});
  assert.ok(head.gap>=8&&head.dy<=3,'header brand balanced with search/more '+JSON.stringify(head));
  // An in-app return to Home uses the skeleton, never the start screen again.
  await p.getByRole('link',{name:'Projects'}).last().click();await p.waitForURL(/\/projects/);await p.getByRole('link',{name:'Home'}).last().click();await p.locator('#pj-h').waitFor();
  assert.equal(await p.locator('.yh-launch').count(),0,'no second start screen');await c.close();
 }

 // 2. Today: sync state beside the title (same row), real success time after the background sync; failed state.
 {const c=await ctx(390),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  const chip=p.locator('#agenda-h ~ .v2-sync-chip, .v2-today-headline .v2-sync-chip');await chip.waitFor();
  await p.waitForFunction(()=>document.querySelector('.v2-sync-chip')?.dataset.state==='ok',null,{timeout:15000});
  assert.ok(calendarSyncs>0,'background sync reached the synthetic Calendar');
  const row=await p.evaluate(()=>{const t=document.getElementById('agenda-h').getBoundingClientRect(),c=document.querySelector('.v2-sync-chip').getBoundingClientRect(),add=document.querySelector('.v2-sec-add').getBoundingClientRect();return {same:Math.abs(t.top-c.top)<12,clear:c.right<=add.left,label:document.querySelector('.v2-sync-chip').getAttribute('aria-label')};});
  assert.ok(row.same&&row.clear&&/synced at \d\d:\d\d/.test(row.label),JSON.stringify(row));
  assert.equal(await p.locator('.v2-today-sync').filter({hasText:/Synced/}).count(),0,'no separate Synced line');
  await p.locator('.v2-today').getByText('[합성] 시간 일정 · 특허법인 통화').waitFor();
  await p.screenshot({path:`${out}/today-ok-390.png`,clip:{x:0,y:(await p.locator('#agenda').boundingBox()).y-8,width:390,height:220}});
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('yongju-calendar-sync',{detail:'syncing'})));assert.equal(await p.locator('.v2-sync-chip').getAttribute('data-state'),'syncing');
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('yongju-calendar-sync',{detail:'failed'})));
  assert.equal(await p.locator('.v2-sync-chip').getAttribute('data-state'),'failed');assert.match(await p.locator('.v2-sync-chip').getAttribute('aria-label'),/Couldn’t update .* showing events synced at/);
  // Large text: the chip may wrap under the title but never overlaps the + / Calendar tools.
  await p.addStyleTag({content:'.v2-root{font-size:22px}.v2-section-label,.v2-sync-chip{font-size:22px!important}'});
  const big=await p.evaluate(()=>{const c=document.querySelector('.v2-sync-chip').getBoundingClientRect(),add=document.querySelector('.v2-sec-add').getBoundingClientRect();return c.right<=add.left+1||c.top>=add.bottom-1;});assert.ok(big,'large text: no overlap');
  await c.close();}

 // 3. Next Actions: exact title, no pin or "N open", two columns at 360/390/430, one column only when needed.
 for(const w of [360,390,430]){const c=await ctx(w),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  assert.equal(await p.locator('#pj-h').innerText(),'Next Actions');
  const cards=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.left),w:Math.round(r.width),y:Math.round(r.top),h:Math.round(r.height),pc:e.dataset.pc};}));
  assert.ok(cards.length>=4,'cards');const cols=new Set(cards.map(c=>c.x));assert.equal(cols.size,2,`${w}: two columns ${JSON.stringify(cards)}`);
  assert.ok(cards.every(c=>c.pc),'each card has its project colour');assert.equal(cards[0].y,cards[1].y,'same row aligned at the top');
  const text=await p.locator('.v2-pj-stack').innerText();assert.ok(!/Pinned|Pin to Home|\d+ open/.test(text),'no pin text or open count');
  const fonts=await p.evaluate(()=>({name:parseFloat(getComputedStyle(document.querySelector('.v2-pj-name')).fontSize),task:parseFloat(getComputedStyle(document.querySelector('.v2-pj-stack .v2-pj-action')).fontSize),check:document.querySelector('.v2-pj-stack .v2-todo-check').getBoundingClientRect().height}));
  assert.ok(fonts.name>=14&&fonts.task>=14,'readable sizes '+JSON.stringify(fonts));
  const empty=await p.evaluate(()=>{const card=[...document.querySelectorAll('.v2-pj-card')].find(c=>c.querySelector('.v2-pj-set'));const n=card.querySelector('.v2-pj-name').getBoundingClientRect(),s=card.querySelector('.v2-pj-set').getBoundingClientRect();return s.top-n.bottom;});
  assert.ok(empty<=16,`${w}: small gap to "Set the next task" (${empty})`);
  await noOverflow(p,`home ${w}`);await p.screenshot({path:`${out}/home-dark-${w}.png`,fullPage:true});
  await p.locator('.v2-pj-stack').screenshot({path:`${out}/next-actions-dark-${w}.png`});
  if(w===390){await p.locator('.v2-pj-card').first().getByRole('button',{name:'Project actions'}).click();const menu=await p.getByRole('menu').innerText();assert.ok(!/Pin/.test(menu),'no pin action in the menu');await p.keyboard.press('Escape');
   await p.addStyleTag({content:'.v2-root{font-size:21px}'});const one=await p.evaluate(()=>new Set([...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(e=>Math.round(e.getBoundingClientRect().left))).size);
   assert.equal(one,1,'large text falls back to one column');await noOverflow(p,'home large text');await p.screenshot({path:`${out}/home-large-text-390.png`});}
  await c.close();}
 for(const [w,theme] of [[390,'light'],[1440,'dark'],[1440,'light']]){const c=await ctx(w,theme,w<1024?844:900),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  if(w===1440){const lay=await p.evaluate(()=>{const t=document.getElementById('agenda').getBoundingClientRect(),n=document.getElementById('pj-h').getBoundingClientRect();return {right:t.left>n.left+200,cols:new Set([...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(e=>Math.round(e.getBoundingClientRect().left))).size};});
   assert.ok(lay.right&&lay.cols>=2,'desktop: Today on the right, card grid '+JSON.stringify(lay));}
  await noOverflow(p,`home ${w} ${theme}`);await p.screenshot({path:`${out}/home-${theme}-${w}.png`,fullPage:true});await c.close();}

 // 4. Edit Home: nothing moves outside edit mode; Cancel drops the draft; Save stores sections + card order via PUT
 //    (whole document, version); reload shows it; a failed save keeps the draft; a conflict says reload; restore default
 //    asks first and offers Undo; desktop drag and keyboard move give the same final order as the preview.
 {const c=await ctx(390),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  const order=()=>p.evaluate(()=>[...document.querySelectorAll('.v2-home-grid > section')].map(s=>s.querySelector('h2')?.id));
  const cardOrder=()=>p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(e=>e.dataset.projectRow));
  assert.deepEqual(await order(),['agenda-h','pj-h','new-h']);assert.equal(await p.locator('.v2-reorder-grip').count(),0,'no drag handles outside edit mode');
  const before=await cardOrder();
  await p.getByRole('button',{name:'Edit Home'}).click();await p.getByRole('heading',{name:'Edit Home'}).waitFor();
  await p.getByRole('button',{name:'Move Next Actions up'}).click();
  await p.getByRole('button',{name:'Cancel'}).click();assert.deepEqual(await order(),['agenda-h','pj-h','new-h'],'cancel keeps the saved order');assert.equal(puts.length,0);
  await p.getByRole('button',{name:'Edit Home'}).click();
  await p.getByRole('button',{name:'Move Next Actions up'}).click();
  const cardsList=p.getByRole('list',{name:'Next Actions project cards'});const first=await cardsList.locator('.v2-reorder-label').first().innerText();
  await cardsList.getByRole('button',{name:`Move ${first} down`}).click();
  await p.screenshot({path:`${out}/edit-home-390.png`,fullPage:true});
  failOnce={status:503,code:'storage_unavailable'};await p.getByRole('button',{name:'Save',exact:true}).click();
  await p.getByRole('alert').filter({hasText:'Couldn’t save. Your edit is still here'}).waitFor();
  assert.equal(await cardsList.locator('.v2-reorder-label').nth(1).innerText(),first,'failed save keeps the draft');
  await p.getByRole('button',{name:'Save',exact:true}).click();await p.locator('#pj-h').waitFor();
  const put=puts.at(-1);assert.deepEqual(put.sectionOrder,['next-actions','today','needs-attention']);assert.equal(put.projectOrder.length,(await settings()).projectOrder.length,'whole project order sent');
  assert.deepEqual(await order(),['pj-h','agenda-h','new-h'],'saved section order on screen');
  const saved=await cardOrder();assert.equal(saved[1],before[0],'saved card order on screen');
  await p.reload({waitUntil:'networkidle'});assert.deepEqual(await order(),['pj-h','agenda-h','new-h'],'order after reload (account, not browser)');
  // Old pin values don't override the saved order.
  const pinTarget=saved.at(-1),cur=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.id===pinTarget);
  if(cur)await api(`/api/projects/${pinTarget}/actions`,{expectedVersion:cur.version,action:'pin',pinned:true});
  await p.reload({waitUntil:'networkidle'});assert.deepEqual(await cardOrder(),saved,'a pinned project does not jump ahead of the saved order');
  // Conflict: another device saved first.
  await p.getByRole('button',{name:'Edit Home'}).click();await p.getByRole('button',{name:'Move Today up'}).click();
  await otherDevice();await p.getByRole('button',{name:'Save',exact:true}).click();await p.getByRole('alert').filter({hasText:'changed on another device'}).waitFor();
  await p.getByRole('button',{name:'Reload'}).click();await p.locator('#pj-h').waitFor();
  // Restore default (confirm) → default order, Undo puts the previous order back.
  await p.getByRole('button',{name:'Edit Home'}).click();await p.getByRole('button',{name:'Restore default order'}).click();
  await p.getByRole('dialog').getByRole('button',{name:'Restore default'}).click();await p.locator('#pj-h').waitFor();
  assert.deepEqual(await order(),['agenda-h','pj-h','new-h'],'default restored');
  await p.locator('.v2-home-edit-entry').getByRole('button',{name:'Undo'}).click();await p.locator('.v2-home-edit-entry').getByText('Your previous order is back.').waitFor();
  assert.deepEqual(await order(),['pj-h','agenda-h','new-h'],'undo restored the previous order');
  await noOverflow(p,'home after editing');await c.close();}
 {const c=await ctx(1440,'dark',900),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  await p.getByRole('button',{name:'Edit Home'}).click();
  const list=p.getByRole('list',{name:'Next Actions project cards'}),labels=()=>list.locator('.v2-reorder-label').allInnerTexts();
  const startLabels=await labels(),g0=list.locator('.v2-reorder-grip').nth(0),r2=await list.locator('.v2-reorder-row').nth(2).boundingBox(),b0=await g0.boundingBox();
  await p.mouse.move(b0.x+b0.width/2,b0.y+b0.height/2);await p.mouse.down();await p.mouse.move(b0.x+b0.width/2,r2.y+r2.height-4,{steps:12});
  const preview=await labels();await p.mouse.up();const dropped=await labels();
  assert.equal(dropped[2],startLabels[0],'dragged row lands where it was dragged');assert.deepEqual(preview,dropped,'drag preview equals the final position');
  await list.locator('.v2-reorder-grip').nth(2).focus();await p.keyboard.press('ArrowUp');assert.equal((await labels())[1],startLabels[0],'keyboard move');
  await p.screenshot({path:`${out}/edit-home-1440.png`});
  await p.getByRole('button',{name:'Save',exact:true}).click();await p.locator('#pj-h').waitFor();
  assert.equal(puts.at(-1).projectOrder.indexOf((await (await h.fetch('/api/projects')).json()).items.find(x=>x.title===startLabels[0]).id)>=0,true);
  await c.close();}
 // Same order on the phone after a web save.
 {const c=await ctx(390),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  const first=await p.locator('.v2-pj-stack > .v2-pj-card .v2-pj-name').nth(1).getAttribute('title');const expected=(await settings()).projectOrder;
  const shown=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(e=>e.dataset.projectRow));
  assert.deepEqual(shown,expected.filter(id=>shown.includes(id)),'phone shows the web-saved order');void first;await c.close();}

 // 5. Projects: one grid, no "Other projects"; create with icon/colour/description; edit description; module untouched.
 {const c=await ctx(390),p=await c.newPage();await p.goto(origin+'/projects',{waitUntil:'networkidle'});
  assert.equal(await p.getByText('Other projects').count(),0);
  await p.getByRole('button',{name:'New project'}).click();await p.getByLabel('Project name').fill('[합성] 아이콘 프로젝트');await p.getByLabel(/Short description/).fill('[합성] 짧은 설명');
  await p.getByRole('radio',{name:'Target'}).check({force:true});await p.getByRole('radio',{name:'Rose'}).check({force:true});
  await p.screenshot({path:`${out}/project-form-390.png`,fullPage:true});
  const before=puts.length;await p.getByRole('button',{name:'Save project'}).click();await p.waitForFunction(()=>location.search.includes('id='),null,{timeout:15000}).catch(async()=>{throw new Error('create did not open the project: '+await p.locator('.v2-project-form').innerText().catch(()=>''));});
  // A brand-new project joins the server order first (mock: re-read sees it); the look is then saved for it.
  const created=(await (await h.fetch('/api/projects')).json()).items.find(x=>x.title==='[합성] 아이콘 프로젝트');assert.ok(created,'project created');
  assert.equal((await settings()).projectAppearance[created.id]?.colorPreset,'rose','appearance saved for the new project');assert.equal((await settings()).projectAppearance[created.id]?.iconPreset,'target');assert.ok(puts.length>before);
  await p.getByRole('button',{name:'Edit project'}).click();await p.getByLabel(/Short description/).fill('[합성] '+'긴 설명 '.repeat(60));await p.getByRole('button',{name:'Save changes'}).click();
  await p.locator('.v2-project-desc').waitFor();assert.ok(await p.locator('.v2-project-head ~ .v2-clamp .v2-clamp-toggle, .v2-clamp-toggle').first().isVisible(),'long description has a Show all path');
  await noOverflow(p,'projects');await p.goto(origin+'/projects',{waitUntil:'networkidle'});await p.screenshot({path:`${out}/projects-dark-390.png`,fullPage:true});
  const mod=(await (await h.fetch('/api/project-modules')).json()).links.find(l=>l.projectId===s.pat.id);assert.equal(mod.module,'patent','module link unchanged by icon presets');
  await c.close();}

 // 6. Mail Library: label status, searchable picker (linked here first), link/unlink with confirmation, mail dates.
 {const c=await ctx(390),p=await c.newPage();await p.goto(origin+`/projects?id=${s.pat.id}&pt=materials`,{waitUntil:'networkidle'});
  const box=p.getByLabel('Gmail labels for this project');await box.getByText('합성 특허').first().waitFor();
  await box.getByRole('button',{name:'Link another label'}).click();const opts=box.locator('.v2-mail-label-options .v2-row-title');await opts.first().waitFor();
  assert.equal(await opts.first().innerText(),'합성 특허','label linked here is listed first');assert.ok(!(await opts.allInnerTexts()).includes('INBOX'),'system labels not offered');
  await box.getByRole('searchbox',{name:'Search Gmail labels'}).fill('지원');assert.deepEqual(await opts.allInnerTexts(),['합성 지원사업']);
  await box.locator('.v2-mail-label-options li').filter({hasText:'합성 지원사업'}).getByRole('button',{name:'Link'}).click();await box.getByText('Linked “합성 지원사업”').waitFor();
  const bindings=(await (await h.fetch('/api/gmail/bindings')).json()).bindings;assert.ok(bindings.some(b=>b.labelId==='Label_31'&&b.projectId===s.pat.id&&b.active&&b.category==='patent'),'binding saved through the existing API');
  await box.locator('.v2-mail-label-list li').filter({hasText:'합성 지원사업'}).getByRole('button',{name:'Unlink'}).click();
  const dlg=p.getByRole('dialog');assert.match(await dlg.innerText(),/already saved here stay/);await dlg.getByRole('button',{name:'Unlink label'}).click();await box.getByText('Unlinked “합성 지원사업”').waitFor();
  const mails=(await (await h.fetch(`/api/gmail/project-messages?projectId=${s.pat.id}`)).json()).items.length;assert.equal(mails,4,'unlinking keeps saved mail');
  const dates=p.getByLabel('Dates and requests from mail');await dates.waitFor();
  await dates.getByText('Added from mail automatically').waitFor();await dates.getByText('Date not confirmed · check').waitFor();
  assert.ok(await dates.getByRole('link',{name:'Original mail'}).count()>=2,'original mail links');assert.ok(!/added to Google Calendar/i.test(await p.locator('.v2-mail').innerText().then(t=>t.replace('not to Google Calendar',''))),'no Calendar claim');
  await noOverflow(p,'mail');await p.screenshot({path:`${out}/mail-dark-390.png`,fullPage:true});await c.close();}

 // 7. 지원 사업: Korean structure, status from stored dates, one card per notice, details in place, folded extras.
 for(const [w,theme] of [[390,'dark'],[390,'light'],[1440,'dark']]){const c=await ctx(w,theme,w<1024?844:900),p=await c.newPage();await p.goto(origin+`/projects?id=${s.pat.id}&pt=grants`,{waitUntil:'networkidle'});
  const panel=p.locator('.v2-grants');await panel.getByRole('heading',{name:'지원 사업'}).waitFor();
  const cards=panel.locator('.v2-grant-list').first().locator('.v2-grant-card');await cards.first().waitFor();
  assert.equal(await cards.count(),2,'one card per tracked notice');assert.match(await cards.nth(0).innerText(),/접수 중[\s\S]*2027 예비창업패키지/);assert.match(await cards.nth(1).innerText(),/접수 예정/);
  assert.match(await panel.locator('.v2-grants-counts').innerText(),/접수 중 1\s+접수 예정 1/);
  assert.ok(await panel.locator('details').filter({hasText:'지난 공고·참고 자료'}).count()===1,'past material folded');assert.equal(await panel.locator('details[open]').count(),0,'nothing expanded by default');
  const own=(await panel.evaluate(el=>[...el.querySelectorAll('h2,h3,summary,button,.v2-badge,.v2-grants-counts,.v2-grants-track')].map(e=>e.textContent).join(' ')));
  assert.ok(!/\b(Open|Upcoming|Closed|Reference|Tracked|Save|Source|Notice)\b/.test(own),'app text in this tab is Korean: '+own.slice(0,200));
  if(w===390&&theme==='dark'){await cards.nth(0).locator('.v2-grant-head').click();await panel.getByText('준비할 자료').waitFor();await panel.getByRole('link',{name:'공식 공고'}).first().waitFor();await panel.getByText('접수 날짜 직접 확인').waitFor();}
  await noOverflow(p,`grants ${w} ${theme}`);await p.screenshot({path:`${out}/grants-${theme}-${w}.png`,fullPage:true});await c.close();}

 // 8. Note delete: own ⋯ menu, named confirmation, recoverable; list/count update; Undo; failure puts it back.
 {const c=await ctx(390),p=await c.newPage();await p.goto(origin+`/projects?id=${s.pat.id}&pt=records`,{waitUntil:'networkidle'});
  const count=()=>p.locator('#pt-panel-records .v2-home-sec-head .v2-meta.v2-num').innerText();assert.equal(await count(),'2');
  await p.getByRole('button',{name:'Actions for note [합성] 특허법인 통화 메모'}).click();await p.getByRole('menuitem',{name:'Delete note…'}).click();
  const dlg=p.getByRole('dialog');assert.match(await dlg.innerText(),/Delete “\[합성\] 특허법인 통화 메모”\?[\s\S]*restore[\s\S]*mail, attachments and other project materials stay/);
  await p.screenshot({path:`${out}/note-delete-confirm-390.png`});await dlg.getByRole('button',{name:'Delete note'}).click();
  await p.getByText('Deleted “[합성] 특허법인 통화 메모”').waitFor();assert.equal(await count(),'1');
  const archived=(await (await h.fetch('/api/life/journal/archived')).json()).items;assert.ok(archived.some(i=>i.id===s.notes[0].id),'archived, not deleted');
  await p.getByRole('button',{name:'Undo'}).click();await p.getByText('Restored “[합성] 특허법인 통화 메모”.').waitFor();await p.waitForFunction(()=>document.querySelectorAll('#pt-panel-records .v2-note-row').length===2);
  await p.route('**/api/life/journal/*',r=>r.request().method()==='PATCH'?r.fulfill({status:503,contentType:'application/json',body:'{"code":"STORE_UNAVAILABLE"}'}):r.continue());
  await p.getByRole('button',{name:/Actions for note \[합성\] 지원사업/}).click();await p.getByRole('menuitem',{name:'Delete note…'}).click();await p.getByRole('dialog').getByRole('button',{name:'Delete note'}).click();
  await p.getByRole('alert').filter({hasText:'It’s back in the list'}).waitFor();assert.equal(await p.locator('#pt-panel-records .v2-note-row').count(),2,'failed delete restores the note');
  await noOverflow(p,'notes');await c.close();}

 // 9. LAM: a morning-diary section shows as a learning section with its own Day/date, and the full mail is separate.
 //    (The test adds Codex's flat section fields to a real lesson in the response; real diary parsing is Codex's test.)
 {const c=await ctx(390),p=await c.newPage();
  const lj=(await (await h.fetch(`/api/lam-journal?projectId=${s.lam.id}`)).json());const lesson=[...lj.lessons,...(lj.unlinked??[])][0];assert.ok(lesson,'a lesson to annotate');
  await p.route('**/api/lam-journal*',async r=>{const res=await r.fetch(),d=await res.json();for(const l of [...(d.lessons??[]),...(d.unlinked??[])])if(l.id===lesson.id)Object.assign(l,{sourceKind:'morning_diary_lam_section',sectionKey:'learning',sourceHeading:'[합성] 오늘의 학습',gmailMessageId:'synthetic-diary',completeness:'inline_section'});await r.fulfill({response:res,json:d});});
  await p.goto(origin+`/projects?id=${s.lam.id}&pt=learning`,{waitUntil:'networkidle'});await p.getByText(/Morning diary section · Mail received/).first().waitFor();
  await p.goto(origin+`/projects?id=${s.lam.id}&pt=learning&lesson=${encodeURIComponent(lesson.id)}`,{waitUntil:'networkidle'});
  await p.getByText(/Learning section “\[합성\] 오늘의 학습” of a morning diary mail/).waitFor();await p.getByRole('link',{name:'Open the full mail in Gmail'}).waitFor();
  await p.getByText('Mail received',{exact:true}).waitFor();await p.getByText('Lesson date',{exact:true}).waitFor();
  await noOverflow(p,'lam');await p.screenshot({path:`${out}/lam-section-390.png`,fullPage:true});await c.close();}

 // 10. Calendar colour roles: Month / Week / Day use the same role colours; LAM Research is told apart by colour and text.
 for(const [w,theme] of [[390,'dark'],[390,'light'],[1440,'dark']]){const c=await ctx(w,theme,w<1024?844:900),p=await c.newPage();
  for(const view of ['month','week','day']){await p.goto(origin+`/calendar?date=${today}&view=${view}`,{waitUntil:'networkidle'});await p.waitForTimeout(300);
   const roles=await p.evaluate(()=>[...document.querySelectorAll('.v2-cal-pill,.v2-cal-item,.v2-cal-day-box')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({learn:/-learn\b/.test(e.className),cal:getComputedStyle(e).getPropertyValue('--cal').trim()})));
   const ev=new Set(roles.filter(r=>!r.learn).map(r=>r.cal)),le=new Set(roles.filter(r=>r.learn).map(r=>r.cal));
   assert.ok(ev.size<=1&&le.size<=1&&[...ev].every(x=>!le.has(x)),`${view}: one colour per role ${JSON.stringify([...ev,...le])}`);
   await noOverflow(p,`calendar ${view} ${w}`);await p.screenshot({path:`${out}/calendar-${view}-${theme}-${w}.png`});}
  await c.close();}

 // 11. Cards with 4, 2, 1 and 0 active projects (archive through the real API), 390px.
 const live=async()=>(await (await h.fetch('/api/projects?status=active')).json()).items;
 for(const keep of [4,2,1,0]){let items=await live();for(const x of items.slice(keep))await api(`/api/projects/${x.id}`,{expectedVersion:x.version,archived:true},'PATCH');
  const c=await ctx(390),p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});
  const cards=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.left),w:Math.round(r.width)};}));
  assert.equal(cards.length,keep,'cards shown');if(keep===4)assert.equal(new Set(cards.map(c=>c.x)).size,2,'4 → 2×2');if(keep===1)assert.ok(cards[0].w>300,'1 card uses the full row');
  if(keep===0)await p.getByText('No active projects').waitFor();
  await noOverflow(p,`home ${keep} cards`);await p.locator('#pj-h').locator('xpath=ancestor::section').screenshot({path:`${out}/next-actions-${keep}-cards-390.png`});await c.close();}

 console.log(`PASS: UX-18 brand/start, Today sync, Next Actions grid, Edit Home (${realSettings?'real /api/display-settings':'TEST-ONLY contract mock'}), projects, Mail labels, grants, notes, LAM sections, calendar roles, card counts.`);
}finally{await browser?.close();await h.close();}
