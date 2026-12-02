import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const out='.sites-runtime/half-gutters-motion',origin='http://127.0.0.1:5583';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5583,bindings:{ONBOARDING_GATE:'off'}});let browser;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,`${path}: ${r.status}`);return r.json();};
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 for(let n=0;n<4;n++)await api('/api/life/30days/projects','POST',{title:`나의 실천 ${n+1}`,start:shift(-5),end:shift(24),items:[{label:'독서'},{label:'산책'}],clientMutationId:crypto.randomUUID()});
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const cookie=h.session().split(';')[0],eq=cookie.indexOf('=');
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:cookie.slice(0,eq),value:cookie.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const route of ['/','/projects','/calendar','/attention','/profile','/settings','/weekly','/search']){
  await p.goto(origin+route);await p.locator('.v2-main').waitFor();await p.waitForFunction(()=>{const el=document.querySelector('.v2-root:not(:has(.v2-loading-frame)) .v2-main');return el&&getComputedStyle(el).paddingLeft==='8px';});await p.waitForTimeout(300);
  assert.deepEqual(await p.locator('.v2-main').evaluate(el=>[getComputedStyle(el).paddingLeft,getComputedStyle(el).paddingRight]),['8px','8px'],route);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,route);
 }
 await p.goto(origin);await p.locator('.v2-pj-card').last().waitFor();await p.waitForTimeout(1200);
 await p.evaluate(()=>{const root=document.querySelector('.v2-content'),gap=document.createElement('div'),surface=document.createElement('section');gap.style.height='1100px';surface.className='v2-panel motion-fixture-surface';surface.style.minHeight='160px';surface.textContent='Observer fixture';const animate=surface.animate.bind(surface);surface.animate=(frames,options)=>{surface.dataset.played='true';const a=animate(frames,options);a.updatePlaybackRate(.1);return a;};root.append(gap,surface);});
 const last=p.locator('.motion-fixture-surface');await last.evaluate(el=>el.scrollIntoView({block:'center'}));await p.waitForFunction(()=>document.querySelector('.motion-fixture-surface')?.dataset.played==='true');
 assert.ok(await last.evaluate(el=>el.getAnimations().some(a=>a.playState==='running'&&a.effect.getTiming().duration===560)),'scroll entry really plays');
 await p.evaluate(()=>document.documentElement.dataset.motion='reduce');await p.waitForTimeout(60);
 assert.equal(await last.evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),false,'app Reduce Motion cancels a playing reveal');
 await p.evaluate(()=>{delete document.documentElement.dataset.motion;document.querySelector('.motion-fixture-surface')?.previousElementSibling?.remove();document.querySelector('.motion-fixture-surface')?.remove();});await p.locator('.v2-pj-stack').scrollIntoViewIfNeeded();await p.waitForTimeout(700);await p.screenshot({path:out+'/home-grid-390.png',fullPage:true});
 await p.setViewportSize({width:1440,height:950});assert.deepEqual(await p.locator('.v2-main').evaluate(el=>[getComputedStyle(el).paddingLeft,getComputedStyle(el).paddingRight]),['18px','18px']);
 await p.setViewportSize({width:390,height:844});const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:24,right:20,top:59,bottom:34}});
 assert.deepEqual(await p.locator('.v2-main').evaluate(el=>[getComputedStyle(el).paddingLeft,getComputedStyle(el).paddingRight]),['24px','20px'],'device cutouts retain safe area');await cdp.detach();
 await p.emulateMedia({reducedMotion:'reduce'});await p.goto(origin);const reducedCard=p.locator('.v2-pj-card').last();await reducedCard.waitFor();await reducedCard.evaluate(el=>el.scrollIntoView({block:'center'}));await p.waitForTimeout(90);
 assert.equal(await reducedCard.evaluate(el=>el.getAnimations().some(a=>a.playState==='running')),false,'system Reduce Motion prevents reveals');assert.deepEqual(errors,[]);
 console.log('PASS half gutters: eight app routes, desktop and asymmetric safe areas; actual scroll reveal and app/system motion cancellation');await c.close();
}catch(e){for(const context of browser?.contexts()??[])for(const p of context.pages())await p.screenshot({path:out+'/failure.png',fullPage:true}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
