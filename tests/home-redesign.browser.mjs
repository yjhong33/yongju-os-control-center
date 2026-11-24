// Isolated synthetic D1 and OIDC; never reads or changes production records.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { oidcWorkerFixture } from './oidc-worker-fixture.mjs';
import { seedUx15 } from './ux15-seed.mjs';
const port=5367,origin=`http://127.0.0.1:${port}`;
const h=await oidcWorkerFixture({origin,port});
let browser;
try {
 await h.login();await seedUx15(h);
 const post=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...body,clientMutationId:crypto.randomUUID()})});assert.ok(r.ok,await r.clone().text());return r.json();};
 const {projectId}=await post('/api/life/personal-os/bootstrap',{});
 await post(`/api/life/30days/projects/${projectId}/items`,{label:'[합성] 오늘의 긴 습관 이름 확인하기'});
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const cookie=h.session().split(';')[0],split=cookie.indexOf('=');
 mkdirSync('docs/evidence/home-redesign-v2',{recursive:true});
 for(const width of [390,360,1440]) for(const theme of ['light','dark']) {
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<1024,hasTouch:width<1024});
  await context.addCookies([{name:cookie.slice(0,split),value:cookie.slice(split+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await context.addInitScript(theme=>localStorage.setItem('yj-theme',theme),theme);
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.locator('.home-hero').waitFor();await page.locator('.yh-launch').waitFor({state:'detached'});
  await page.locator('#pj-h').waitFor();await page.locator('.v2-home-todo-list').waitFor();
  // Hero: date, a greeting by name, weather, this week's theme, all above the first card.
  await page.locator('#home-hero-greeting').filter({hasText:/님|Yongju/}).waitFor();
  assert.ok(['morning','day','evening','night'].includes(await page.locator('.home-hero').getAttribute('data-period')));
  await page.locator('.home-hero-weather .hh-chip').first().waitFor();
  await page.locator('.home-hero-week').waitFor();
  assert.ok(await page.locator('.home-hero .sc-scenery').isVisible(),'landscape on the horizon');
  const heroBottom=await page.locator('.home-hero').evaluate(el=>el.getBoundingClientRect().bottom),firstCard=await page.locator('.v2-home-todo-list').evaluate(el=>el.getBoundingClientRect().top);
  assert.ok(heroBottom<=firstCard,'hero sits above the cards');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
  await page.screenshot({path:`docs/evidence/home-redesign-v2/${theme}-${width}.png`,fullPage:true});
  await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
  assert.ok(await page.locator('.v2-tabs').isVisible() || width>=1024);
  assert.deepEqual(errors,[]);
  await context.close();
 }
 console.log('Home mobile/desktop light/dark layout, hero (greeting, weather, week), overflow, navigation: passed (synthetic data).');
} finally {await browser?.close();await h.close();}
