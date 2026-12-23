// Home with several challenges (2026-11-26, user: "why does the quote change with each project? and let many slide").
// Built Worker, isolated D1, synthetic owner, 390px touch: the hero quote stays the same when another challenge chip is
// chosen, and with many challenges the chip row scrolls sideways (marked data-no-swipe so the tab swipe leaves it alone)
// and keeps the chosen chip in view.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/home-quote-chips';mkdirSync(out,{recursive:true});const port=5508,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 const names=['아침 루틴 챌린지','꾸준한 공부','인스타 키우기','물 마시기 습관','저녁 산책 챌린지','처음 시작'];const projects=[];
 for(const [k,title] of names.entries()){const r=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title,start:kst(k===0?-12:-k),end:kst(k===0?17:89),items:[{label:'항목 '+(k+1)}]});assert.ok(r?.challenge?.id,JSON.stringify(r).slice(0,160));projects.push(r.challenge);if(k===5){await h.db().prepare('DELETE FROM personal_os_day_item_schedules WHERE item_id=?').bind(r.items[0].id).run();await h.db().prepare('DELETE FROM personal_os_day_items WHERE project_id=?').bind(r.challenge.id).run();}}
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();await p.goto(origin+'/');
 const row=p.locator('.v2-home-todo-which-row');await row.waitFor({timeout:20000});const quote=p.locator('.hh-mentor');await quote.waitFor({timeout:20000});
 const first=await quote.textContent();
 assert.equal(await row.getAttribute('data-no-swipe'),'','chip row is outside the tab swipe');
 const m=await row.evaluate(r=>({scroll:r.scrollWidth,client:r.clientWidth}));assert.ok(m.scroll>m.client,`five challenges overflow the row: ${JSON.stringify(m)}`);
 // Choose the last chip: the row scrolls it into view and the quote stays.
 const last=row.getByRole('tab').last();await last.scrollIntoViewIfNeeded();await last.tap();await p.waitForTimeout(800);
 const sel=row.locator('[aria-selected="true"]');const box=await sel.boundingBox(),rb=await row.boundingBox();
 assert.ok(box&&rb&&box.x>=rb.x-1&&box.x+box.width<=rb.x+rb.width+1,'chosen chip in view');
 assert.equal(await quote.textContent(),first,'the quote does not change with the chosen challenge');
 await row.getByRole('tab').nth(1).tap();await p.waitForTimeout(800);assert.equal(await quote.textContent(),first,'still the same quote');
 // A slow cold switch holds the current content; new DOM must never replay whole-card/text entrances.
 const pattern='**/api/life/30days/projects/*/day?*',slow=projects[1],fast=projects[2];
 await p.evaluate(()=>{const save=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('yj-home-todo'))throw Error('fixture cache unavailable');return save.call(this,k,v);};});
 const delay=async route=>{if(new URL(route.request().url()).pathname.includes('/'+slow.id+'/'))await new Promise(r=>setTimeout(r,700));await route.continue();};await p.route(pattern,delay);
 const selectedBefore=await row.locator('[aria-selected=true]').innerText();
 await p.evaluate(()=>{window.__switchFrames=[];window.__switching=true;const sample=()=>{if(!window.__switching)return;const c=document.querySelector('.v2-home-todo-card'),rail=document.querySelector('.v2-home-todo-which-row [aria-selected=true]');window.__switchFrames.push({visible:!!c&&c.getBoundingClientRect().height>100,opacity:c?Number(getComputedStyle(c).opacity):0,rail:rail?Number(getComputedStyle(rail).opacity):0,loading:!!document.querySelector('.v2-home-todo-wait,.v2-home-todo-loading')});requestAnimationFrame(sample);};sample();});
 await row.getByRole('tab',{name:slow.title,exact:true}).click();await p.waitForTimeout(180);assert.equal(await row.locator('[aria-selected=true]').innerText(),selectedBefore);await p.waitForFunction(title=>document.querySelector('.v2-home-todo-which-row [aria-selected=true]')?.textContent===title,slow.title);await p.waitForTimeout(350);
 const frames=await p.evaluate(()=>{window.__switching=false;return window.__switchFrames;});assert.ok(frames.length>10);assert.ok(frames.every(f=>f.visible&&!f.loading&&f.opacity>=.99&&f.rail>=.99),JSON.stringify(frames.filter(f=>!f.visible||f.loading||f.opacity<.99||f.rail<.99)));assert.equal(await p.locator('.v2-home-todo-card').evaluate(e=>e.getAnimations().some(a=>a.id==='surface')),false);assert.equal(await quote.textContent(),first);
 // Older response after a newer selection never changes the final project.
 await row.getByRole('tab',{name:projects[0].title,exact:true}).click();await p.waitForFunction(title=>document.querySelector('.v2-home-todo-which-row [aria-selected=true]')?.textContent===title,projects[0].title);
 await row.getByRole('tab',{name:slow.title,exact:true}).click();await p.waitForTimeout(80);await row.getByRole('tab',{name:fast.title,exact:true}).click();await p.waitForFunction(title=>document.querySelector('.v2-home-todo-which-row [aria-selected=true]')?.textContent===title,fast.title);await p.waitForTimeout(900);assert.equal(await row.locator('[aria-selected=true]').innerText(),fast.title);await p.unroute(pattern,delay);
 // Failure keeps the current project, and a confirmed check belongs only to that current project.
 await p.route(pattern,r=>new URL(r.request().url()).pathname.includes('/'+slow.id+'/')?r.fulfill({status:503,json:{ok:false,error:{code:'unavailable'}}}):r.continue());await row.getByRole('tab',{name:slow.title,exact:true}).click();await p.getByText('프로젝트를 불러오지 못했어요. 다시 눌러 주세요.',{exact:true}).waitFor();assert.equal(await row.locator('[aria-selected=true]').innerText(),fast.title);await p.unroute(pattern);
 await p.locator('.v2-home-todo-item').filter({hasText:'항목 3'}).click();await p.waitForFunction(()=>document.querySelector('.v2-home-todo-item[aria-pressed=true]'));await p.waitForTimeout(500);const day=await api(`/api/life/30days/projects/${fast.id}/day?date=${kst()}`);assert.equal(day.items[0].done,true);assert.equal((await api(`/api/life/30days/projects/${slow.id}/day?date=${kst()}`)).items[0].done,false);
 await row.getByRole('tab',{name:projects[5].title,exact:true}).click();await p.waitForFunction(title=>document.querySelector('.v2-home-todo-which-row [aria-selected=true]')?.textContent===title,projects[5].title);await p.getByRole('button',{name:'추가하기',exact:true}).waitFor();assert.equal(await row.getByRole('tab').count(),6);
 await p.emulateMedia({reducedMotion:'reduce'});await row.getByRole('tab',{name:slow.title,exact:true}).click();await p.waitForFunction(title=>document.querySelector('.v2-home-todo-which-row [aria-selected=true]')?.textContent===title,slow.title);assert.equal(await p.locator('.v2-home-todo').getAttribute('data-project-enter'),null);assert.equal(await p.locator('.v2-home-todo-list').evaluate(e=>getComputedStyle(e).animationName),'none');
 await p.screenshot({path:`${out}/home-chips.png`});
 console.log('PASS Home: delayed/failed/latest-wins project selection, no blank/card or rail fade, storage-failure transfer, scoped checks, empty project, stable quote/scroll, reduced motion');
}finally{await b?.close();await h.close?.();}process.exit(0);
