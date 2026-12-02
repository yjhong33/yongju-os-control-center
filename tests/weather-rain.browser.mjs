import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5589',out='.sites-runtime/weather-rain';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5589,bindings:{ONBOARDING_GATE:'off'}});let browser;
try{
 await h.login();browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),cookie=h.session().split(';')[0],eq=cookie.indexOf('=');await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);const rain=p.locator('.hh-rain-particles'),hero=p.locator('.home-hero');await rain.waitFor({state:'attached'});await p.waitForTimeout(1200);
 await hero.evaluate(el=>el.dataset.weather='clear');assert.equal(await rain.evaluate(el=>getComputedStyle(el).display),'none');
 await hero.evaluate(el=>el.dataset.weather='rain');
 const styles=await rain.locator('i').evaluateAll(es=>es.filter(el=>getComputedStyle(el).display!=='none').map(el=>{const c=getComputedStyle(el);return{left:c.left,length:c.height,speed:c.animationDuration,delay:c.animationDelay,name:c.animationName,transform:c.transform,wind:c.getPropertyValue('--rain-wind'),angle:c.getPropertyValue('--rain-angle')};}));
 assert.equal(styles.length,40);for(const key of ['left','length','speed','delay','wind','angle'])assert.ok(new Set(styles.map(s=>s[key])).size>12,`independent ${key}`);assert.ok(styles.every(s=>s.name==='hh-rain-drop'));assert.equal(await rain.evaluate(el=>getComputedStyle(el).backgroundImage),'none','no repeating striped rain background');assert.equal(await rain.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
 await p.waitForTimeout(180);const moved=await rain.locator('i:not([data-storm-only])').evaluateAll(es=>es.map(el=>getComputedStyle(el).transform));assert.ok(moved.some((v,i)=>v!==styles[i].transform),'drops actually move on independent timelines');await p.screenshot({path:out+'/rain-390.png'});
 for(const width of [320,430,1440]){await p.setViewportSize({width,height:900});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`rain does not widen ${width}px page`);}
 await p.setViewportSize({width:390,height:844});await hero.evaluate(el=>el.dataset.weather='storm');assert.equal(await rain.locator('i').evaluateAll(es=>es.filter(el=>getComputedStyle(el).display!=='none').length),54);await p.screenshot({path:out+'/storm-390.png'});
 await p.evaluate(()=>document.documentElement.dataset.motion='reduce');assert.equal(await rain.evaluate(el=>getComputedStyle(el).display),'none');await p.evaluate(()=>delete document.documentElement.dataset.motion);await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await rain.evaluate(el=>getComputedStyle(el).display),'none');await p.emulateMedia({reducedMotion:'no-preference'});await hero.evaluate(el=>el.dataset.weather='clear');assert.equal(await rain.evaluate(el=>getComputedStyle(el).display),'none');assert.deepEqual(errors,[]);
 console.log('PASS natural rain: 40/54 independently phased drops, varied position/length/speed/wind/angle, real motion, no stripes/overflow, clear and reduced-motion states');await c.close();
}finally{await browser?.close();await h.close();}
