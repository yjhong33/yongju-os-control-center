import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5599',h=await oidcWorkerFixture({origin,port:5599,bindings:{ONBOARDING_GATE:'off'}});let browser;
const UA={ios:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1',android:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'};
try{
 await h.login();browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const kind of ['ios','android']){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:UA[kind]});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);const p=await c.newPage();await p.goto(origin+'/calendar?view=day');const nav=p.locator('nav.v2-tabs');await nav.waitFor();await p.locator('.v2-cal-add').waitFor();await p.waitForTimeout(400);
  const rest=await nav.evaluate(el=>el.getBoundingClientRect().bottom);
  await p.evaluate(()=>{const baseScale=visualViewport.scale;Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>window.__vh??innerHeight});Object.defineProperty(visualViewport,'scale',{configurable:true,get:()=>window.__scale??baseScale});});
  await p.locator('.v2-cal-add').click();const form=p.locator('form.v2-weekly-form'),title=form.getByRole('textbox',{name:'제목',exact:true});await title.fill(`독 복귀 ${kind}`);
  await p.evaluate(()=>{window.__vh=innerHeight-420;visualViewport.dispatchEvent(new Event('resize'));});await p.waitForFunction(()=>document.documentElement.dataset.keyboard==='open');
  const write=p.waitForResponse(r=>r.url().includes('/api/calendar/local/events')&&r.request().method()==='POST'&&r.ok());await form.getByRole('button',{name:'저장',exact:true}).click();await write;await form.waitFor({state:'hidden'});await p.waitForTimeout(180);
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.keyboard),'open','save does not reveal dock before viewport restoration');assert.equal(await nav.evaluate(el=>getComputedStyle(el).visibility),'hidden');const savedY=await p.evaluate(()=>scrollY);
  await p.evaluate(()=>{window.__vh=innerHeight-140;visualViewport.dispatchEvent(new Event('resize'));});await p.waitForTimeout(70);assert.equal(await p.evaluate(()=>document.documentElement.dataset.keyboard),'open');
  await p.evaluate(()=>{window.__vh=innerHeight;visualViewport.dispatchEvent(new Event('resize'));});await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-keyboard'));await p.waitForTimeout(300);
  const done=await nav.evaluate(el=>{const s=getComputedStyle(el);let node=el.parentElement,bad=[];while(node){const x=getComputedStyle(node);if(x.transform!=='none'||(x.translate&&x.translate!=='none')||x.filter!=='none')bad.push(node.className);node=node.parentElement;}return{bottom:el.getBoundingClientRect().bottom,position:s.position,visibility:s.visibility,lift:el.style.getPropertyValue('--v2-visible-lift'),ancestors:bad};});
  assert.ok(Math.abs(done.bottom-rest)<1,JSON.stringify({rest,...done}));assert.equal(done.position,'fixed');assert.equal(done.visibility,'visible');assert.deepEqual(done.ancestors,[]);assert.ok(Math.abs(await p.evaluate(()=>scrollY)-savedY)<1,'reanchoring preserves the selected calendar scroll');
  await p.locator('.v2-cal-add').click();await title.waitFor();await title.fill('복구 대기 상한');await p.evaluate(()=>{window.__vh=innerHeight-420;visualViewport.dispatchEvent(new Event('resize'));});await p.waitForFunction(()=>document.documentElement.dataset.keyboard==='open');await title.blur();await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-keyboard'),{},{timeout:2500});
  await p.evaluate(()=>{window.__vh=innerHeight;visualViewport.dispatchEvent(new Event('resize'));});await p.keyboard.press('Escape');await c.close();console.log('PASS',kind,'native event save, delayed keyboard restoration, fixed dock, unchanged scroll and bounded fallback');
 }
}finally{await browser?.close();await h.close();}
