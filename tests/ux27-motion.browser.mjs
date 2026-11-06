// UX-27 motion layer: page blocks rise in, the bottom-bar marker sits on the current tab and slides to a tapped tab at
// once, the route progress bar runs during the navigation, reduced motion leaves nothing moving, and the start screen
// and phone width are unchanged. Built Worker + isolated D1 + synthetic data, installed Chrome emulation.
// YONGJU_UX27_SHOTS=<dir> also saves screenshots.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5427),origin=`http://127.0.0.1:${port}`,shots=process.env.YONGJU_UX27_SHOTS;
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);await seedUx19(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const page=async(width,theme,reducedMotion='no-preference')=>{const c=await browser.newContext({viewport:{width,height:844},isMobile:width<1024,hasTouch:width<1024,reducedMotion});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return [c,await c.newPage()];};
 const go=async(p,path)=>{await p.goto(origin+path,{waitUntil:'networkidle'});await p.locator('.yh-launch').waitFor({state:'detached'}).catch(()=>{});await p.locator('.v2-tabs[data-ink]').waitFor();};
 const inkOver=async(p,i)=>p.evaluate(i=>{const ink=document.querySelector('.v2-tab-ink').getBoundingClientRect(),tab=document.querySelectorAll('.v2-tabs .v2-tab')[i].getBoundingClientRect();
  return {dx:Math.abs(ink.left-tab.left),dw:Math.abs(ink.width-tab.width),dy:Math.abs(ink.top-tab.top)};},i);
 for(const theme of ['dark','light']){
  const [c,p]=await page(390,theme);
  await go(p,'/');
  const names=await p.$$eval('.v2-content > :not(.v2-skeleton)',els=>els.map(e=>getComputedStyle(e).animationName));
  assert.ok(names.length&&names.every(n=>n==='v2-enter'),`${theme}: page blocks rise in (${names})`);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390,`${theme}: no sideways scroll`);
  if(shots)await p.screenshot({path:`${shots}/ux27-${theme}-home.png`});
  let at=await inkOver(p,0);assert.ok(at.dx<1&&at.dw<1&&at.dy<1,`${theme}: marker on Home (${JSON.stringify(at)})`);
  assert.equal(await p.$eval('.v2-tabs .v2-tab[aria-current="page"]',e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)',`${theme}: the marker replaces the static capsule`);
  // Hold the next screen's code so the in-between state can be read.
  let release;const held=new Promise(r=>{release=r;});
  await p.route(/\/calendar(\?|$|\.rsc)/,async route=>{await held;await route.continue();});
  await p.locator('.v2-tabs a.v2-tab').nth(1).click({noWaitAfter:true});
  await p.waitForTimeout(600);
  assert.equal(await p.$eval('.v2-tabs',e=>e.dataset.pendingTab),'1',`${theme}: tapped tab marked while loading`);
  at=await inkOver(p,1);assert.ok(at.dx<1&&at.dw<1,`${theme}: marker already on Calendar (${JSON.stringify(at)})`);
  assert.equal(await p.$eval('.v2-nav-progress',e=>e.dataset.state),'loading',`${theme}: progress bar runs`);
  if(shots)await p.screenshot({path:`${shots}/ux27-${theme}-tap.png`});
  release();await p.waitForURL('**/calendar');await p.locator('.v2-tabs[data-ink]').waitFor();await p.waitForTimeout(700);
  assert.equal(await p.$eval('.v2-tabs .v2-tab[aria-current="page"]',e=>e.getAttribute('href')),'/calendar',`${theme}: arrived`);
  at=await inkOver(p,1);assert.ok(at.dx<1&&at.dw<1,`${theme}: marker stays on Calendar`);
  assert.equal(await p.$eval('.v2-tabs',e=>e.dataset.pendingTab??null),null,`${theme}: pending cleared`);
  assert.notEqual(await p.$eval('.v2-nav-progress',e=>e.dataset.state),'loading',`${theme}: progress bar finished`);
  await c.close();
 }
 const [c,p]=await page(390,'dark','reduce');
 await go(p,'/');
 const long=await p.evaluate(()=>document.getAnimations().filter(a=>a.effect?.getTiming().duration>1).map(a=>a.animationName??a.transitionProperty));
 assert.deepEqual(long,[],`reduced motion: nothing animates (${long})`);
 await c.close();
 console.log('UX-27 motion: PASS');
}finally{await browser?.close();await h.close?.();}
