import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5561',out='.sites-runtime/landscape-design';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5561,bindings:{ONBOARDING_GATE:'off'}});let b;
try{
 await h.login();const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 const r=await h.fetch('/api/life/personal-os/bootstrap',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID()})});assert.equal(r.ok,true);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
 const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
 const made=await h.fetch('/api/life/30days/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'30일 아침 루틴',start:shift(-9),end:shift(20),items:[{label:'물 마시기'},{label:'운동'},{label:'책 읽기'}],clientMutationId:crypto.randomUUID()})});assert.equal(made.ok,true);
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 for(const width of [360,390,430,1440])for(const theme of ['dark','light']){
  const c=await b.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:true});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>localStorage.setItem('yj-theme',t),theme);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.locator('.v2-home-todo-count').waitFor();await p.waitForFunction(()=>/\d/.test(document.querySelector('.hm-value')?.textContent??''));assert.equal(await p.locator('.hm-context').count(),0);await p.evaluate(()=>document.fonts.ready);
  const checkRate=async()=>{const [done,total]=(await p.locator('.v2-home-todo-count').innerText()).match(/\d+/g).map(Number);await p.waitForFunction(expected=>Number(document.querySelector('.hm-value').firstChild.textContent)===expected,Math.round(done/total*100));};await checkRate();
  const metrics=await p.locator('.v2-mobile-top .v2-icon-link').evaluateAll(els=>els.map(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return {bg:s.backgroundColor,image:s.backgroundImage,border:s.borderTopWidth,shadow:s.boxShadow,filter:s.backdropFilter,width:r.width,height:r.height};}));
  if(width<1024)for(const x of metrics){assert.equal(x.bg,'rgba(0, 0, 0, 0)',`bare header icon: ${JSON.stringify(x)}`);assert.equal(x.image,'none');assert.equal(x.border,'0px');assert.equal(x.shadow,'none');assert.ok(!x.filter||x.filter==='none',JSON.stringify(x));assert.ok(x.width>=44&&x.height>=44);}
  assert.equal(await p.locator('.home-hero').evaluate(el=>getComputedStyle(el,'::after').content),'none');
  assert.ok(await p.locator('.home-hero-sky').evaluate(el=>/\/scenes\/[a-z-]+\.webp/.test(getComputedStyle(el).backgroundImage)));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(width===390){await p.locator('.v2-home-todo-item').first().click();await checkRate();await p.waitForTimeout(5000);await p.screenshot({path:`${out}/home-${theme}.png`,fullPage:true});await p.locator('.v2-home-todo-item').first().click();await checkRate();const liveValue=await p.locator('.hm-value').innerText();await p.getByRole('button',{name:'이전 날',exact:true}).click();await p.locator('.v2-home-todo[data-day="yesterday"]').waitFor();assert.equal(await p.locator('.hm-value').innerText(),liveValue,'browsing history does not replace today’s metric');await p.getByRole('button',{name:'다음 날 (오늘 쪽으로)',exact:true}).click();await p.locator('.v2-home-todo[data-day="today"]').waitFor();
   await p.getByRole('button',{name:'Add',exact:true}).click();await p.getByRole('menu').waitFor();await p.screenshot({path:`${out}/menu-${theme}.png`});await p.keyboard.press('Escape');
   await p.goto(origin+'/calendar');await p.locator('.v2-root[data-screen="calendar"]').waitFor();await p.screenshot({path:`${out}/calendar-${theme}.png`,fullPage:true});
  }
  assert.deepEqual(errors,[]);console.log(width,theme,'bare icons, continuous scene, live completion and layout passed');await c.close();
 }
 const c=await b.newContext({viewport:{width:390,height:900}});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(()=>{localStorage.setItem('yj-theme','dark');localStorage.setItem('yj-prefs',JSON.stringify({english:true}));});const p=await c.newPage();await p.goto(origin);await p.locator('.hm-label').filter({hasText:"Today's habits"}).waitFor();await p.getByRole('button',{name:'Edit Home',exact:true}).waitFor();await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`${out}/home-english.png`,fullPage:true});await c.close();
}finally{await b?.close();await h.close();}
