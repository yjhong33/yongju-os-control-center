import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 자리잡는 습관 (owner 2026-12-09): the keystone network is gone; the tile's rainbow opens the chapter, large, ranked by
// completion, so the chapter answers which habits are taking root. The full per-habit list still follows.
const origin='http://127.0.0.1:5618',out='.sites-runtime/habit-rainbow-detail';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5618,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const labels=['기상 직후 물','손톱 물어뜯지 않기','퇴근 후 바로 눕지 않기','목표정하기 마인드맵','일일회고(1시간)'];
 const made=await api('/api/life/30days/projects','POST',{title:'무지개',start:shift(-20),end:shift(9),items:labels.map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-20)+'T00:00:00+09:00',pid).run();
 const keep=[20,18,15,9,5];for(let k=0;k<5;k++)for(let n=1;n<=keep[k];n++)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[k].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en})=>{localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');},{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+`/projects/30days?id=${pid}&tab=insights&insight=habits`);
  const later=p.getByRole('button',{name:en?'Later':'나중에',exact:true});await p.waitForTimeout(1500);if(await later.count())await later.click();
  const detail=p.locator('.insight-chapter-detail');const rainbow=detail.locator('.insight-habit-rainbow');await rainbow.waitFor();
  assert.equal(await detail.locator('.v2-deep-net,.v2-deep-compare').count(),0,'keystone network removed');
  assert.match(await rainbow.locator('h2').innerText(),en?/Best kept/:/잘 지킨 습관/);
  assert.equal(await rainbow.locator('.habit-ribbon').count(),3,'top three bands');
  const rows=await rainbow.locator('.habit-ribbon-labels > span').allInnerTexts();
  assert.equal(rows.length,3);assert.match(rows[0],/기상 직후 물/,'ranked by completion');
  const rates=rows.map(r=>Number(r.match(/(\d+)%/)[1]));assert.deepEqual([...rates].sort((a,b)=>b-a),rates,'highest first');
  assert.equal(await detail.locator('section[data-insight="habits"]').first().evaluate(e=>e.classList.contains('insight-habit-rainbow')),true,'rainbow opens the chapter');
  const box=await rainbow.locator('.habit-ribbons-plot').boundingBox();assert.ok(box.width>=Math.min(300,width-80),'rainbow is large in the chapter');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // No 0%/100% labels, and no two end icons overlap (owner 2026-12-09: "겹치는데 해결… 100% 표시가 없어도 될 것 같아").
  assert.equal(await rainbow.locator('.habit-ribbon-axis').count(),0,'axis labels removed');
  const overlap=await rainbow.evaluate(el=>{const r=[...el.querySelectorAll('.habit-ribbon-marker')].map(m=>m.getBoundingClientRect());return r.some((a,i)=>r.some((b,k)=>k>i&&Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)<(a.width+b.width)/2-1));});assert.equal(overlap,false,'end icons do not overlap');
  await p.waitForTimeout(500);await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}.png`});
  assert.deepEqual(errors,[]);await c.close();
 }
 // Motion on (owner 2026-12-09: "띠만 움직이고 끝 아이콘은 그대로"): each end icon flies with its band in the chapter sheet.
 {const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(()=>sessionStorage.setItem('culio-hard-later','1'));const p=await c.newPage();
  await p.goto(origin+`/projects/30days?id=${pid}&tab=insights`);await p.locator('.insight-teaser[data-topic="habits"]').first().waitFor();await p.waitForTimeout(1600);
  await p.locator('.insight-teaser[data-topic="habits"]').first().click();const rainbow=p.locator('.insight-chapter-detail .insight-habit-rainbow');await rainbow.waitFor();
  // Each icon rides its band's round nose (owner 2026-12-09 "둥근 아이콘에 맞는 상태에서 늘어나도록"): the band's painted front is
  // the icon centre plus half a band, at every moment of the flight.
  const read=()=>rainbow.evaluate(el=>{const plot=el.querySelector('.habit-ribbons-plot').getBoundingClientRect();return [...el.querySelectorAll('.habit-ribbon-marker')].map((m,i)=>{const r=m.getBoundingClientRect(),s=el.querySelectorAll('.habit-ribbon-surface')[i],b=s?.getAttribute('d')?s.getBBox():null,cx=(r.left+r.width/2-plot.left)/plot.width*320;return {x:Math.round(r.left),y:Math.round(r.top),nose:b?Math.abs(b.x+b.width-(cx+12)):null,size:r.width/plot.width*320};});});
  const early=await read();await rainbow.screenshot({path:`${out}/flight-early.png`});await p.waitForTimeout(250);await rainbow.screenshot({path:`${out}/flight-mid.png`});await p.waitForTimeout(2000);await rainbow.screenshot({path:`${out}/flight-done.png`});const late=await read();
  for(const m of [...early,...late])if(m.nose!==null)assert.ok(m.nose<1.5,`the band's round end sits under its icon (${m.nose})`);
  assert.ok(late.every(m=>m.size>=24),'icons cover the whole band width');
  for(let i=0;i<late.length;i++)assert.ok(Math.hypot(late[i].x-early[i].x,late[i].y-early[i].y)>20,`icon ${i} travels with its band`);
  const ends=await rainbow.evaluate(el=>{const plot=el.querySelector('.habit-ribbons-plot').getBoundingClientRect();return [...el.querySelectorAll('.habit-ribbon-marker')].map(m=>{const r=m.getBoundingClientRect();return [(r.left+r.width/2-plot.left)/plot.width,(r.top+r.height/2-plot.top)/plot.height];});});
  const want=await rainbow.evaluate(el=>[...el.querySelectorAll('.habit-ribbon-marker')].map(m=>[parseFloat(m.style.left)/100,parseFloat(m.style.top)/100]));
  for(let i=0;i<ends.length;i++)assert.ok(Math.abs(ends[i][0]-want[i][0])<.02&&Math.abs(ends[i][1]-want[i][1])<.02,`icon ${i} lands on its band end`);
  await c.close();}
 console.log('PASS 자리잡는 습관: keystone network removed, large ranked rainbow opens the chapter, end icons fly with their bands');
}finally{await b?.close();await h.close();}
