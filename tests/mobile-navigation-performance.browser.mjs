// UX-21: verify intent-driven route/data warming and mobile swipe preparation against the built Worker,
// synthetic owner session and isolated D1 only. No Google/Notion/Gmail credentials or writes are used.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';

const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5398),origin=`http://127.0.0.1:${port}`;
const h=await oidcWorkerFixture({origin,port});let browser;
try {
 assert.equal((await h.login()).status,303);
 browser=await chromium.launch({headless:true,...(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{})});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const context=async(width)=>{const c=await browser.newContext({viewport:{width,height:900},isMobile:width<1024,hasTouch:width<1024,deviceScaleFactor:2});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);return c;};
 const api=[];
 const c=await context(1440),p=await c.newPage();
 p.on('request',r=>{const url=new URL(r.url());if(url.origin===origin&&url.pathname.startsWith('/api/'))api.push({path:url.pathname+url.search,method:r.method()});});
 await p.goto(origin+'/',{waitUntil:'domcontentloaded'});await p.locator('.v2-sidebar').waitFor();await p.locator('.v2-content h1').waitFor();await p.waitForTimeout(200);api.length=0;
 await p.locator('.v2-sidebar a[href="/projects"]').waitFor();
 const projectPaths=['/api/life?view=life','/api/library','/api/project-modules'];

 // Hover alone never primes private API data.
 await p.locator('.v2-sidebar a[href="/projects"]').hover();await p.waitForTimeout(350);
 assert.deepEqual(api.filter(r=>projectPaths.includes(r.path)),[],'hover does not start private reads');

 const projectWaits=projectPaths.map(path=>p.waitForRequest(r=>{const u=new URL(r.url());return u.origin===origin&&u.pathname+u.search===path&&r.method()==='GET';}));
 await p.locator('.v2-sidebar a[href="/projects"]').focus();await Promise.all(projectWaits);
 assert.equal(new URL(p.url()).pathname,'/','destination remains pending while only focused');
 assert.deepEqual(api.filter(r=>r.path.startsWith('/api/calendar/')||r.path.startsWith('/api/gmail/')||r.path.startsWith('/api/notion/')),[],'focus does not start provider reads');
 await p.locator('.v2-sidebar a[href="/projects"]').click();await p.waitForURL(/\/projects$/);await p.getByRole('heading',{name:'Projects',exact:true}).waitFor();
 for(const path of projectPaths)assert.equal(api.filter(r=>r.path===path&&r.method==='GET').length,1,`${path}: warm read is reused once after navigation`);
 assert.deepEqual(api.filter(r=>['/api/projects','/api/display-settings'].includes(r.path)),[],'already-ready shared snapshots are not fetched again');
 assert.ok(api.every(r=>['GET','HEAD'].includes(r.method)), 'navigation preparation issued reads only');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true,'1440px has no horizontal overflow');

 // Settings focus starts only local account reads. Provider checks remain deferred until the user enters Settings.
 api.length=0;
 const settingPaths=['/api/projects','/api/life?view=life'];
 const settingWaits=settingPaths.map(path=>p.waitForRequest(r=>{const u=new URL(r.url());return u.origin===origin&&u.pathname+u.search===path&&r.method()==='GET';}));
 await p.locator('.v2-sidebar a[href="/settings"]').focus();await Promise.all(settingWaits);
 assert.equal(new URL(p.url()).pathname,'/projects','focus did not navigate');
 assert.deepEqual(api.filter(r=>/\/api\/(calendar|gmail|notion|weather)\//.test(r.path)),[],'provider status is not prefetched');
 await p.waitForTimeout(10100); // Unconsumed private data is discarded at the handoff limit.
 const expiredWaits=settingPaths.map(path=>p.waitForRequest(r=>{const u=new URL(r.url());return u.origin===origin&&u.pathname+u.search===path&&r.method()==='GET';}));
 await p.locator('.v2-sidebar a[href="/settings"]').click();await p.waitForURL(/\/settings$/);await p.getByRole('heading',{name:'Settings',exact:true}).waitFor();
 await Promise.all(expiredWaits);
 for(const path of settingPaths)assert.equal(api.filter(r=>r.path===path&&r.method==='GET').length,2,`${path}: expired handoff causes a fresh read`);
 await c.close();

 // On a phone, the adjacent route and Home's local reads start after horizontal intent but before finger release.
 const cm=await context(390),m=await cm.newPage(),mobileApi=[];
 m.on('request',r=>{const url=new URL(r.url());if(url.origin===origin&&url.pathname.startsWith('/api/'))mobileApi.push({path:url.pathname+url.search,method:r.method()});});
 await m.goto(origin+'/',{waitUntil:'domcontentloaded'});await m.locator('.v2-tabs').waitFor();
 await m.locator('.v2-tabs a[href="/calendar"]').click();await m.waitForURL(/\/calendar(?:\?|$)/);await m.locator('.v2-cal').waitFor();
 mobileApi.length=0;
 const homePaths=['/api/life?view=home','/api/gmail/attention?range=week&status=open&category=all&limit=5','/api/tasks?status=open'];
 const homeWaits=homePaths.map(path=>m.waitForRequest(r=>{const u=new URL(r.url());return u.origin===origin&&u.pathname+u.search===path&&r.method()==='GET';}));
 const cdp=await cm.newCDPSession(m),bar=await m.locator('.v2-tabs').boundingBox();assert.ok(bar,'390px bottom bar is visible');
 const sy=bar.y+bar.height/2,sx=bar.x+bar.width/2;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sx,y:sy,id:1}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sx+70,y:sy,id:1}]});
 await Promise.all(homeWaits);
 assert.equal(new URL(m.url()).pathname,'/calendar','screen has not moved before release');
 assert.deepEqual(mobileApi.filter(r=>r.path.startsWith('/api/calendar/')||r.path.startsWith('/api/gmail/')||r.path.startsWith('/api/notion/')),[],'Home preparation excludes provider reads');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await m.waitForURL(url=>new URL(url).pathname==='/');await m.locator('#pj-h').waitFor();
 for(const path of homePaths)assert.equal(mobileApi.filter(r=>r.path===path&&r.method==='GET').length,1,`${path}: swipe-prepared read is reused once`);
 assert.equal(await m.locator('.v2-tabs').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}),true,'390px bottom tabs stay inside the viewport');
 await cm.close();
 console.log('PASS: 1440px focus and 390px swipe warm destination before navigation; hover makes no private reads; local GETs are reused once; provider reads excluded; no writes or horizontal overflow.');
} finally {await browser?.close();await h.close();}
