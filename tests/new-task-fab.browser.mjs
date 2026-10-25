// Light theme "Siren" floating New task button: shown on phones in light only (Home · Calendar · Projects), hidden in
// Midnight, on wide screens, on Settings and while a dialog is open; shrinks to its icon while scrolling down; opens Tasks.
// Built Worker + isolated D1 + synthetic data, installed Chrome emulation.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {seedUx19} from './ux19-seed.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5412),origin=`http://127.0.0.1:${port}`;
const h=await oidcWorkerFixture({origin,port});let browser;
try{
 assert.equal((await h.login()).status,303);await seedUx19(h);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const page=async(width,theme)=>{const c=await browser.newContext({viewport:{width,height:844},isMobile:width<1024,hasTouch:width<1024});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);return [c,await c.newPage()];};
 const go=async(p,path)=>{await p.goto(origin+path,{waitUntil:'networkidle'});await p.locator('.yh-launch').waitFor({state:'detached'}).catch(()=>{});};
 const fab=p=>p.locator('.v2-fab');
 let [c,p]=await page(390,'light');
 for(const path of ['/','/calendar','/projects']){await go(p,path);assert.ok(await fab(p).isVisible(),`light ${path}: shown`);}
 await go(p,'/settings');assert.equal(await fab(p).count(),0,'not on Settings');
 await go(p,'/');const box=await fab(p).boundingBox();assert.ok(box.height>=44&&box.width>=44,'44px target');
 const bar=await p.locator('.v2-tabs').boundingBox();assert.ok(box.y+box.height<=bar.y,'above the bottom bar');
 const wide=box.width;await p.mouse.wheel(0,600);await p.waitForTimeout(500);
 assert.notEqual(await fab(p).getAttribute('data-compact'),null,'compact while scrolling down');assert.ok((await fab(p).boundingBox()).width<wide-30,'shrinks to its icon');
 await p.mouse.wheel(0,-300);await p.waitForTimeout(500);assert.equal(await fab(p).getAttribute('data-compact'),null,'opens again on the way up');
 await fab(p).click();await p.locator('#tasks-title').waitFor();assert.equal(await fab(p).isVisible(),false,'hidden while the dialog is open');
 await c.close();
 [c,p]=await page(390,'dark');await go(p,'/');assert.equal(await fab(p).isVisible(),false,'Midnight: hidden');await c.close();
 [c,p]=await page(1440,'light');await go(p,'/');assert.equal(await fab(p).isVisible(),false,'wide screens: hidden');await c.close();
 console.log('new-task-fab: pass');
}finally{await browser?.close();await h.close?.();}
