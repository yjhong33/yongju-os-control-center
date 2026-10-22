import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5344,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const api=async(path,body,method='POST')=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});const value=await r.json();assert.ok(r.status<300,JSON.stringify(value));return value;};
try {
 await h.login();
 const manifest=await (await h.fetch('/manifest.webmanifest')).json();assert.equal(manifest.name,'YH manager');assert.equal(manifest.background_color,'#0E0F11'); // UX-15: same colour as the Midnight page
 const {item:project}=await api('/api/life',{type:'project',title:'특허 사업화',status:'active'});
 await api('/api/project-modules/'+project.id,{module:'patent',expectedVersion:null},'PUT');
 const {item:step}=await api(`/api/projects/${project.id}/steps`,{clientId:'ux14-reopen',title:'UX14 reopened patent action',makeNext:true});
 await api(`/api/projects/${project.id}/steps/${step.id}`,{expectedUpdatedAt:step.version,status:'done'},'PATCH');
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 for(const width of [360,390,430]){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');await context.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(width===360){
 let release;const gate=new Promise(resolve=>{release=resolve;});
 await page.route('**/api/life?view=home',async route=>{await gate;await route.continue();});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.getByRole('status',{name:'Opening YH manager'}).waitFor(); // UX-17: the Claude-style launch screen on a cold start
 assert.equal(await page.locator('.yh-launch .yh-wordmark').count(),1,'launch shows the YH manager wordmark');
 mkdirSync('.sites-runtime/ux14',{recursive:true});await page.screenshot({path:'.sites-runtime/ux14/yh-launch.png'});
 release();await page.locator('.v2-tabs').waitFor();assert.ok(await page.getByRole('link',{name:'YH manager, Home'}).first().isVisible());await page.unroute('**/api/life?view=home');assert.equal(await page.title(),'YH manager');
 }

 await page.goto(origin+`/projects?id=${project.id}&pt=todo`);await page.locator('[data-swipe]').waitFor();
 if(width===360){
 await page.locator('summary').filter({hasText:'Done ·'}).click();await page.getByRole('button',{name:'Reopen',exact:true}).click();
 await page.getByRole('button',{name:'Done: UX14 reopened patent action'}).waitFor();
 await page.goto(origin+'/');await page.getByText('UX14 reopened patent action',{exact:true}).first().waitFor();
 await page.reload();await page.getByText('UX14 reopened patent action',{exact:true}).first().waitFor();
 await page.goto(origin+`/projects?id=${project.id}&pt=todo`);await page.locator('[data-swipe]').waitFor();
 }
 const cdp=await context.newCDPSession(page);
 const touch=async(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const swipe=async(left=true)=>{const b=await page.locator('[data-swipe]').boundingBox();const y=Math.min(680,Math.max(350,b.y+80)),x=left?width-60:60,end=left?60:width-60;
 await touch('touchStart',x,y);for(let n=1;n<=6;n++){await touch('touchMove',x+(end-x)*n/6,y);assert.equal(await page.evaluate(()=>scrollX),0,'no document horizontal movement during drag');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'transformed panel stays locally clipped');}await touch('touchEnd');};
 await swipe();await page.waitForURL(/pt=grants/);
 assert.equal(await page.locator('[data-swipe]').evaluate(el=>el.hasAttribute('data-enter')),false,'no opacity entrance animation');
 const opacity=await page.locator('[data-swipe] > :not([hidden])').evaluate(el=>getComputedStyle(el).opacity);assert.equal(opacity,'1');
 await swipe(false);await page.waitForURL(/pt=todo/);
 await page.goto(origin+'/');await page.locator('.v2-tabs').waitFor();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorX),'none');
 await page.evaluate(()=>scrollTo(100,300));assert.equal(await page.evaluate(()=>scrollX),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
 assert.equal(await page.locator('.v2-carousel-track').count(),0,'UX-15: no sideways carousel on Home');
 mkdirSync('.sites-runtime/ux14',{recursive:true});await page.screenshot({path:`.sites-runtime/ux14/home-${width}.png`});
 assert.deepEqual(errors,[]);console.log(`PASS ${width}: swipe both directions, no fade entrance or drag overflow, home width/overscroll`);await context.close();
 }
 console.log('PASS UI Reopen -> home Next Actions -> reload persistence');
} finally {await browser?.close();await h.close();}
