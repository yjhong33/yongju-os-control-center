// UX-12: mobile width, pinned bottom bar (structure, many scroll positions, landscape), top scroll fade, patent tab order,
// real pager swipe on project/Settings content, LAM Onboarding label, single-source Calendar, LAM date detail with the shared
// lesson renderer, Google access states after consent return, and My Note removal with earlier notes kept inside Tasks.
// Built Worker + isolated D1 with synthetic data. Google Calendar status/events are MOCKED where noted; nothing reaches
// Google. Chromium emulation only — no real phone, no WebKit.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seed,today,shift} from './ux09-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5331,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/ux12-test';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'};
const api=async(path,init)=>{const r=await h.fetch(path,init);const t=await r.text();assert.ok(r.status<300,path+' '+r.status+' '+t);return JSON.parse(t);};
// Elements that stick out of the screen without a clipping/scrolling ancestor, and the page's own width.
const widthProbe=()=>{const W=document.documentElement.clientWidth;const clipped=e=>{for(let a=e.parentElement;a&&a!==document.documentElement;a=a.parentElement){if(/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX))return true;}return false;};
 const out=[...document.querySelectorAll('body *')].filter(e=>{const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden'||s.position==='fixed')return false;const r=e.getBoundingClientRect();if(!r.width&&!r.height)return false;return (r.right>W+0.5||r.left<-0.5)&&!clipped(e);}).map(e=>e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0]);
 return {sw:document.documentElement.scrollWidth,W,out:[...new Set(out)].slice(0,5),metas:document.querySelectorAll('meta[name=viewport]').length,meta:document.querySelector('meta[name=viewport]')?.content??''};};
try{
 await h.login();const {pat,lam}=await seed(h);
 const goal=(await api('/api/life',{method:'POST',headers:J,body:JSON.stringify({type:'goal',title:'[합성] 메모 목표',status:'active'})})).item;
 const oldNote=(await api('/api/life',{method:'POST',headers:J,body:JSON.stringify({type:'journal',title:'[합성] 예전 메모 (프로젝트 미지정)',body:'예전에 쓴 메모 본문 — 원문 그대로 보존',occurredAt:shift(today,-3)})})).item;
 const goalNote=(await api('/api/life',{method:'POST',headers:J,body:JSON.stringify({type:'journal',title:'[합성] 목표에 묶인 메모',body:'목표 메모 본문',occurredAt:shift(today,-4),goalId:goal.id})})).item;
 const taskNote=(await api('/api/life',{method:'POST',headers:J,body:JSON.stringify({type:'journal',title:'[합성] 할 일로 만들 메모',body:'메모에서 만든 할 일의 내용',occurredAt:shift(today,-2)})})).item;
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const ctx=async(opts,theme='dark')=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,...opts});await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const c=await ctx({});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const cdp=await c.newCDPSession(p);
 const touch=async(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const swipe=async(x1,y1,x2,y2,steps=6)=>{await touch('touchStart',x1,y1);for(let k=1;k<=steps;k++)await touch('touchMove',x1+(x2-x1)*k/steps,y1+(y2-y1)*k/steps);await touch('touchEnd');await p.waitForTimeout(260);};

 // 1. Width: one viewport meta with no zoom lock; nothing wider than the screen on the main screens at 360/390/430.
 for(const w of [360,390,430]){await p.setViewportSize({width:w,height:844});
  for(const path of ['/',`/calendar?date=${today}&view=month`,`/calendar?date=${today}&view=day&show=lam`,'/projects',`/projects?id=${pat.id}&pt=todo`,`/projects?id=${pat.id}&pt=materials&mail=t-b`,`/projects?id=${lam.id}&pt=learning`,'/settings#more']){
   await p.goto(origin+path);await p.waitForLoadState('networkidle');await p.waitForTimeout(250);
   const r=await p.evaluate(widthProbe);assert.equal(r.metas,1,'one viewport meta');assert.ok(!/maximum-scale|user-scalable\s*=\s*(no|0)/i.test(r.meta),'zoom not locked');
   assert.equal(r.sw,r.W,`${w} ${path}: page width = screen width`);assert.deepEqual(r.out,[],`${w} ${path}: nothing sticks out`);}}
 await p.setViewportSize({width:390,height:844});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).webkitTextSizeAdjust||getComputedStyle(document.documentElement).textSizeAdjust),'100%','no iOS landscape text inflation');

 // 2. Bottom bar: structure, then top / middle / bottom by real touch scrolling, then landscape. The bar is never covered.
 await p.goto(origin+'/');await p.waitForLoadState('networkidle');
 const structure=await p.evaluate(()=>{const nav=document.querySelector('nav.v2-tabs'),bad=[];for(let e=nav.parentElement;e&&e!==document.documentElement;e=e.parentElement){const s=getComputedStyle(e);for(const k of ['transform','filter','backdropFilter','perspective','contain','willChange'])if(s[k]&&!['none','normal','auto'].includes(s[k]))bad.push(k);if(s.isolation==='isolate')bad.push('isolation');if(s.overflow!=='visible'&&e!==document.body)bad.push('overflow:'+e.className);}
  const negFixed=[...document.querySelectorAll('*')].filter(e=>{const s=getComputedStyle(e);return s.position==='fixed'&&Number(s.zIndex)<0;}).length+(getComputedStyle(document.querySelector('.v2-root'),'::before').position==='fixed'?1:0);return {bad,negFixed};});
 assert.deepEqual(structure.bad,[],'no ancestor changes the fixed containing block, stacking or clipping');assert.equal(structure.negFixed,0,'no fixed z-index:-1 background layer');
 const barAt=()=>p.evaluate(()=>{const nav=document.querySelector('nav.v2-tabs'),r=nav.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);const last=[...document.querySelectorAll('.v2-content > *')].filter(e=>e.getBoundingClientRect().height>0).pop().getBoundingClientRect();
  return {top:Math.round(r.top),h:r.height,gap:Math.round(innerHeight-r.bottom),onTop:nav.contains(hit),vis:getComputedStyle(nav).visibility,y:Math.round(scrollY),clear:Math.round(r.top-last.bottom),max:document.documentElement.scrollHeight-innerHeight};});
 const b0=await barAt();assert.ok(b0.onTop&&b0.vis==='visible'&&b0.h<=60&&Math.abs(b0.gap-8)<=1,'top of page '+JSON.stringify(b0));
 await swipe(200,600,200,300);await p.waitForTimeout(400);const b1=await barAt();assert.ok(b1.y>0,'scrolled by touch');assert.equal(b1.top,b0.top,'middle: same place');assert.ok(b1.onTop,'middle: not covered');
 for(let k=0;k<8;k++)await swipe(200,700,200,150);await p.waitForTimeout(500);const b2=await barAt();assert.ok(b2.y>=b2.max-2,'reached the bottom');assert.equal(b2.top,b0.top,'bottom: same place');assert.ok(b2.onTop&&b2.clear>=0,'bottom: last content clears the bar '+JSON.stringify(b2));
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(400);const bl=await barAt();assert.ok(bl.onTop&&bl.gap>=7&&bl.h<=60,'landscape '+JSON.stringify(bl));
 await p.setViewportSize({width:390,height:844});
 // Layering: popover above the bar, Tasks dialog in the top layer, keyboard state moves the bar away.
 await p.getByRole('button',{name:'More',exact:true}).click();const menu=p.getByRole('menu');await menu.waitFor();
 assert.ok(Number(await menu.evaluate(e=>getComputedStyle(e).zIndex))>Number(await p.evaluate(()=>getComputedStyle(document.querySelector('nav.v2-tabs')).zIndex)));
 // My Note entries are gone from ⋯; New task stays.
 const items=(await menu.getByRole('menuitem').allInnerTexts()).map(t=>t.trim());assert.ok(items.includes('New task')&&!items.some(t=>/note/i.test(t)),'⋯ has no Notes / Note archive: '+items.join('|'));
 await p.keyboard.press('Escape');

 // 3. Top fade: off on first view, on after scrolling, never hit, off again; it uses each theme's own page colour.
 await p.goto(origin+'/');await p.waitForLoadState('networkidle');
 const fade=()=>p.evaluate(()=>{const f=document.querySelector('.v2-top-fade'),s=getComputedStyle(f);return {op:Number(s.opacity),pe:s.pointerEvents,hit:document.elementFromPoint(200,8)?.classList.contains('v2-top-fade'),bg:s.backgroundImage};});
 let f=await fade();assert.equal(f.op,0,'nothing faded on first view');
 await swipe(200,600,200,350);await p.waitForTimeout(400);f=await fade();assert.equal(f.op,1);assert.equal(f.pe,'none');assert.equal(f.hit,false,'fade never takes taps');
 await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400);assert.equal((await fade()).op,0);

 // 4–5. Patent tabs: order/labels; direct link, reload and back; pager swipes through every tab both ways, no wrap.
 const tabs=()=>p.getByRole('tablist',{name:'Project sections'}).getByRole('tab');
 const sel=async()=>(await p.getByRole('tab',{selected:true}).innerText()).trim();
 await p.goto(origin+`/projects?id=${pat.id}&pt=patent`);await tabs().first().waitFor();
 assert.deepEqual((await tabs().allInnerTexts()).map(t=>t.trim()),['할 일','지원 사업','일정','메일 자료함','특허/자료','메모']);assert.equal(await sel(),'특허/자료','direct link keeps its tab');
 await p.reload();await tabs().first().waitFor();assert.equal(await sel(),'특허/자료','refresh keeps the tab');
 await p.goto(origin+`/projects?id=${pat.id}&pt=todo`);await tabs().first().waitFor();
 const order=['할 일','지원 사업','일정','메일 자료함','특허/자료','메모'],keys=['todo','grants','schedule','materials','patent','records'];
 const panelOk=()=>p.evaluate(()=>{const v=[...document.querySelectorAll('[role=tabpanel]')].filter(e=>!e.hidden);return v.length===1&&v[0].getBoundingClientRect().height>40&&v[0].innerText.trim().length>0;});
 // Drag feedback: mid-gesture the visible panel follows the finger.
 await touch('touchStart',300,460);for(const x of [285,260,230])await touch('touchMove',x,462);
 assert.match(await p.evaluate(()=>getComputedStyle(document.querySelector('[role=tabpanel]:not([hidden])')).transform),/matrix/,'panel follows the finger');await touch('touchEnd');await p.waitForTimeout(300);
 assert.equal(await sel(),order[1],'drag past the threshold → next tab');
 for(let k=2;k<order.length;k++){await swipe(310,460,90,470);assert.equal(await sel(),order[k],`swipe left → ${order[k]}`);assert.match(p.url(),new RegExp(`pt=${keys[k]}`));assert.ok(await panelOk(),'panel shown, not blank');}
 await swipe(310,460,90,470);assert.equal(await sel(),'메모','no wrap past the last tab');
 for(let k=order.length-2;k>=0;k--){await swipe(90,460,310,470);assert.equal(await sel(),order[k],`swipe right → ${order[k]}`);}
 await swipe(90,460,310,470);assert.equal(await sel(),'할 일','no wrap before the first tab');
 // Diagonal but clearly horizontal still switches; vertical, edge, input, small movements and taps do not.
 await swipe(300,420,140,470);assert.equal(await sel(),'지원 사업','diagonal-horizontal swipe switches');await swipe(140,420,300,470);
 await swipe(200,600,215,300);assert.equal(await sel(),'할 일','vertical drag never switches');
 await swipe(8,460,260,460);assert.equal(await sel(),'할 일','screen-edge start left to the browser');
 await swipe(300,460,285,462);assert.equal(await sel(),'할 일','small movement ignored');
 const field=p.getByRole('textbox',{name:'New task'});const fb=await field.boundingBox();await swipe(fb.x+fb.width-20,fb.y+fb.height/2,fb.x+10,fb.y+fb.height/2);assert.equal(await sel(),'할 일','gesture in a text field ignored');
 // Rapid swipes land on the right tab with content.
 for(let k=0;k<3;k++)await swipe(310,460,90,470,3);assert.equal(await sel(),'메일 자료함');assert.ok(await panelOk());
 // Wide table inside a mail scrolls itself, not the tab.
 await p.goto(origin+`/projects?id=${pat.id}&pt=materials&mail=t-b`);await p.locator('.v2-lam-table-wrap').waitFor();const tb=await p.locator('.v2-lam-table-wrap').boundingBox();
 await swipe(tb.x+tb.width-30,tb.y+tb.height/2,tb.x+30,tb.y+tb.height/2);assert.equal(await sel(),'메일 자료함','inner horizontal scroller keeps the gesture');
 // Per-tab scroll position is kept; hidden panels are hidden from focus and screen readers.
 await p.goto(origin+`/projects?id=${pat.id}&pt=todo`);await tabs().first().waitFor();await p.evaluate(()=>scrollTo(0,0));
 await swipe(310,460,90,470);await p.evaluate(()=>scrollTo(0,200));await p.waitForTimeout(200);const y1=await p.evaluate(()=>scrollY);
 await swipe(90,460,310,470);await swipe(310,460,90,470);await p.waitForTimeout(300);{const y2=await p.evaluate(()=>scrollY),mx=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight);assert.ok(Math.abs(y2-y1)<=2,'tab scroll position kept '+JSON.stringify({y1,y2,mx,sel:await sel()}));}
 assert.equal(await p.evaluate(()=>[...document.querySelectorAll('[role=tabpanel][hidden]')].every(e=>getComputedStyle(e).display==='none')),true,'inactive panels are not rendered for focus/AT');
 // Keyboard still works on the tab row.
 await p.getByRole('tab',{name:'지원 사업'}).focus();await p.keyboard.press('ArrowRight');assert.equal(await sel(),'일정');
 // Reduced motion: no movement while dragging.
 const rm=await ctx({reducedMotion:'reduce'});const rp=await rm.newPage();const rc=await rm.newCDPSession(rp);await rp.goto(origin+`/projects?id=${pat.id}&pt=todo`);await rp.getByRole('tab',{selected:true}).waitFor();
 await rc.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:300,y:460,id:1}]});for(const x of [280,250,220])await rc.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:462,id:1}]});
 assert.equal(await rp.evaluate(()=>getComputedStyle(document.querySelector('[role=tabpanel]:not([hidden])')).transform),'none','reduced motion: nothing moves');await rc.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await rm.close();
 // Settings uses the same pager: three tabs, both directions, no wrap.
 await p.goto(origin+'/settings');await p.locator('#display').waitFor();const cur=async()=>(await p.getByRole('navigation',{name:'Settings sections'}).locator('[aria-current="page"]').innerText()).trim();
 await swipe(310,460,90,470);assert.equal(await cur(),'Connections');await swipe(310,460,90,470);assert.equal(await cur(),'More');await swipe(310,460,90,470);assert.equal(await cur(),'More');await swipe(90,460,310,470);assert.equal(await cur(),'Connections');

 // 6. LAM Onboarding label (app-owned) — the stored project name stays as written.
 await p.goto(origin+'/settings#more');await p.locator('#more').waitFor();await p.waitForFunction(()=>[...document.querySelectorAll('#more *')].some(e=>e.childElementCount===0&&e.textContent.trim()==='LAM Onboarding'&&e.offsetParent!==null),null,{timeout:10000});
 assert.equal(await p.getByText(/\bLam Onboarding\b/).count(),0,'no "Lam Onboarding" label left (the project name "Lam Research Onboarding" is data)');

 // 7–8. Calendar: one source at a time; LAM date detail with the same lesson content as the project.
 await p.goto(origin+`/calendar?date=${today}&view=day&show=google,lam`);const radios=p.getByRole('radiogroup',{name:'Calendar source'}).getByRole('radio');await radios.first().waitFor();
 assert.equal(await radios.count(),2);assert.equal(await p.getByRole('radio',{name:/Google Calendar/}).getAttribute('aria-checked'),'true','an old two-source link opens Google');
 assert.equal(await p.locator('[aria-checked="true"][role=radio]').count(),1,'exactly one source selected');
 assert.equal(await p.getByRole('button',{name:/Day 5 · 합성 플라즈마 식각/}).count(),0,'Google source shows no LAM items');
 await p.getByRole('radio',{name:/Google Calendar/}).focus();await p.keyboard.press('ArrowRight');assert.equal(await p.getByRole('radio',{name:/LAM Research/}).getAttribute('aria-checked'),'true','arrow key selects the other source');
 assert.match(p.url(),/show=lam/);assert.match(p.url(),new RegExp(`date=${today}`));assert.match(p.url(),/view=day/,'date and view kept');
 assert.equal(await p.getByRole('button',{name:'Add event'}).count(),0,'no Google add button while LAM is shown');
 await p.getByRole('button',{name:/Day 5 · 합성 플라즈마 식각/}).click();const det=p.getByRole('complementary',{name:'Selected item'});
 await det.getByText(/Day 5/).first().waitFor();assert.match(await det.locator('.v2-lam-facts').innerText(),/Arrived[\s\S]*Studied/,'arrival and study kept apart');
 await det.getByText('Read the lesson').click();await det.locator('.v2-lam-block[data-tone="lesson"]').waitFor();assert.match(await det.locator('.v2-lam-block[data-tone="lesson"]').innerText(),/합성 본문/,'same lesson body as the project');
 assert.match(await det.getByRole('link',{name:'Open material'}).getAttribute('href'),/projects\?module=lam&pt=learning&lesson=/,'goes to the same lesson in LAM Onboarding');
 await p.getByRole('button',{name:/합성 복습 Day 9/}).click();await det.getByText(/Materials not linked/).first().waitFor();
 await p.goto(origin+`/calendar?date=${shift(today,20)}&view=day&show=lam`);await p.getByText('No LAM Research lesson or study record on this day.').first().waitFor();
 await p.route('**/api/lam-journal*',r=>r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}));await p.reload();
 await p.getByText(/Couldn’t load LAM Research/).first().waitFor();assert.equal(await p.getByText('No LAM Research lesson or study record on this day.').count(),0,'a failure is not shown as an empty day');await p.unroute('**/api/lam-journal*');
 await p.goto(origin+`/calendar?date=${today}&view=day&show=google`);await p.getByText('Google Calendar isn’t connected, so no events are shown.').first().waitFor();

 // 9. Google access (MOCK status): read-only vs reconnect vs can add; after consent return the result follows the re-read status.
 let mock={ok:true,state:'connected',configured:true,canWrite:false,canCreate:false,manualCreateEnabled:true,needsReauthorization:true,lastSuccessAt:new Date().toISOString()};
 await c.route('**/api/calendar/status',r=>r.fulfill({json:mock}));
 await p.goto(origin+'/settings#gcal-h');await p.locator('#gcal-h').waitFor();await p.getByText('Connected · reconnect to add events').waitFor();
 mock={...mock,needsReauthorization:false};await p.reload();await p.getByText('Connected · read only').first().waitFor();
 mock={...mock,canCreate:true};await p.goto(origin+'/settings?calendar=connected#gcal-h');await p.getByText('Google Calendar connected · you can add events.').waitFor();assert.ok(!p.url().includes('calendar=connected'),'return code removed from the URL');
 mock={...mock,canCreate:false};await p.goto(origin+'/settings?calendar=connected#gcal-h');await p.getByText(/connected · read only\. Adding events wasn’t granted/).waitFor();
 await c.unroute('**/api/calendar/status');

 // 10. My Note removed: no separate entry anywhere; earlier notes live in Tasks; old links land there; data untouched.
 await p.goto(origin+'/');await p.waitForLoadState('networkidle');assert.equal(await p.getByRole('button',{name:/Write a note|^Note$/}).count(),0);
 assert.equal((await p.locator('.v2-capture-btn').innerText()).trim(),'Tasks');
 await p.goto(origin+'/settings#more');await p.locator('#more').waitFor();assert.equal(await p.getByRole('heading',{name:'Notes',exact:true}).count(),0,'no Notes panel in Settings');await p.getByRole('heading',{name:'Export my records'}).waitFor();
 for(const old of ['/#capture','/settings#memo-h','/settings#records','/life#footsteps']){await p.goto(origin+old);const notes=p.getByRole('heading',{name:'Earlier notes'});await notes.waitFor();assert.ok(await notes.isVisible(),old+' opens Earlier notes');await p.keyboard.press('Escape');}
 await p.goto(origin+'/');await p.getByRole('button',{name:'New task'}).click();const dlg=p.getByRole('dialog',{name:'Tasks'});await dlg.waitFor();
 await dlg.getByRole('tab',{name:'All tasks'}).click();await dlg.getByRole('button',{name:'Earlier notes'}).click();
 const row=dlg.locator('.v2-tasks-note').filter({hasText:'예전 메모 (프로젝트 미지정)'});await row.waitFor();assert.match(await row.innerText(),/Project not assigned/);
 await row.getByRole('button',{name:'Link to project'}).click();await row.getByRole('combobox',{name:'Project'}).selectOption(pat.id);await row.getByRole('button',{name:'Save link'}).click();
 await row.getByRole('link',{name:/특허 사업화/}).waitFor();
 const linked=(await api('/api/life?view=life')).life.journal.find(n=>n.id===oldNote.id);assert.equal(linked.projectId,pat.id);assert.equal(linked.body,'예전에 쓴 메모 본문 — 원문 그대로 보존','note text unchanged');
 // A note under a goal can't be linked to a project outside that goal: the server refuses (422), the UI says why, nothing changes.
 const gr=dlg.locator('.v2-tasks-note').filter({hasText:'목표에 묶인 메모'});await gr.getByRole('button',{name:'Link to project'}).click();await gr.getByRole('combobox',{name:'Project'}).selectOption(pat.id);await gr.getByRole('button',{name:'Save link'}).click();
 await gr.getByRole('alert').filter({hasText:/isn’t under this note’s goal/}).waitFor();const gn=(await api('/api/life?view=life')).life.journal.find(n=>n.id===goalNote.id);assert.equal(gn.projectId??null,null,'refused link wrote nothing');assert.equal(gn.goalId,goal.id,'goal kept');
 await gr.getByRole('button',{name:'Cancel'}).click();
 const tn=dlg.locator('.v2-tasks-note').filter({hasText:'할 일로 만들 메모'});await tn.getByRole('button',{name:'Make a task'}).click();
 await dlg.getByText(/From the note “\[합성\] 할 일로 만들 메모”/).waitFor();assert.equal(await dlg.getByRole('textbox',{name:'Title'}).inputValue(),'[합성] 할 일로 만들 메모');
 await dlg.getByRole('combobox',{name:'Project'}).selectOption(lam.id);await dlg.getByRole('button',{name:'Save task'}).click();await dlg.getByText(/^Saved to /).waitFor();
 const step=(await api(`/api/projects/${lam.id}/steps`)).items.find(s=>s.title==='[합성] 할 일로 만들 메모');assert.ok(step,'task saved in the chosen project');assert.equal(step.evidence?.kind,'note');assert.equal(step.evidence?.ref,taskNote.id,'task keeps its source note');
 const kept=(await api('/api/life?view=life')).life.journal.find(n=>n.id===taskNote.id);assert.equal(kept.body,'메모에서 만든 할 일의 내용','source note kept as it was');assert.equal(kept.projectId,lam.id,'note linked to the task project');
 await dlg.getByRole('tab',{name:'All tasks'}).click();await dlg.getByRole('button',{name:'Earlier notes'}).click();await dlg.getByRole('link',{name:'Archived notes'}).waitFor();
 await dlg.getByRole('link',{name:'Archived notes'}).click();await p.getByRole('heading',{name:'Archived notes'}).waitFor();

 // 11. Widths × themes: no sideways scroll on the changed screens.
 for(const theme of ['dark','light']){const v=await ctx({},theme);const vp=await v.newPage();vp.on('pageerror',e=>errors.push(e.message));
  for(const w of [360,390,430,1440])for(const path of ['/',`/calendar?date=${today}&view=month&show=lam`,`/projects?id=${pat.id}&pt=grants`,'/settings#more']){await vp.setViewportSize({width:w,height:844});await vp.goto(origin+path);await vp.waitForLoadState('networkidle');
   const r=await vp.evaluate(widthProbe);assert.equal(r.sw,r.W,`${theme} ${w} ${path}`);assert.deepEqual(r.out,[],`${theme} ${w} ${path}`);}
  await v.close();}
 assert.deepEqual(errors,[],'page errors');
 console.log('PASS: width = screen on 8 screens × 360/390/430 (1 viewport meta, no zoom lock, text-size-adjust 100%); bar: no fixed-breaking/stacking/clipping ancestors, no z-index:-1 fixed layer, same place + uncovered at top/middle/bottom by touch scroll and in landscape, last content clears it, popover above; top fade off→on→off, never hit; patent tabs 할 일·지원 사업·일정·메일 자료함·특허/자료·메모 with direct link/refresh; pager: drag feedback, full sequence both ways, no wrap, diagonal ok, vertical/edge/small/text-field/inner-table ignored, rapid swipes, scroll kept, hidden panels, keyboard, reduced motion; Settings pager; LAM Onboarding label; Calendar single source (radio, arrow keys, URL, no Google add for LAM, old two-source link), LAM detail with shared lesson body, Materials not linked, empty vs failed; MOCK Google access read-only/reconnect/can-add and consent return re-read; My Note removed (⋯, Settings, home), old links → Earlier notes, link keeps goal + text, Make a task keeps source note, Archived notes; 360/390/430/1440 × Midnight/Light no overflow');
}finally{await browser?.close();await h.close();}
