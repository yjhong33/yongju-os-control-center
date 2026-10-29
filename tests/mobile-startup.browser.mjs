// Built Worker, isolated D1 and synthetic owner. Mobile viewport/standalone CSS emulation is NOT a real OS launch.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5398),origin=`http://127.0.0.1:${port}`,out='docs/evidence/mobile-startup';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port});let browser;const evidence=[];
try{
 const m=await(await h.fetch('/manifest.webmanifest')).json();
 assert.equal(m.id,'/');assert.equal(m.name,'Curlio');assert.equal(m.background_color,'#0E0F10');
 assert.equal((await h.fetch('/manifest.webmanifest')).headers.get('cache-control'),'public, no-cache');
 for(const icon of m.icons){assert.ok(icon.src.endsWith('?v=yh-20261029'));const r=await h.fetch(icon.src);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(new URL('../public'+icon.src.split('?')[0],import.meta.url)));}
 assert.equal((await h.fetch('/api/life?view=home')).status,401);assert.equal((await h.login()).status,303);
 const html=await(await h.fetch('/')).text();assert.ok(!html.includes('yh-launch'));assert.ok(!html.includes('curlio-settle'));assert.ok(html.includes('v2-skeleton'),'first HTML is dashboard frame');
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const spec of [{theme:'dark',width:390},{theme:'light',width:390},{theme:'dark',width:1440},{theme:'light',width:390,reduce:true,standalone:true}]){
  const name=`${spec.theme}-${spec.width}${spec.reduce?'-reduced-standalone':''}`;
  const c=await browser.newContext({viewport:{width:spec.width,height:844},isMobile:spec.width===390,hasTouch:spec.width===390,reducedMotion:spec.reduce?'reduce':'no-preference'});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({theme,standalone})=>{localStorage.setItem('yj-theme',theme);if(standalone){const mm=window.matchMedia.bind(window);window.matchMedia=q=>q==='(display-mode: standalone)'?{...mm(q),matches:true}:mm(q);}},spec);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  let codeRelease,lifeRelease,auxRelease;const codeGate=new Promise(r=>codeRelease=r),lifeGate=new Promise(r=>lifeRelease=r),auxGate=new Promise(r=>auxRelease=r);
  await p.route('**/home-screen-*.js',async r=>{await codeGate;await r.continue();});
  await p.route('**/api/life?view=home',async r=>{await lifeGate;await r.continue();});
  await p.route('**/api/library?view=attention*',async r=>{await auxGate;await r.continue();});
  await p.route('**/api/tasks?status=open',async r=>{await auxGate;await r.continue();});
  await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await p.getByRole('status',{name:'Loading',exact:true}).waitFor();
  assert.equal(await p.locator('.yh-launch').count(),0);assert.ok(await p.getByRole('navigation',{name:'Main'}).count());
  await p.waitForFunction(()=>{const e=document.querySelector('.v2-loading-frame');return e&&getComputedStyle(e).opacity==='1'&&getComputedStyle(e).animationName==='none';});
  await p.screenshot({path:`${out}/${name}-code-loading.png`});
  codeRelease();await p.waitForTimeout(250);assert.equal(await p.locator('.yh-launch').count(),0);
  await p.screenshot({path:`${out}/${name}-data-loading.png`});
  lifeRelease();await p.locator('#pj-h').waitFor();
  await p.getByText('Loading tasks…',{exact:true}).waitFor();
  assert.equal(await p.locator('.v2-skeleton').count(),0,'slow ancillary reads do not block Home');
  assert.equal(await p.getByText('No active projects',{exact:true}).count(),1);
  assert.equal(await p.locator('.yh-launch').count(),0);
  await p.screenshot({path:`${out}/${name}-regional-loading.png`});
  auxRelease();await p.getByText('Loading tasks…',{exact:true}).waitFor({state:'detached'});
  await p.screenshot({path:`${out}/${name}-ready.png`});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
  await p.goto(origin+'/calendar');await p.locator('.v2-skeleton').waitFor({state:'detached'});await p.goto(origin+'/');await p.locator('#pj-h').waitFor();assert.equal(await p.locator('.yh-launch').count(),0);
  await p.reload({waitUntil:'domcontentloaded'});await p.locator('#pj-h').waitFor();assert.equal(await p.locator('.yh-launch').count(),0);
  // Preserve auth and per-browser preference across normal reload/re-entry.
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),spec.theme);assert.deepEqual(errors,[]);
  evidence.push({...spec,codeLoading:true,coreLoading:true,regionalLoading:true,reentry:true,reload:true,overflow:false,pageErrors:errors});await c.close();
 }
 // Existing authenticated shell must still explain expiry/failure and offer recovery.
 for(const status of [401,503]){const c=await browser.newContext();await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();await p.route('**/api/life?view=home',r=>r.fulfill({status,contentType:'application/json',body:'{}'}));await p.goto(origin+'/');await p.getByRole('alert').waitFor();assert.equal(await p.locator('.yh-launch').count(),0);assert.ok(await p.getByText(status===401?'Sign in again':'Try again',{exact:true}).count());await c.close();}
 writeFileSync(`${out}/browser-results.json`,JSON.stringify({source:'synthetic built Worker',cases:evidence,errors:[401,503],realAndroid:false,realIOS:false},null,2));
 console.log('PASS: install assets/auth boundary, first HTML shell, 4 viewport/theme cases, delayed code/core/ancillary reads, re-entry/reload, expiry/failure; real OS launch unverified');
}finally{await browser?.close();await h.close();}
