// The dock stays fixed (2026-11-21, user report: scrolling floated the bottom tab bar to mid-screen on iPhone).
// iPhone UA: a visual viewport that shrinks while scrolling never moves the dock. Android UA: a huge transient shrink is
// ignored, a real small clipping is still corrected. Built Worker, isolated D1, synthetic owner.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5407,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const UA={ios:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
 android:'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'};
try{
 await h.login();browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const kind of ['ios','android']){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:UA[kind]});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const p=await c.newPage();await p.goto(origin+'/');await p.locator('nav.v2-tabs').waitFor();await p.waitForTimeout(400);
  const bottom=()=>p.evaluate(()=>Math.round(document.querySelector('nav.v2-tabs').getBoundingClientRect().bottom));
  const rest=await bottom();
  await p.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>window.__vh??innerHeight});});
  // A big transient shrink (what iOS reports mid-bounce): the dock must not move on either platform.
  for(const y of [200,600,1200]){await p.evaluate(([y])=>{window.__vh=innerHeight-420;window.scrollTo(0,y);visualViewport.dispatchEvent(new Event('scroll'));},[y]);await p.waitForTimeout(150);
   assert.equal(await bottom(),rest,`${kind}: dock stays at ${rest} while scrolling to ${y}`);}
  // A real small clipping (Android installed-browser case): corrected on Android only.
  await p.evaluate(()=>{window.__vh=innerHeight-64;visualViewport.dispatchEvent(new Event('resize'));});await p.waitForTimeout(200);
  const clipped=await bottom();
  if(kind==='ios')assert.equal(clipped,rest,'iOS: never lifted');else assert.ok(clipped<=await p.evaluate(()=>innerHeight-64),`android: lifted into view (${clipped})`);
  console.log(`PASS ${kind}: dock fixed at ${rest} through a 420px transient shrink; small clipping → ${clipped}`);await c.close();
 }
}finally{await browser?.close();await h.close();}
