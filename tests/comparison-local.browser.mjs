import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const port=5641,origin=`http://127.0.0.1:${port}`,out='.sites-runtime/comparison-local';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects',{title:'Daily project',start:shift(-21),end:shift(8),items:[{label:'기상 직후 물'},{label:'책읽기'},{label:'운동'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id,items=made.items;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-21)+'T00:00:00+09:00',pid).run();
 const checks=[];for(let i=0;i<2;i++)for(let n=0;n<21;n++)if(i===1||n>=14)checks.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n-21),shift(n-21)+'T09:00:00+09:00'));await h.db().batch(checks);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const {width,mode} of [{width:390,mode:'motion'},{width:320,mode:'app'},{width:430,mode:'english'},{width:1440,mode:'system'}]){
  const c=await browser.newContext({viewport:{width,height:900},isMobile:width<800,hasTouch:true,reducedMotion:mode==='system'||mode==='english'?'reduce':'no-preference'});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  if(mode==='app'||mode==='english')await c.addInitScript(m=>localStorage.setItem('yj-prefs',JSON.stringify({reduceMotion:true,textSize:m==='app'?'large':'normal',english:m==='english'})),mode);
  const p=await c.newPage(),errors=[],reads=[];let recording=false;p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(recording&&new URL(r.url()).pathname.startsWith('/api/'))reads.push(new URL(r.url()).pathname);});
  await p.goto(origin+`/projects/30days?id=${pid}&compare=${items[1].id}`);const lead=p.locator('.record-discovery').first(),picker=lead.locator('select'),wave=p.locator('.insight-teaser[data-topic=trend] .insight-wave-immersive');await picker.waitFor();await wave.waitFor();
  await picker.evaluate(el=>{window.scrollTo({top:scrollY+el.getBoundingClientRect().top-100,behavior:'instant'});});
  await p.waitForFunction(()=>document.querySelector('.insight-wave-immersive')?.getAttribute('data-motion-state')==='done',{},{timeout:10000});await p.waitForTimeout(150);
  // Allow the independent 2s idle prefetch to start before measuring selection-induced reads. Optional weather can keep networkidle open.
  await p.waitForTimeout(2200);await p.evaluate(()=>new Promise(resolve=>requestIdleCallback(()=>resolve(),{timeout:5500})));await p.waitForTimeout(200);
  assert.equal(await picker.inputValue(),items[1].id);assert.deepEqual(await lead.locator('.discovery-rail strong small').allTextContents(),['7/7','7/7']);
  // Finished editorial arrivals may detach; live clocks must never rewind. DOM/value/start guards also catch replacement.
  const before=await p.evaluate(()=>{
   window.__comparisonCards=[...document.querySelectorAll('.insight-teaser')];window.__comparisonAnimations=window.__comparisonCards.flatMap(el=>el.getAnimations({subtree:true})).filter(a=>a.currentTime!==null).map(a=>({a,time:Number(a.currentTime)}));window.__unrelatedStarts=[];
   document.addEventListener('culio-chart-start',e=>{if(!e.target.closest('.record-discovery'))window.__unrelatedStarts.push(e.target.className);});
   return {scroll:scrollY,values:window.__comparisonCards.map(el=>el.querySelector('.insight-teaser-number')?.textContent??null),states:window.__comparisonCards.map(el=>el.querySelector('[data-motion-state]')?.getAttribute('data-motion-state')??null)};
  });recording=true;
  for(const n of [2,1,2]){
   await picker.selectOption(items[n].id);await p.waitForTimeout(220);assert.equal(await lead.getAttribute('data-selected-habit'),items[n].id);assert.deepEqual(await lead.locator('.discovery-rail strong small').allTextContents(),n===1?['7/7','7/7']:['0/7','0/7']);
   assert.equal(new URL(p.url()).searchParams.get('compare'),items[n].id);assert.equal(new URL(await lead.locator('.discovery-open').getAttribute('href'),origin).searchParams.get('item'),items[n].id);
   const after=await p.evaluate(()=>({scroll:scrollY,same:window.__comparisonCards.every((el,i)=>el===document.querySelectorAll('.insight-teaser')[i]),values:window.__comparisonCards.map(el=>el.querySelector('.insight-teaser-number')?.textContent??null),states:window.__comparisonCards.map(el=>el.querySelector('[data-motion-state]')?.getAttribute('data-motion-state')??null),starts:window.__unrelatedStarts,rewound:window.__comparisonAnimations.some(({a,time})=>a.currentTime!==null&&Number(a.currentTime)<time-1)}));
   assert.equal(after.same,true,'neighbouring card DOM is retained');assert.deepEqual(after.values,before.values,'neighbouring values never reset');assert.deepEqual(after.states,before.states,'completed and waiting neighbour states stay unchanged');assert.deepEqual(after.starts,[],'comparison choice is not a new visit for other charts');assert.equal(after.rewound,false,'other animations never rewind');assert.ok(Math.abs(after.scroll-before.scroll)<1,'selection does not move the page');
  }
  recording=false;assert.deepEqual(reads,[],'card selection makes no new API requests');await p.screenshot({path:`${out}/${width}-${mode}.png`});
  await p.reload();await picker.waitFor();assert.equal(await picker.inputValue(),items[2].id,'reload retains compare URL choice');assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await c.close();console.log('PASS',width,mode,'only selected comparison updates; other DOM, numbers, animation, scroll and API reads remain stable; URL/reload retained');
 }
}catch(error){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}finally{await browser?.close();await h.close();}
