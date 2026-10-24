// Next Actions cards (user request 2026-10-24): no due dates, one fixed card height whatever the card holds, a long task
// title slides in from the right on one line, and a long press drags a task into a new order saved through the real
// POST /api/projects/:id/steps/reorder into D1. Built Worker + isolated D1 + synthetic owner + installed Chrome (touch via
// CDP on a phone-sized emulated viewport; not a real device).
// Usage: node tests/next-actions-cards.browser.mjs   → docs/evidence/next-actions-cards/
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5394),origin=`http://127.0.0.1:${port}`,out='docs/evidence/next-actions-cards';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'};
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);
 await seedUx19(h);const db=h.db();
 const post=async(p,b)=>{const r=await h.fetch(p,{method:'POST',headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
 const many=(await post('/api/life',{type:'project',title:'[합성] 아빠 일 챙기기',status:'active'})).item;
 const titles=['[합성] 병원 예약 확인','[합성] 보험 서류 정리하고 담당자에게 회신하기 — 첨부 목록 다시 확인','[합성] 세금 고지서','[합성] 은행 방문'];
 for(const [i,title] of titles.entries())await post(`/api/projects/${many.id}/steps`,{clientId:`na-${i}`,title,makeNext:i===0,dueOn:'2026-11-0'+(i+1)});
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const ctx=async(width,theme='dark')=>{const c=await browser.newContext({viewport:{width,height:width<1024?900:1000},isMobile:width<1024,hasTouch:width<1024,deviceScaleFactor:2});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return c;};
 const home=async p=>{await p.goto(origin+'/',{waitUntil:'networkidle'});await p.locator('#pj-h').waitFor();await p.locator('.yh-launch').waitFor({state:'detached'});await p.waitForTimeout(200);};
 const card=p=>p.locator('.v2-pj-card',{hasText:'아빠 일 챙기기'});

 // 1. Same height on every card, no dates, one-line titles, 44px targets.
 for(const [w,theme] of [[360,'dark'],[390,'dark'],[430,'dark'],[1440,'dark'],[390,'light']]){const c=await ctx(w,theme),p=await c.newPage();await home(p);
  const cards=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack > .v2-pj-card')].map(card=>({name:card.querySelector('.v2-pj-name-text').textContent,h:card.getBoundingClientRect().height,
   lines:[...card.querySelectorAll('.v2-pj-action')].map(a=>Math.round(a.getBoundingClientRect().height)),text:card.innerText})));
  assert.equal(cards.length,5);
  assert.equal(new Set(cards.map(c=>Math.round(c.h))).size,1,`${w}: one card height ${cards.map(c=>c.h)}`);
  for(const c of cards){assert.doesNotMatch(c.text,/\b(Due|Overdue|Planned) \d/,`${w} ${c.name}: no dates`);assert.ok(c.lines.every(l=>l<=22),`${w} ${c.name}: one-line titles ${c.lines}`);}
  const long=card(p).locator('.v2-marquee',{hasText:'보험 서류'}).first();
  if(w<1024){assert.equal(await long.getAttribute('data-run'),'','long title runs');
   const x0=await long.locator('.v2-marquee-track').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m41);await p.waitForTimeout(2500);
   const x1=await long.locator('.v2-marquee-track').evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m41);assert.ok(x1<x0-5,`slides left ${x0}→${x1}`);}
  // Only a title that does not fit moves; one that fits stays still.
  const runs=await p.evaluate(()=>[...document.querySelectorAll('.v2-pj-stack .v2-marquee')].map(m=>({t:m.title,run:m.hasAttribute('data-run'),fits:m.querySelector('.v2-marquee-text').offsetWidth<=m.clientWidth+1})));
  for(const r of runs)assert.equal(r.run,!r.fits,`${w} ${r.t}: runs only when it does not fit`);
  assert.ok(runs.some(r=>!r.run),`${w}: some titles stay still`);
  await p.locator('.v2-pj-stack').screenshot({path:`${out}/cards-${w}-${theme}.png`});
  await c.close();}

 // 2. A swipe that moves at once scrolls (no lift); a long press then drag moves the first task below the second.
 const order=async()=>(await db.prepare("SELECT title FROM project_steps WHERE project_id=? AND archived_at IS NULL ORDER BY position").bind(many.id).all()).results.map(r=>r.title);
 assert.deepEqual(await order(),titles);
 const c=await ctx(390),p=await c.newPage();await home(p);
 await card(p).scrollIntoViewIfNeeded();
 const cdp=await c.newCDPSession(p);const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 const row=await card(p).locator('.v2-pj-task').first().locator('.v2-pj-task-main').boundingBox(),x=row.x+row.width/2,y=row.y+row.height/2;
 await touch('touchStart',x,y);for(let i=1;i<=4;i++)await touch('touchMove',x,y+i*8);await p.waitForTimeout(600);
 assert.equal(await card(p).locator('[data-lifted]').count(),0,'moving right away does not lift');await touch('touchEnd',x,y);await p.waitForTimeout(100);
 const scroll0=await p.evaluate(()=>scrollY);
 await touch('touchStart',x,y);await p.waitForTimeout(650);
 assert.equal(await card(p).locator('[data-lifted]').count(),1,'long press lifts the task');
 for(let i=1;i<=9;i++){await touch('touchMove',x,y+i*5);await p.waitForTimeout(16);}
 await card(p).screenshot({path:`${out}/dragging-390.png`});
 assert.equal(await p.evaluate(()=>scrollY),scroll0,'the page does not scroll while dragging');
 const saved=p.waitForResponse(r=>r.url().endsWith('/steps/reorder')&&r.request().method()==='POST');
 await touch('touchEnd',x,y+45);assert.equal((await saved).status(),200);
 await p.waitForTimeout(800);
 assert.deepEqual(await order(),[titles[1],titles[0],titles[2],titles[3]],'new order saved in D1');
 assert.deepEqual((await card(p).locator('.v2-marquee-text:not(.v2-marquee-copy)').allInnerTexts()).slice(0,2),[titles[1],titles[0]],'Home shows the new order');
 await p.reload({waitUntil:'networkidle'});await p.locator('.yh-launch').waitFor({state:'detached'});
 assert.deepEqual((await card(p).locator('.v2-marquee-text:not(.v2-marquee-copy)').allInnerTexts()).slice(0,2),[titles[1],titles[0]],'order survives a reload');
 // The card stays its height and scrolls the other tasks inside.
 assert.ok(await card(p).locator('.v2-pj-tasks').evaluate(e=>e.scrollHeight>e.clientHeight+40),'extra tasks scroll inside the card');
 await card(p).screenshot({path:`${out}/after-drag-390.png`});
 await c.close();
 console.log('next-actions-cards: pass');
}finally{await browser?.close();await h.close?.();}
