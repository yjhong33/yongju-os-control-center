// UX-15: dark start without a separate launch page, YH manager lockup, Home order, several open tasks per project, refresh
// without flashing, and no sideways page movement. Built Worker, isolated D1, synthetic owner, installed Chrome (touch
// emulation). Real Android installed-app behaviour is not covered here.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx15,LONG_TASK} from './ux15-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5365,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='docs/evidence/ux-15';mkdirSync(out,{recursive:true});
try{
 await h.login();const s=await seedUx15(h);
 // Static shell: the page colour is set before any stylesheet and the launch lockup is in the first HTML (UX-17).
 const shell=await (await h.fetch('/')).text();
 assert.ok(shell.indexOf('<style>html{background:#0E0F11')<shell.indexOf('</head>')&&/<meta name="color-scheme" content="dark light"/.test(shell),'page colour and colour scheme in <head>');
 assert.match(shell,/<style>html\{background:#0E0F11;color-scheme:dark\}html\[data-theme=light\]\{background:#F2F2EF;color-scheme:light\}<\/style>/,'pre-paint page colour');
 // UX-17: the first HTML is the Claude-style launch screen (Y icon + serif wordmark, dark, styled inline) — no old copy.
 assert.ok(shell.includes('yh-launch')&&shell.includes('yh-wordmark')&&shell.includes('aria-label="Opening YH manager"'),'launch lockup in the first HTML');
 assert.ok(/class="yh-launch"[^>]*style="[^"]*background:#0E0F11/i.test(shell),'launch is dark before any stylesheet');
 assert.ok(!shell.includes('Opening your workspace')&&!shell.includes('yh-launch-mark'),'no old launch copy or text mark');
 assert.ok(!/[가-힣]{2,}|합성/.test(shell),'shell has no user data');
 const manifest=await (await h.fetch('/manifest.webmanifest')).json();
 assert.equal(manifest.name,'YH manager');assert.equal(manifest.background_color,'#0E0F11');assert.equal(manifest.theme_color,'#0E0F11');
 assert.ok(manifest.icons.some(i=>i.purpose==='maskable'&&i.sizes==='512x512'),'maskable icon');
 for(const i of manifest.icons)assert.equal((await h.fetch(i.src)).status,200,i.src);

 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const ctx=async(width,theme='dark',height=844)=>{const c=await browser.newContext({viewport:{width,height},isMobile:width<1024,hasTouch:width<1024});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  if(theme==='light')await c.addInitScript(()=>{try{localStorage.setItem('yj-theme','light');}catch{}});return c;};

 // 1. Start sequence (390, both themes): while Home's data is held back the launch screen shows — dark #0E0F11 in both
 //    themes (it continues the dark system splash), one Y icon beside the wordmark in the middle — then it fades over Home.
 for(const theme of ['dark','light']){
  const c=await ctx(390,theme),p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let release;const gate=new Promise(r=>{release=r;});await p.route('**/api/life?view=home',async r=>{await gate;await r.continue();});
  const apiCalls=[];p.on('request',r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/'))apiCalls.push(u.pathname+u.search);});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.getByRole('status',{name:'Opening YH manager'}).waitFor();
  const frame=await p.evaluate(()=>{const l=document.querySelector('.yh-launch'),r=l.getBoundingClientRect(),i=l.querySelector('.yh-icon').getBoundingClientRect(),w=l.querySelector('.yh-wordmark').getBoundingClientRect();
   return {bg:getComputedStyle(l).backgroundColor,full:r.width===innerWidth&&r.height===innerHeight,
    icons:[...document.querySelectorAll('.yh-icon')].filter(e=>e.getBoundingClientRect().width>0).length,tabs:!!document.querySelector('.v2-tabs'),
    centre:Math.abs((i.left+w.right)/2-innerWidth/2),middle:Math.abs((i.top+i.bottom)/2-innerHeight/2),align:Math.abs((i.top+i.bottom)/2-(w.top+w.bottom)/2),wordLeftOfIcon:w.left<i.right};});
  assert.equal(frame.bg,'rgb(14, 15, 17)',`${theme}: launch is Midnight like the system splash`);assert.ok(frame.full,'full screen');
  assert.equal(frame.icons,1,'one logo on screen');assert.ok(!frame.tabs,'no app chrome behind it yet');
  assert.ok(frame.centre<=2&&frame.middle<=2&&frame.align<=2&&!frame.wordLeftOfIcon,'icon left, wordmark right, centred '+JSON.stringify(frame));
  if(theme==='dark')await p.screenshot({path:`${out}/start-frame-dark-390.png`});
  release();await p.locator('#pj-h').waitFor();await p.unroute('**/api/life?view=home');
  await p.locator('.yh-launch').waitFor({state:'detached'});assert.equal(await p.getByRole('status',{name:'Loading'}).count(),0);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),theme==='dark'?'rgb(14, 15, 17)':'rgb(242, 242, 239)',`${theme}: Home in its theme`);
  assert.equal(await p.evaluate(()=>document.querySelector('meta[name=theme-color]').content),theme==='dark'?'#0E0F11':'#F2F2EF',`${theme}: status bar colour`);
  await p.waitForTimeout(500);
  // All of Home's first reads start together (no second wave after render) and tasks come from ONE request.
  assert.equal(apiCalls.filter(u=>u==='/api/tasks?status=open').length,1,'one task read for all projects');
  assert.equal(apiCalls.filter(u=>/^\/api\/projects\/[^/]+\/steps/.test(u)).length,0,'no per-project task requests');
  for(const u of ['/api/life?view=home','/api/library','/api/project-modules'])assert.equal(apiCalls.filter(x=>x===u).length,1,`${u} once`);
  // Brand lockup: icon and wordmark share a centre line; the name is real text for assistive tech.
  const brand=await p.evaluate(()=>{const b=document.querySelector('.v2-mobile-top .yh-brand'),i=b.querySelector('.yh-icon').getBoundingClientRect(),w=b.querySelector('.yh-wordmark').getBoundingClientRect();
   return {dy:Math.abs((i.top+i.bottom)/2-(w.top+w.bottom)/2),wh:w.height,iw:i.width,gap:w.left-i.right};});
  assert.ok(brand.dy<=2&&brand.wh>=20&&brand.iw>=24&&brand.gap>=6&&brand.gap<=12,JSON.stringify(brand));
  assert.ok(await p.getByRole('link',{name:'YH manager, Home'}).first().isVisible());
  // 2. Home order: Today → Next Actions → Needs Attention, the same in the DOM and on screen.
  const order=await p.evaluate(()=>['agenda-h','pj-h','new-h'].map(id=>{const e=document.getElementById(id);return {y:e.getBoundingClientRect().top,i:[...document.querySelectorAll('h2')].indexOf(e)};}));
  assert.ok(order[0].y<order[1].y&&order[1].y<order[2].y&&order[0].i<order[1].i&&order[1].i<order[2].i,JSON.stringify(order));
  assert.deepEqual(errors,[]);
  if(theme==='light')await p.screenshot({path:`${out}/home-light-390.png`});
  await c.close();
 }

 // 3. Next Actions with several tasks (390 dark).
 const c=await ctx(390),p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/');await p.locator('#pj-h').waitFor();
 const card=name=>p.locator('.v2-pj-card').filter({has:p.getByRole('link',{name,exact:true})});
 const many=card('[합성] 태스크가 많은 프로젝트'),rows=many.locator('.v2-pj-task');
 assert.equal(await rows.count(),3,'three open tasks first');
 assert.equal(await rows.first().getAttribute('data-next'),'true','next task first and marked');
 assert.match(await rows.first().innerText(),/대표 다음 할 일[\s\S]*Next · Due/);
 assert.match(await many.locator('.v2-pj-due').innerText(),/^5 open$/,'header counts open tasks');
 const more=many.getByRole('button',{name:'Show all tasks · 5'});await more.click();
 assert.equal(await rows.count(),5);assert.equal(await more.count(),0);
 const all=await rows.allInnerTexts();
 assert.ok(all.some(t=>t.includes('Waiting')),'waiting task kept and labelled');
 assert.ok(!all.some(t=>/완료된 태스크|취소\(보관\)된 태스크/.test(t)),'done and cancelled tasks are not in the open list');
 const long=rows.filter({hasText:'출원인변경 이후'});assert.ok(await long.getByRole('button',{name:'Show all'}).isVisible(),'long title has a full-text path');
 await long.getByRole('button',{name:'Show all'}).click();assert.match(await long.innerText(),new RegExp(LONG_TASK.slice(-12)));
 const checks=await rows.locator('.v2-todo-check').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height);}));assert.ok(checks.every(v=>v>=44),'44px done targets '+checks);
 assert.equal(await card('[합성] 태스크 하나').locator('.v2-pj-task').count(),1);
 assert.ok(await card('[합성] 태스크 없는 프로젝트').getByRole('link',{name:'Set the next task'}).isVisible(),'0 tasks: set the next task');
 assert.equal(await card('[합성] 태스크가 많은 프로젝트').getByRole('button',{name:'Project actions'}).count(),1,'project menu kept');
 await many.screenshot({path:`${out}/next-actions-card-dark-390.png`});
 // Same open tasks and count as the project's own 할 일 tab.
 const homeTitles=(await rows.locator('.v2-pj-action').allInnerTexts()).map(t=>t.trim()).sort();
 await p.goto(origin+`/projects?id=${s.many.id}&pt=todo`);await p.locator('[data-swipe]').waitFor();
 const projectTitles=(await p.locator('button[aria-label^="Done: "]').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label').slice(6)))).sort();
 assert.deepEqual(homeTitles,projectTitles,'home and project show the same open tasks');
 // 4. Done on Home → gone at once, Undo brings it back; done again → in the project's Done; Reopen there → back on Home.
 await p.goto(origin+'/');await p.locator('#pj-h').waitFor();
 const target='[합성] 네 번째 태스크'; // third row: next first, then by due date
 await many.getByRole('button',{name:`Done: ${target}`}).click();
 await p.waitForFunction(t=>![...document.querySelectorAll('.v2-pj-action')].some(e=>e.textContent===t),target);
 await many.getByRole('button',{name:'Undo'}).click();
 await many.getByRole('button',{name:`Done: ${target}`}).waitFor();
 await many.getByRole('button',{name:`Done: ${target}`}).click();await p.waitForTimeout(600);
 await p.goto(origin+`/projects?id=${s.many.id}&pt=todo`);await p.locator('summary').filter({hasText:'Done ·'}).click();
 await p.locator('li').filter({hasText:target}).getByRole('button',{name:'Reopen'}).click();await p.getByRole('button',{name:`Done: ${target}`}).waitFor();
 await p.goto(origin+'/');await p.locator('#pj-h').waitFor();
 await many.getByRole('button',{name:`Done: ${target}`}).waitFor();
 // 5. A refresh keeps Home on screen (no flash back to the loading frame).
 await p.evaluate(()=>{window.__flash=false;new MutationObserver(()=>{if(document.querySelector('[data-private-shell-loading]'))window.__flash=true;}).observe(document.body,{subtree:true,childList:true});window.dispatchEvent(new Event('yongju-private-refresh'));});
 await p.waitForTimeout(1200);assert.equal(await p.evaluate(()=>window.__flash),false,'refresh keeps the screen');
 // 6. Sideways drags on Home: page width, scrollX, visual viewport and bar never move (touch, default zoom).
 const cdp=await c.newCDPSession(p);const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const geo=()=>p.evaluate(()=>({x:scrollX,w:document.documentElement.scrollWidth,vv:visualViewport.offsetLeft,bar:document.querySelector('.v2-tabs').getBoundingClientRect().left}));
 const start=await geo();
 for(const sel of ['.v2-home-head','#agenda','.v2-pj-stack','.v2-role-attention']){const el=p.locator(sel).first();await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();const y=Math.round(b.y+Math.min(30,b.height/2));
  for(const dir of [-1,1]){const x0=dir<0?330:60;await touch('touchStart',x0,y);for(let n=1;n<=8;n++){await touch('touchMove',x0+dir*n*32,y);const g=await geo();assert.deepEqual([g.x,g.w,g.vv,g.bar],[0,390,0,start.bar],`${sel} drag`);}await touch('touchEnd');}}
 assert.deepEqual(errors,[]);await c.close();

 // 7. Widths × themes, and a large-text approximation (300 CSS px): no sideways overflow on Home and Projects.
 for(const theme of ['dark','light'])for(const width of [300,360,390,430,1440]){
  const c2=await ctx(width,theme,width>=1024?900:844),p2=await c2.newPage();
  for(const path of ['/','/projects']){await p2.goto(origin+path);await p2.locator(path==='/'?'#pj-h':'.v2-project-grid').first().waitFor();await p2.waitForTimeout(300);
   const w=await p2.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.equal(w[0],w[1],`${theme} ${width} ${path} width`);}
  if([360,430,1440].includes(width)){await p2.goto(origin+'/');await p2.locator('#pj-h').waitFor();await p2.waitForTimeout(300);await p2.screenshot({path:`${out}/home-${theme}-${width}.png`});}
  await c2.close();
 }
 console.log('PASS UX-15/17: pre-paint colour + Claude-style launch (centred lockup, dark, one logo, fades) (dark/light), manifest colours/maskable, lockup alignment, Today→Next Actions→Needs Attention, one /api/tasks read, 3 tasks + Show all · N, next first, waiting kept, done/cancelled excluded, long title path, 44px checks, 0/1/many, same set as project, Done/Undo/Reopen → Home, refresh without flash, sideways drags fixed, 300–1440 × both themes no overflow');
}finally{await browser?.close();await h.close();}
