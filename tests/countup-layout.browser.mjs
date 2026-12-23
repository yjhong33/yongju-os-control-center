import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {recordComparison} from '../lib/personal-os/record-discovery.mjs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5651',out='.sites-runtime/countup-layout';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5651,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body)=>{const r=await h.fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects',{title:'Daily project',start:shift(-21),end:shift(8),items:[{label:'기상 직후 물'},{label:'손톱 물어뜯지 않기'},{label:'운동'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id,items=made.items;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-21)+'T00:00:00+09:00',pid).run();
 const checks=[];for(let i=0;i<3;i++)for(let n=0;n<[21,20,16][i];n++)checks.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,items[i].id,shift(n-21),shift(n-21)+'T09:00:00+09:00'));
 await h.db().batch(checks);
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');

 const response=await (await h.fetch(`/api/life/30days/projects/${pid}/insights?period=all&include=record`)).json();
 for(const [width,en,large,reduce] of [[390,false,false],[320,false,true],[430,true,false],[1440,true,false],[390,false,false,"app"],[430,true,false,"system"]]){
  const c=await browser.newContext({viewport:{width,height:900},isMobile:width<800,hasTouch:true,reducedMotion:reduce==='system'?'reduce':'no-preference'});
  await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(p=>{
   localStorage.setItem('yj-prefs',JSON.stringify(p));window.__scoreFrames=[];
   const sample=()=>{const rails=[...document.querySelectorAll('.record-discovery .discovery-rail strong')];
    if(rails.length&&getComputedStyle(rails[0]).fontSize==='20px')window.__scoreFrames.push(rails.map(el=>{const r=el.getBoundingClientRect(),edge=el.parentElement.getBoundingClientRect().right,small=el.querySelector('small'),s=small.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(small);const text=range.getBoundingClientRect();return {value:el.textContent,x:r.x-edge,right:r.right-edge,width:r.width,small:s.x-edge,smallRight:s.right-edge,textRight:text.right-edge,min:el.style.minWidth};}));
    requestAnimationFrame(sample);
   };requestAnimationFrame(sample);
  },{english:en,textSize:large?'large':'default',reduceMotion:reduce==='app'});
  const p=await c.newPage();await p.goto(origin+`/projects/30days?id=${pid}`);const card=p.locator('.record-discovery');for(const visit of ['initial',...(width===390&&!reduce?['reload']:[])]){if(visit==='reload')await p.reload();await card.waitFor();await card.scrollIntoViewIfNeeded();await p.waitForTimeout(3500);
  const frames=await p.evaluate(()=>window.__scoreFrames);assert.ok(frames.length>30,'sample the actual count-up frames');
  for(const i of [0,1]){
   const rows=frames.map(f=>f[i]),range=key=>Math.max(...rows.map(r=>r[key]))-Math.min(...rows.map(r=>r[key]));
   assert.ok(range('x')<=1.5,`${width} ${reduce??'motion'} metric slot moved ${range('x')}px`);
   assert.ok(range('small')<=1.5,`${width} ${reduce??'motion'} fraction moved ${range('small')}px`);
   assert.ok(range('textRight')<=1.5,`${width} ${reduce??'motion'} fraction text moved ${range('textRight')}px`);
   assert.equal(rows.at(-1).min,'','reservation released');
   if(!reduce)assert.ok(rows.some(r=>r.value!==rows.at(-1).value),'number really counts up');
   else assert.ok(rows.every(r=>r.value===rows.at(-1).value),'reduced motion keeps final values');
  }
  assert.deepEqual(await card.locator('.discovery-rail strong small').allTextContents(),['7/7','2/7']);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  console.log('PASS count-up geometry',visit,width,en?'en':'ko',large?'Large':'normal',reduce??'motion','slot, fraction and text stay anchored through count and cleanup');
  await p.screenshot({path:out+`/score-${width}-${reduce??'motion'}-${visit}.png`});}await c.close();
 }
}finally{await browser?.close();await h.close();}
