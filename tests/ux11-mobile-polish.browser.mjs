// UX-11: pinned bottom bar, top scroll fade, graphite surfaces and card roles, weekly theme hierarchy, Tasks (project-linked,
// real steps API with read-back, failure/retry, unsaved-exit), Notes kept and linkable, Settings without Records + swipe,
// month titles + "+N", LAM Research study record and Google write permission, Korean project tabs, no accidental zoom.
// Built Worker + isolated D1 with synthetic data. Google Calendar responses are MOCKED where noted (never a real calendar).
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seed,today,shift} from './ux09-seed.mjs';
import {weekStartOf} from '../lib/integrations/weekly-concept.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5311,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/ux11-test';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'};
const api=async(path,init)=>{const r=await h.fetch(path,init);const t=await r.text();assert.ok(r.status<300,path+' '+r.status+' '+t);return JSON.parse(t);};
try{
 await h.login();const {pat,lam}=await seed(h);
 const LONG_THEME='[합성] 이번 주는 출원인변경 마무리와 지원사업 서류 정리에 집중하고, 매일 한 가지 일을 끝까지 하는 연습';
 await api('/api/weekly-concepts',{method:'PUT',headers:J,body:JSON.stringify({weekStart:weekStartOf(today),title:LONG_THEME,body:'첫 줄\n둘째 줄\n셋째 줄\n넷째 줄은 접혀 보입니다',expectedVersion:0})});
 const owner=(await h.db().prepare('SELECT user_id FROM life_projects WHERE id=?').bind(pat.id).first()).user_id,note={id:'old-polish-note'};await h.db().prepare("INSERT INTO life_journal_entries(id,user_id,occurred_at,title,body,source_type,created_at) VALUES(?,?,?,'[합성] 프로젝트 미지정 메모','연결 전 메모','user_entry',?)").bind(note.id,owner,today,today).run();
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const ctx=async(opts,theme='dark')=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,...opts});await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const c=await ctx({});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const cdp=await c.newCDPSession(p);
 const swipe=async(x1,y1,x2,y2)=>{const pt=(x,y)=>[{x,y,id:1}];await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(x1,y1)});
  for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(x1+(x2-x1)*k/6,y1+(y2-y1)*k/6)});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(250);};

 // 1. Bottom bar pinned on every main screen; same size; nothing above it breaks position:fixed; last content clears it.
 for(const path of ['/',`/calendar?date=${today}&view=week&show=google,lam`,`/projects?id=${pat.id}&pt=todo`,'/settings#more']){
  await p.goto(origin+path);await p.waitForLoadState('networkidle');await p.waitForTimeout(300);
  const r=await p.evaluate(async()=>{const nav=document.querySelector('nav.v2-tabs'),bad=[];
   for(let e=nav.parentElement;e;e=e.parentElement){const s=getComputedStyle(e);for(const k of ['transform','filter','backdropFilter','perspective','contain','willChange'])if(s[k]&&!['none','normal','auto'].includes(s[k]))bad.push(k);}
   const before=nav.getBoundingClientRect();scrollTo(0,document.documentElement.scrollHeight);await new Promise(r=>setTimeout(r,350));const after=nav.getBoundingClientRect();
   const last=[...document.querySelectorAll('.v2-content > *')].filter(e=>e.getBoundingClientRect().height>0).pop().getBoundingClientRect();
   return {bad,top:[Math.round(before.top),Math.round(after.top)],h:after.height,gap:innerHeight-after.bottom,vis:getComputedStyle(nav).visibility,clear:Math.round(after.top-last.bottom),scrolled:document.documentElement.hasAttribute('data-scrolled'),docScroll:scrollY};});
  assert.deepEqual(r.bad,[],path+' ancestors keep the fixed containing block');assert.equal(r.top[0],r.top[1],path+' bar did not move while scrolling');
  assert.equal(r.vis,'visible');assert.ok(r.h<=60,path+' bar height '+r.h);assert.ok(Math.abs(r.gap-8)<=1,path+' 8px above the edge');
  assert.ok(r.clear>=0,path+' last content clears the bar by '+r.clear);
  if(r.docScroll>8)assert.ok(r.scrolled,'data-scrolled set after scrolling '+path);
 }
 // Layering: an open popover sits above the bar; the on-screen keyboard state hides the bar.
 await p.goto(origin+'/');await p.waitForLoadState('networkidle');
 const z=await p.evaluate(()=>{const v=e=>Number(getComputedStyle(document.querySelector(e)).zIndex);return {fade:v('.v2-top-fade'),bar:v('nav.v2-tabs'),notice:v('.v2-notice')};});
 assert.ok(z.fade<z.bar&&z.bar<z.notice,'fade < bar < notice '+JSON.stringify(z));
 await p.getByRole('button',{name:'More',exact:true}).click();const menu=p.getByRole('menu');await menu.waitFor();
 assert.ok(Number(await menu.evaluate(e=>getComputedStyle(e).zIndex))>z.notice,'popover above notices and bar');await p.keyboard.press('Escape');
 await p.evaluate(()=>document.documentElement.setAttribute('data-keyboard','open'));await p.waitForTimeout(250);
 assert.ok(await p.evaluate(()=>{const r=document.querySelector('nav.v2-tabs').getBoundingClientRect();return r.top>=innerHeight;}),'keyboard open → bar moves out of the way');
 await p.evaluate(()=>document.documentElement.removeAttribute('data-keyboard'));

 // 2. Top scroll fade: off at the top (nothing pre-faded), on after scrolling, never takes taps, off again at the top.
 await p.goto(origin+'/');await p.waitForLoadState('networkidle');
 const fade=()=>p.evaluate(()=>{const f=document.querySelector('.v2-top-fade'),s=getComputedStyle(f);return {op:Number(s.opacity),pe:s.pointerEvents,h:f.getBoundingClientRect().height,hit:document.elementFromPoint(200,10)?.classList.contains('v2-top-fade')};});
 let f=await fade();assert.equal(f.op,0,'not faded on first view');assert.equal(f.pe,'none');
 await p.evaluate(()=>scrollTo(0,300));await p.waitForTimeout(400);f=await fade();assert.equal(f.op,1,'fade shows after scrolling');assert.equal(f.hit,false,'fade never receives taps');assert.ok(f.h>=30&&f.h<=60);
 await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400);assert.equal((await fade()).op,0,'gone again at the top');

 // 3. Graphite surfaces: page, card and elevated steps differ; cards carry a role tint; weekly theme leads its card.
 const surf=await p.evaluate(()=>{const L=c=>{const m=c.match(/[\d.]+/g).map(Number).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*m[0]+.7152*m[1]+.0722*m[2];};
  const root=getComputedStyle(document.querySelector('.v2-root'));const bg=root.getPropertyValue('--v2-bg').trim(),card=root.getPropertyValue('--v2-surface').trim(),el=root.getPropertyValue('--v2-elevated').trim();
  const hex=h=>`rgb(${parseInt(h.slice(1,3),16)},${parseInt(h.slice(3,5),16)},${parseInt(h.slice(5,7),16)})`;
  const wk=document.querySelector('.v2-weekly-card'),lab=wk.querySelector('.v2-section-label'),ttl=wk.querySelector('.v2-weekly-title');
  return {bg,card,el,steps:[L(hex(bg)),L(hex(card)),L(hex(el))],tint:getComputedStyle(wk).boxShadow,attention:getComputedStyle(document.querySelector('#must-list')).boxShadow,
   label:parseFloat(getComputedStyle(lab).fontSize),title:parseFloat(getComputedStyle(ttl).fontSize),titleWeight:Number(getComputedStyle(ttl).fontWeight),titleText:ttl.textContent,
   bodyClamp:getComputedStyle(wk.querySelector('.v2-weekly-body')).webkitLineClamp,wkH:wk.getBoundingClientRect().height};});
 assert.equal(surf.bg.toUpperCase(),'#141A2E','graphite base');assert.ok(surf.steps[0]<surf.steps[1]&&surf.steps[1]<surf.steps[2],'page < card < elevated '+JSON.stringify(surf.steps));
 // UX-24: on navy the role shows as a coloured top edge (inset shadow), not a warm background wash.
 assert.match(surf.tint,/inset/,'weekly card role edge');assert.match(surf.attention,/inset/,'Needs Attention role edge');
 assert.ok(surf.label<=12&&surf.title>=surf.label*1.5&&surf.titleWeight>=700,'theme title leads the label '+JSON.stringify([surf.label,surf.title]));
 assert.equal(surf.titleText,LONG_THEME,'the theme is shown in full (wraps, not cut)');assert.equal(String(surf.bodyClamp),'3','note clamped to 3 lines');
 await p.setViewportSize({width:390,height:664});await p.goto(origin+'/');await p.getByRole('heading',{name:/Next Actions/}).waitFor();
 assert.ok(await p.evaluate(()=>document.getElementById('pj-h').getBoundingClientRect().bottom<=document.querySelector('nav.v2-tabs').getBoundingClientRect().top),'Today and Next actions on the first screen at 390×664 (UX-15 order)');
 await p.screenshot({path:`${out}/home-390x664.png`});await p.setViewportSize({width:390,height:844});

 // 4. Tasks: the top entry is Task; project choice, save with read-back, list with project + status, link to the project.
 await p.goto(origin+'/');await p.getByRole('button',{name:'New task'}).first().click();
 const dlg=p.getByRole('dialog',{name:'Tasks'});await dlg.waitFor();
 const projSelect=dlg.getByRole('combobox',{name:'Project'});await p.waitForFunction(()=>[...document.querySelectorAll('.v2-tasks select option')].some(o=>o.value));
 await projSelect.selectOption(pat.id);
 await dlg.getByRole('textbox',{name:'Title'}).fill('[합성] 상단 Tasks에서 만든 할 일');await dlg.getByRole('textbox',{name:'Details (optional)'}).fill('[합성] 세부 내용은 단계 메모로 저장');
 // Failure first (injected 503): the input stays and the button offers a retry; nothing is shown as saved.
 await p.route('**/api/tasks',r=>r.request().method()==='POST'?r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}):r.fallback());
 await dlg.getByRole('button',{name:'Save task'}).click();await dlg.getByRole('button',{name:'Try again'}).waitFor();
 assert.match(await dlg.getByRole('alert').innerText(),/Couldn’t save/);assert.equal(await dlg.getByRole('textbox',{name:'Title'}).inputValue(),'[합성] 상단 Tasks에서 만든 할 일','input kept on failure');
 await p.unroute('**/api/tasks');
 await dlg.getByRole('button',{name:'Try again'}).click();await dlg.getByText(/^Saved to /).waitFor();
 let steps=(await api(`/api/projects/${pat.id}/steps`)).items.filter(s=>s.title==='[합성] 상단 Tasks에서 만든 할 일');
 assert.equal(steps.length,1,'saved once (retry is idempotent)');assert.equal(steps[0].note,'[합성] 세부 내용은 단계 메모로 저장');assert.equal(steps[0].status,'todo');
 await dlg.getByRole('tab',{name:'All tasks'}).click();const grp=dlg.locator('.v2-tasks-group').filter({has:p.getByRole('heading',{name:/특허 사업화/})});await grp.waitFor();
 const row=grp.locator('.v2-row').filter({hasText:'상단 Tasks에서 만든 할 일'});await row.waitFor();assert.match(await row.innerText(),/To do/);
 assert.equal(await grp.getByRole('link',{name:/^Open /}).getAttribute('href'),`/projects?id=${encodeURIComponent(pat.id)}&pt=todo`);
 await p.screenshot({path:`${out}/tasks-all-390.png`});
 // Unsaved exit: a typed draft asks before discarding; Keep editing keeps it.
 await dlg.getByRole('tab',{name:'New task'}).click();await dlg.getByRole('textbox',{name:'Title'}).fill('[합성] 미저장 초안');await p.keyboard.press('Escape');
 const ask=p.getByRole('dialog',{name:'Discard this task?'});await ask.waitFor();await ask.getByRole('button',{name:'Keep editing'}).click();
 assert.equal(await dlg.getByRole('textbox',{name:'Title'}).inputValue(),'[합성] 미저장 초안');
 await dlg.getByRole('button',{name:'Close tasks'}).click();await ask.waitFor();await ask.getByRole('button',{name:'Discard'}).click();await dlg.waitFor({state:'hidden'});
 assert.equal((await api(`/api/projects/${pat.id}/steps`)).items.filter(s=>s.title==='[합성] 미저장 초안').length,0,'discarded draft never saved');
 // From a project page, ⋯ › New task preselects that project.
 await p.goto(origin+`/projects?id=${lam.id}&pt=todo`);await p.getByRole('button',{name:'More',exact:true}).click();await p.getByRole('menuitem',{name:'New task'}).click();
 await dlg.waitFor();await p.waitForFunction(id=>document.querySelector('.v2-tasks select')?.value===id,lam.id);
 await p.keyboard.press('Escape');await dlg.waitFor({state:'hidden'});
 // The project's own task list shows the new task.
 await p.goto(origin+`/projects?id=${pat.id}&pt=todo`);await p.locator('.v2-todo-item').filter({hasText:'상단 Tasks에서 만든 할 일'}).waitFor();

 // 5. Notes are kept (UX-12: inside Tasks › All tasks › Earlier notes, no separate Notes menu); an unlinked note can be
 // linked to a project and its text stays as written.
 await p.getByRole('button',{name:'More',exact:true}).click();assert.equal(await p.getByRole('menuitem',{name:'Notes'}).count(),0,'no separate Notes entry');await p.keyboard.press('Escape');
 await p.goto(origin+'/settings#memo-h');const en=p.getByRole('dialog',{name:'Tasks'});await en.getByRole('tab',{name:'Preserved records'}).waitFor();
 const nrow=en.locator('[data-preserved-record="'+note.id+'"]');await nrow.waitFor();await nrow.getByRole('button',{expanded:false}).click();assert.match(await nrow.innerText(),/Project unassigned/);
 await nrow.getByRole('combobox',{name:'Project',exact:true}).selectOption(pat.id);await nrow.getByRole('button',{name:'Link to project',exact:true}).click();
 await p.waitForFunction(async([id,pid])=>((await (await fetch('/api/life?view=life')).json()).life.journal.find(j=>j.id===id)||{}).projectId===pid,[note.id,pat.id]);
 await nrow.getByRole('link',{name:'Open project memo',exact:true}).waitFor();
 assert.equal((await api('/api/life?view=life')).life.journal.find(j=>j.id===note.id).body,'연결 전 메모','note text unchanged by linking');
 await p.keyboard.press('Escape');

 // 6. Settings: three tabs, swipe left/right moves between them in order; vertical drags and text fields don't.
 await p.goto(origin+'/settings');await p.locator('#display').waitFor();
 const cur=async()=>(await p.getByRole('navigation',{name:'Settings sections'}).locator('[aria-current="page"]').innerText()).trim();
 assert.equal(await cur(),'Display');await swipe(320,420,100,425);assert.equal(await cur(),'Connections','swipe left → next');assert.ok(await p.locator('#connections').isVisible());
 await swipe(320,420,100,425);assert.equal(await cur(),'More');await swipe(320,420,100,425);assert.equal(await cur(),'More','no empty page after the last tab');
 await swipe(100,420,320,425);assert.equal(await cur(),'Connections','swipe right → previous');await swipe(200,600,220,300);assert.equal(await cur(),'Connections','vertical drag ignored');
 assert.match(p.url(),/#connections$/,'URL follows the tab');

 // 7. Korean project tabs; the rest of the app stays English.
 await p.goto(origin+`/projects?id=${pat.id}&pt=todo`);const tl=p.getByRole('tablist',{name:'Project sections'});await tl.waitFor();
 assert.deepEqual((await tl.getByRole('tab').allInnerTexts()).map(t=>t.trim()),['할 일','지원 사업','일정','메일 자료함','특허/자료','메모'] /* UX-12 order */);assert.equal(await tl.getAttribute('lang'),'ko');
 assert.deepEqual((await p.locator('nav.v2-tabs .v2-tab').allInnerTexts()).map(t=>t.trim()),['Home','Calendar','Projects','Settings']);
 await p.getByRole('tab',{name:'메일 자료함'}).click();assert.match(p.url(),/pt=materials/,'URL value unchanged');
 await p.goto(origin+`/projects?id=${lam.id}`);await p.getByRole('tablist',{name:'Project sections'}).getByRole('tab').first().waitFor();assert.deepEqual((await p.getByRole('tablist',{name:'Project sections'}).getByRole('tab').allInnerTexts()).map(t=>t.trim()),['할 일','진행 상황','학습','메모']);

 // 8. Calendar (MOCK Google: connected, read-only, events incl. a 3-day all-day event): titles in month cells, LAM detail.
 const ev=(id,title,allDay,start,end)=>({eventId:id,etag:'"1"',title,description:'',location:'',allDay,start,end,organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local_fixture'});
 const day=shift(today,2),events=[ev('m1','[합성] 특허법인 미팅',false,`${day}T10:00:00+09:00`,`${day}T11:00:00+09:00`),ev('m2','[합성] 학회 출장',true,day,shift(day,3)),ev('m3','Synthetic review',false,`${day}T15:00:00+09:00`,`${day}T16:00:00+09:00`),ev('m4','[합성] 아주 긴 일정 제목이 이어지는 경우의 말줄임 확인',false,`${day}T18:00:00+09:00`,`${day}T19:00:00+09:00`)];
 await c.route('**/api/calendar/**',r=>{const u=new URL(r.request().url());if(u.pathname==='/api/calendar/status')return r.fulfill({json:{ok:true,state:'connected',configured:true,canWrite:false,canCreate:false,manualCreateEnabled:true,needsReauthorization:true,lastSuccessAt:new Date().toISOString()}});
  if(u.pathname==='/api/calendar/events'&&r.request().method()==='GET')return r.fulfill({json:{ok:true,connection:{state:'connected',configured:true,lastSuccessAt:new Date().toISOString()},events}});return r.continue();});
 for(const [w,shown] of [[360,1],[390,2],[430,2],[1440,3]]){await p.setViewportSize({width:w,height:844});await p.goto(origin+`/calendar?date=${day}&view=month&show=google,lam`);
  const cell=p.locator(`.v2-cal-cell[data-date="${day}"]`);await cell.locator('.v2-cal-pill').first().waitFor();
  const m=await cell.evaluate(e=>{const vis=[...e.querySelectorAll('.v2-cal-pill')].filter(x=>getComputedStyle(x).display!=='none');const more=[...e.querySelectorAll('.v2-cal-more')].find(x=>getComputedStyle(x).display!=='none');
   return {n:vis.length,font:Math.min(...vis.map(x=>parseFloat(getComputedStyle(x).fontSize))),ell:vis.every(x=>getComputedStyle(x).textOverflow==='ellipsis'),lines:Math.max(...vis.filter(x=>!x.hasAttribute('data-cont')).map(x=>Math.round(x.clientHeight/parseFloat(getComputedStyle(x).lineHeight)))),more:more?.textContent??null,label:e.getAttribute('aria-label'),overflow:document.documentElement.scrollWidth>innerWidth};});
  assert.equal(m.n,shown,`${w}: ${shown} titles`);assert.ok(m.font>=10&&m.font<=(w>=1024?11:10),`titles are compact 10–11px (UX-13): ${m.font}`);assert.ok(m.ell,'long titles end in an ellipsis');assert.equal(m.lines,w>=1024?1:2,`${w}: long titles use ${w>=1024?1:2} line(s)`);
  assert.equal(m.more,`+${4-shown}`,`${w}: +N for the rest`);assert.match(m.label,/아주 긴 일정 제목이 이어지는 경우의 말줄임 확인/,'full titles in the accessible name');assert.equal(m.overflow,false,`${w}: no sideways scroll`);
  const cont=await p.locator(`.v2-cal-cell[data-date="${shift(day,1)}"] .v2-cal-pill[data-cont]`).count();assert.ok(cont>=1,'multi-day all-day event continues on the next day');
  assert.ok(await p.evaluate(()=>{const b=document.querySelector('[aria-label="Next month"]'),r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return b.contains(hit)&&r.right<=innerWidth;}),`${w}: › is not covered by the view switch`);
  if(w===360||w===390||w===1440)await p.screenshot({path:`${out}/month-${w}.png`});}
 await p.setViewportSize({width:390,height:844});
 // Month change and long titles keep the page width.
 await p.getByRole('button',{name:'Next month'}).click();await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Connected vs write permission: read-only is said, and the form offers Google's consent for write access.
 await p.goto(origin+`/calendar?date=${day}&view=day&show=google,lam`);await p.getByText('Connected · read only').waitFor();
 await p.getByRole('button',{name:'Add event'}).click();const grant=p.getByRole('link',{name:'Grant calendar access'});await grant.waitFor();assert.equal(await grant.getAttribute('href'),'/api/calendar/connect');
 assert.ok(await p.locator('form').getByRole('button',{name:'Save'}).isDisabled(),'never looks saveable without write access');
 // LAM Research study record: the Day 5 lesson is studied (seeded record); the Day 9 revisit has no linked material.
 await p.goto(origin+`/calendar?date=${today}&view=day&show=lam`);assert.equal(await p.getByRole('radio',{name:/LAM Research/}).count(),1,'source renamed');
 await p.getByRole('button',{name:/Day 5 · 합성 플라즈마 식각/}).click();const det=p.getByRole('complementary',{name:'Selected item'});
 const rec=det.locator('.v2-cal-record');await rec.waitFor();assert.match(await rec.innerText(),/Studied/);
 assert.equal(await rec.getByRole('link',{name:'Open LAM Onboarding'}).getAttribute('href'),'/projects?module=lam&pt=learning');
 await rec.getByRole('link',{name:'Log a session'}).click();await p.waitForURL(/log=1/);await p.locator('#lesson-log[open]').waitFor();
 await p.goto(origin+`/calendar?date=${today}&view=day&show=lam`);await p.getByRole('button',{name:/합성 복습 Day 9/}).click();
 await det.getByText(/Materials not linked/).first().waitFor();assert.match(await det.locator('.v2-cal-record').innerText(),/Revisit/);
 await p.unrouteAll({behavior:'wait'});await c.unrouteAll({behavior:'wait'});

 // 9. No zoom: the viewport locks scale 1, pinch/double-tap zoom off via touch-action, text fields ≥16px on touch.
 await p.goto(origin+'/');const vp=await p.locator('meta[name="viewport"]').getAttribute('content');
 assert.ok(/maximum-scale=1/i.test(vp)&&/user-scalable=(no|0)/i.test(vp),'zoom is locked: '+vp);
 assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.v2-root')).touchAction),'pan-x pan-y');
 await p.getByRole('button',{name:'New task'}).first().click();await dlg.waitFor();
 const fs=await p.evaluate(()=>[...document.querySelectorAll('.v2-tasks input, .v2-tasks select, .v2-tasks textarea')].map(e=>parseFloat(getComputedStyle(e).fontSize)));assert.ok(fs.length>=3&&fs.every(v=>v>=16),'Tasks fields ≥16px '+fs);
 await p.keyboard.press('Escape');

 // 10. Widths × themes: no sideways scroll on the changed screens; Light keeps its own surfaces.
 for(const theme of ['dark','light']){const v=await ctx({},theme);const vp2=await v.newPage();vp2.on('pageerror',e=>errors.push(e.message));
  for(const w of [360,390,430,1440])for(const path of ['/','/settings',`/calendar?date=${today}&view=month&show=google,lam`,`/projects?id=${pat.id}&pt=todo`]){await vp2.setViewportSize({width:w,height:844});await vp2.goto(origin+path);await vp2.waitForLoadState('networkidle');
   assert.equal(await vp2.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`overflow ${theme} ${w} ${path}`);}
  if(theme==='light')assert.notEqual((await vp2.evaluate(()=>getComputedStyle(document.querySelector('.v2-root')).getPropertyValue('--v2-bg'))).trim().toUpperCase(),'#141A2E');
  await v.close();}
 assert.deepEqual(errors,[],'page errors');
 console.log('PASS: bar pinned on 4 screens (no fixed-breaking ancestors, same size, 8px gap, content clears), fade<bar<notice<popover, keyboard hides bar; top fade off→on→off, no taps; graphite page<card<elevated, role tints, weekly theme leads; Today + Next actions first screen (UX-15); Tasks: project choice, injected failure keeps input + retry, idempotent save with read-back, All tasks with project+status+link, unsaved-exit confirm, ⋯ New task preselects project; Notes kept in Tasks › Earlier notes + linkable; Settings 3 tabs + swipe; Korean project tabs (lang=ko, URL values unchanged), English nav; MOCK Google month titles 1/2/2/3 + "+N" at 10px/2 lines (mobile) · 11px/1 line (desktop), multi-day bars, read-only + Grant calendar access; LAM Research study record (Studied / Materials not linked, Log a session, Open LAM Onboarding); no zoom lock, touch-action manipulation, 16px fields; 360/390/430/1440 × Midnight/Light no overflow');
}finally{await browser?.close();await h.close();}
