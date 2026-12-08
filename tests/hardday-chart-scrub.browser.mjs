import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 며칠째가 고비일까 (owner 2026-12-08): opens on the 고비, a horizontal swipe/tap moves the inspected streak day, a vertical
// drag leaves it alone, arrows move it from the keyboard, and the 고비 sentence under the chart stays as it was.
const origin='http://127.0.0.1:5617',out='.sites-runtime/hardday-chart-scrub';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5617,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'고비 차트',start:shift(-26),end:shift(3),items:['기상 직후 물','손톱 물어뜯지 않기','퇴근 후 바로 눕지 않기'].map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-26)+'T00:00:00+09:00',pid).run();
 for(let k=0;k<3;k++)for(let n=1;n<=26;n++)if((n*(k+3))%7>k)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[k].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en})=>{localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');},{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+`/projects/30days?id=${pid}&tab=insights&insight=recovery`);
  const later=p.getByRole('button',{name:en?'Later':'나중에',exact:true});await p.waitForTimeout(1500);if(await later.count())await later.click();
  const chart=p.locator('.insight-chapter-detail .streak-continuation-chart');await chart.waitFor({state:'attached'});
  await chart.evaluate(el=>el.scrollIntoView({block:'center'}));await p.waitForTimeout(600);
  const risk=Number(await chart.locator('.streak-chart-observation[data-risk]').count()?await chart.evaluate(el=>el.dataset.selectedDay):NaN);
  const days=await chart.evaluate(el=>[...el.querySelectorAll('.streak-chart-observation')].map(g=>g.querySelector('circle').getAttribute('cx')));
  assert.ok(days.length>=3,'enough streak days to scrub');
  const goldDay=await chart.evaluate(el=>[...el.querySelectorAll('.streak-chart-observation')].findIndex(g=>g.hasAttribute('data-risk')));
  assert.ok(goldDay>=0,'fixture has a 고비');assert.equal(risk,Number(await chart.getAttribute('aria-valuenow')),'opens on the 고비');
  const sentence=await p.locator('.insight-chapter-detail .v2-30d-trend-note').last().innerText();
  const box=await chart.boundingBox(),y=box.y+box.height*.5;
  // Horizontal drag to the far right inspects the last streak day.
  await p.mouse.move(box.x+box.width*.3,y);await p.mouse.down();for(const f of [.45,.7,.98])await p.mouse.move(box.x+box.width*f,y+2,{steps:3});await p.mouse.up();
  const lastDay=Number(await chart.getAttribute('aria-valuemax'));assert.equal(Number(await chart.getAttribute('aria-valuenow')),lastDay,'swipe reaches the last day');
  assert.equal(await chart.locator('.streak-chart-pick-note').count(),risk===lastDay?0:1,'a non-고비 day shows its own count');
  assert.equal(await p.locator('.insight-chapter-detail .v2-30d-trend-note').last().innerText(),sentence,'the 고비 sentence is unchanged');
  await p.screenshot({path:`${out}/picked-${width}${large?'-L':''}${en?'-en':''}.png`});
  // A vertical drag is a scroll: the inspected day stays.
  await p.mouse.move(box.x+box.width*.2,y-30);await p.mouse.down();await p.mouse.move(box.x+box.width*.22,y+20,{steps:4});await p.mouse.up();
  assert.equal(Number(await chart.getAttribute('aria-valuenow')),lastDay,'vertical drag does not move the point');
  // Keyboard: Home/arrow keys.
  await chart.focus();await p.keyboard.press('Home');const firstDay=Number(await chart.getAttribute('aria-valuemin'));assert.equal(Number(await chart.getAttribute('aria-valuenow')),firstDay);
  await p.keyboard.press('ArrowRight');assert.ok(Number(await chart.getAttribute('aria-valuenow'))>firstDay);
  assert.match(await chart.getAttribute('aria-valuetext'),en?/broke \d+ of \d+/:/\d+번 중 \d+번 끊김/);
  const clipped=await chart.evaluate(el=>{const r=el.getBoundingClientRect();return [...el.querySelectorAll('text')].some(tx=>{const q=tx.getBoundingClientRect();return q.width&&(q.left<r.left-34||q.right>r.right+2);});});
  assert.equal(clipped,false,'labels stay inside the chart');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // Reopening starts on the 고비 again.
  await p.reload();await chart.waitFor({state:'attached'});await p.waitForTimeout(800);assert.equal(Number(await chart.getAttribute('aria-valuenow')),risk);
  assert.deepEqual(errors,[]);await c.close();
  console.log(width,large?'Large':'default',en?'en':'ko','scrub passed');
 }
 console.log('PASS 고비 chart scrub: opens on the 고비, horizontal swipe/tap and keys inspect other days, vertical drag scrolls');
}finally{await b?.close();await h.close();}
