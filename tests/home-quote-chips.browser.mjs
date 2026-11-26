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
 const names=['아침 루틴 챌린지','꾸준한 공부','인스타 키우기','물 마시기 습관','저녁 산책 챌린지'];
 for(const [k,title] of names.entries()){const r=await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title,start:kst(k===0?-12:-k),end:kst(k===0?17:89),items:[{label:'항목 '+(k+1)}]});assert.ok(r?.challenge?.id,JSON.stringify(r).slice(0,160));}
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
 await p.screenshot({path:`${out}/home-chips.png`});
 console.log('PASS Home: one quote for the day across challenges; chip row scrolls sideways and keeps the chosen chip in view');
}finally{await b?.close();await h.close?.();}process.exit(0);
