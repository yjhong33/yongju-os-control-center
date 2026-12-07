import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5659',out='.sites-runtime/manual-welcome';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5659,bindings:{OIDC_INVITE_CODE:'manual-welcome-fixture'}});let browser;
const state=p=>p.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('culio-guest',1);r.onsuccess=()=>{const d=r.result,q=d.transaction('workspace').objectStore('workspace').get('current');q.onsuccess=()=>{resolve(q.result);d.close();};q.onerror=reject;};r.onerror=reject;}));
try{
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});
 for(const [width,large,reduce] of [[390,false,false],[320,true,false],[430,false,true],[1440,false,false]]){
  const c=await browser.newContext({viewport:{width,height:844},isMobile:width<800,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});
  await c.addInitScript(({large})=>{localStorage.setItem('culio-guest-started','1');localStorage.setItem('yj-prefs',JSON.stringify({textSize:large?'large':'default'}));},{large});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/guest-entry.js',async route=>{await new Promise(r=>setTimeout(r,1200));await route.continue();});
  await p.goto(origin+'/');await p.locator('.guest').waitFor();
  const paint=await p.locator('h1,.motto,.actions').evaluateAll(es=>es.map(el=>{const s=getComputedStyle(el);return{opacity:s.opacity,animation:s.animationName,filter:s.filter,clip:s.clipPath};}));assert.equal(paint.length,3);for(const s of paint){assert.equal(s.opacity,'1');assert.equal(s.animation,'none');assert.equal(s.filter,'none');assert.equal(s.clip,'none');}
  await p.waitForTimeout(2800);assert.equal(new URL(p.url()).pathname,'/','returning marker never auto-skips welcome');await p.reload();await p.locator('.guest').waitFor();assert.equal(new URL(p.url()).pathname,'/');assert.equal(await p.evaluate(()=>localStorage.getItem('culio-guest-started')),'1');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await p.screenshot({path:`${out}/${width}${large?'-large':''}${reduce?'-reduce':''}.png`});
  if(width===390){await p.locator('.guest').click();await p.locator('.cf-root[data-onboarding-step=intro]').waitFor();await p.getByRole('button',{name:'건너뛰기',exact:true}).click();await p.locator('.cf-root[data-onboarding-step=name]').waitFor();await p.getByRole('button',{name:'건너뛰기',exact:true}).click();await p.locator('#cf-habit').fill('물 한 잔');await p.locator('.cf-add button').click();await p.getByRole('button',{name:'1개로 시작하기',exact:true}).click();await p.locator('.cf-root[data-onboarding-step=week]').waitFor();await p.getByRole('button',{name:'건너뛰기',exact:true}).click();await p.locator('.cf-root[data-onboarding-step=connect]').waitFor();await p.getByRole('button',{name:'시작하기',exact:true}).click();await p.getByRole('button',{name:'첫 하루 시작하기',exact:true}).click();await p.getByRole('button',{name:'물 한 잔 완료',exact:true}).click();await p.waitForFunction(()=>document.body.textContent.includes('첫 기록을 남겼어요.'));const before=await state(p);assert.equal(before.checks.length,1);
   await p.goto(origin+'/');await p.locator('.guest').waitFor();await p.waitForTimeout(2800);assert.equal(new URL(p.url()).pathname,'/');await p.locator('.guest').click();await p.locator('[data-guest-mode=real]').waitFor();assert.deepEqual((await state(p)).checks,before.checks,'explicit reentry preserves existing records');}
  assert.deepEqual(errors,[]);await c.close();console.log('PASS manual welcome',width,large?'Large':'normal',reduce?'reduced':'motion','immediate text/actions, delayed-script/reload stay, explicit entry and retained records');
 }
 const c=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false}),p=await c.newPage();await p.goto(origin+'/');for(const selector of ['h1','.motto','.google','.guest'])await p.locator(selector).waitFor();assert.equal(await p.locator('.guest').getAttribute('href'),'/guest');assert.equal(await p.locator('.actions').evaluate(el=>getComputedStyle(el).opacity),'1');await c.close();console.log('PASS manual welcome without JavaScript');
}finally{await browser?.close();await h.close();}
