import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5659',out='.sites-runtime/reference-intro';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5659,bindings:{OIDC_INVITE_CODE:'manual-welcome-fixture'}});let browser;
const state=p=>p.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open('culio-guest',1);r.onsuccess=()=>{const d=r.result,q=d.transaction('workspace').objectStore('workspace').get('current');q.onsuccess=()=>{resolve(q.result);d.close();};q.onerror=reject;};r.onerror=reject;}));
const at=(p,n)=>p.waitForFunction(n=>{const t=document.querySelector('.intro-track');return Math.abs(t.scrollLeft-t.clientWidth*n)<2&&document.querySelector(`[data-page="${n}"]`).getAttribute('aria-hidden')==='false';},n);
const go=async(p,n)=>{const current=await p.locator('.intro-slide[aria-hidden=false]').getAttribute('data-page');await p.locator(`[data-page="${current}"] [data-go="${n}"]`).first().click();await at(p,n);};
const swipe=async(c,p,dx)=>{const s=await c.newCDPSession(p),x=dx<0?310:70;await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:420}]});for(let i=1;i<=8;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:420}]});await p.waitForTimeout(20);}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await s.detach();};
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 for(const [width,large,reduce,english,height=844] of [[390,false,false,false],[320,true,false,false],[430,false,true,true],[1440,false,false,true],[390,false,false,false,667]]){
  const c=await browser.newContext({viewport:{width,height},isMobile:width<800,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});
  await c.addInitScript(({large,english})=>{localStorage.setItem('culio-guest-started','1');localStorage.setItem('yj-prefs',JSON.stringify({textSize:large?'large':'default',english}));},{large,english});
  const p=await c.newPage(),errors=[],api=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(r.url());});
  await p.route('**/onboarding/intro.js',async r=>{await new Promise(resolve=>setTimeout(resolve,700));await r.continue();});
  await p.route('**/scenes/alpine-dusk.webp',async r=>{await new Promise(resolve=>setTimeout(resolve,1200));await r.continue();});
  await p.goto(origin+'/',{waitUntil:'commit'});await p.locator('h1').waitFor();assert.equal(await p.locator('h1').evaluate(e=>getComputedStyle(e).opacity),'1');await at(p,0);
  await p.waitForTimeout(1800);assert.equal(await p.locator('.intro-track').evaluate(e=>e.scrollLeft),0,'no auto advance even with delayed image/script and returning marker');
  for(let n=0;n<4;n++){
   if(n)await go(p,n);
   const active=p.locator(`[data-page="${n}"]`);const boxes=await active.locator('a').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};}));
   assert.ok(boxes.every(r=>r.h>=43.5&&r.y>=-1&&r.bottom<=height+1),JSON.stringify(boxes));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   if(n<3){assert.ok(await active.locator('.intro-copy').evaluate(e=>e.getBoundingClientRect().bottom<document.querySelector('.intro-slide[aria-hidden=false] .intro-footer').getBoundingClientRect().top));}
   await p.screenshot({path:`${out}/${width}${height<844?'-short':''}${large?'-large':''}-${n}.png`});
  }
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('culio-intro-seen')),'1');assert.deepEqual(api,[],'introduction never reads private APIs');if(width===1440){await p.locator('.intro-back').focus();await p.keyboard.press('ArrowLeft');await at(p,2);await p.setViewportSize({width:900,height});await at(p,2);await p.setViewportSize({width,height});await at(p,2);await go(p,3);}
  if(width===390&&height===844){await go(p,2);await go(p,0);await swipe(c,p,-240);await at(p,1);await swipe(c,p,240);await at(p,0);await go(p,3);
   const guest=p.locator('.guest');if(await guest.count()){
    await guest.click();await p.locator('.cf-root[data-onboarding-step=name]').waitFor();await p.locator('#cf-name').fill('민지');await p.reload();await p.locator('.cf-root[data-onboarding-step=name]').waitFor();assert.equal(await p.locator('#cf-name').inputValue(),'민지');
    await p.getByRole('button',{name:'건너뛰기',exact:true}).click();await p.locator('#cf-habit').fill('물 한 잔');await p.locator('.cf-add button').click();await p.getByRole('button',{name:'1개로 시작하기',exact:true}).click();await p.getByRole('button',{name:'건너뛰기',exact:true}).click();await p.getByRole('button',{name:'시작하기',exact:true}).click();await p.getByRole('button',{name:'첫 하루 시작하기',exact:true}).click();await p.getByRole('button',{name:'물 한 잔 완료',exact:true}).click();await p.waitForTimeout(350);const before=await state(p);assert.equal(before.checks.length,1);
    await p.goto(origin+'/');await at(p,0);await go(p,3);await p.locator('.guest').click();await p.locator('[data-guest-mode=real]').waitFor();assert.deepEqual((await state(p)).checks,before.checks);
   }
  }
  assert.deepEqual(errors,[]);await c.close();console.log('PASS reference intro',width,large?'Large':'normal',reduce?'reduced':'motion',english?'English':'Korean','manual, legible, no overflow or API reads');
 }
 const c=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false}),p=await c.newPage();await p.goto(origin+'/');for(let n=0;n<3;n++){await p.locator(`[data-page="${n}"] .intro-next`).click();await p.waitForTimeout(500);}assert.ok(await p.locator('.google').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));await c.close();console.log('PASS JS-off native intro navigation and real login destinations');
}finally{await browser?.close();await h.close();}
