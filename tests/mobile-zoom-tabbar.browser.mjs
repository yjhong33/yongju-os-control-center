// Mobile, both themes: the app does not zoom (viewport locked at scale 1, pinch/double-tap off via touch-action).
// Light only: the flush bottom bar keeps --v2-visible-lift at 0 and does not move while the page scrolls up and down.
// Built Worker + isolated D1 + synthetic data, installed Chrome emulation.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5413),origin=`http://127.0.0.1:${port}`;
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);await seedUx19(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const theme of ['dark','light']){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();await p.goto(origin+'/',{waitUntil:'networkidle'});await p.locator('.yh-launch').waitFor({state:'detached'}).catch(()=>{});
  const vp=await p.locator('meta[name="viewport"]').getAttribute('content');
  assert.ok(/maximum-scale=1/i.test(vp)&&/user-scalable=(no|0)/i.test(vp),`${theme}: zoom locked `+vp);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).touchAction),'pan-x pan-y',`${theme}: html touch-action`);
  const samples=[];
  for(const dy of [300,300,-200,400,-500,-300]){await p.mouse.wheel(0,dy);for(let i=0;i<6;i++){await p.waitForTimeout(40);
   samples.push(await p.evaluate(()=>{const b=document.querySelector('.v2-tabs');return [b.style.getPropertyValue('--v2-visible-lift')||'0',Math.round(b.getBoundingClientRect().bottom)].join('|');}));}}
  assert.equal(new Set(samples).size,1,`${theme}: bottom bar stays still while scrolling `+[...new Set(samples)]);
  console.log(theme,'bar sample',samples[0]);
  await c.close();
 }
 console.log('PASS mobile zoom lock (both themes) + still bottom bar while scrolling (Light and Midnight).');
}finally{await browser?.close();await h.close?.();}
