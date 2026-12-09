import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 습관 유형 explained (owner 2026-12-09: "밋밋… 이게 최선인지… 설명이라도 있으면"): the name's two words show the two strongest
// scores they come from; the five scores are a ranked list saying what each counted (the person's own numbers) and a tapped
// score lights on the radar; 지킨 횟수 replaces 달성률 (it repeated 꾸준함) and 최장 연속 names its habit.
const origin='http://127.0.0.1:5623',out='.sites-runtime/habit-type-chapter';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5623,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,path);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const labels=['기상 직후 물','손톱 물어뜯지 않기','운동'];
 const made=await api('/api/life/30days/projects','POST',{title:'유형',start:shift(-24),end:shift(5),items:labels.map(label=>({label})),clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE project_id=?').bind(shift(-24)+'T00:00:00+09:00',pid).run();
 const kept=[n=>true,n=>n%3!==0,n=>n%2===0];
 for(let k=0;k<3;k++)for(let n=1;n<=24;n++)if(kept[k](n))await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[k].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE||undefined});const cookie=h.session().split(';')[0],ci=cookie.indexOf('=');
 for(const [width,large,en] of [[390,false,false],[320,true,false],[430,false,true]]){
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await c.addCookies([{name:cookie.slice(0,ci),value:cookie.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(({large,en})=>{localStorage.setItem('yj-prefs',JSON.stringify({english:en,textSize:large?'large':'default'}));sessionStorage.setItem('culio-hard-later','1');},{large,en});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+`/projects/30days?id=${pid}&tab=insights&insight=type`);
  const later=p.getByRole('button',{name:en?'Later':'나중에',exact:true});await p.waitForTimeout(1500);if(await later.count())await later.click();
  const detail=p.locator('.insight-chapter-detail');const type=detail.locator('.v2-deep-type');await type.waitFor();
  const name=await type.locator('strong').innerText(),parts=await detail.locator('.v2-deep-type-parts b').allInnerTexts();
  assert.equal(parts.length,2);assert.ok(name.startsWith(parts[0])&&name.endsWith(parts[1]),`${name} is built from ${parts}`);
  const rows=detail.locator('.v2-deep-forces button');assert.equal(await rows.count(),5);
  const values=(await rows.locator('.v2-deep-force-value').allInnerTexts()).map(Number);assert.deepEqual([...values].sort((a,b)=>b-a),values,'strongest first');
  const lines=await rows.locator('small').allInnerTexts();assert.ok(lines.every(l=>en?/\d+ of \d+/.test(l):/\d+번 중 \d+번/.test(l)),lines.join(' | '));
  assert.notEqual(await rows.first().getAttribute('data-on'),null,'the strongest leads and gives the first word');
  await rows.nth(3).click();assert.equal(await rows.nth(3).getAttribute('aria-pressed'),'true');
  const focused=await detail.locator('.v2-deep-radar g[data-focus] .v2-deep-axis-name').textContent();assert.equal(focused,await rows.nth(3).locator('b').innerText(),'the tapped score lights on the radar');
  const dts=await detail.locator('.v2-deep-totals dt').allInnerTexts();assert.ok(dts.includes(en?'Times kept':'지킨 횟수')&&!dts.includes(en?'Completion':'달성률'));
  assert.equal(await detail.locator('.v2-deep-totals-who').innerText(),'기상 직후 물','최장 연속 names its habit');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.waitForTimeout(300);await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-top.png`});
  await detail.locator('.v2-deep-totals').scrollIntoViewIfNeeded();await p.waitForTimeout(200);await p.screenshot({path:`${out}/${width}${large?'-L':''}${en?'-en':''}-list.png`});
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log('PASS 습관 유형: name parts from the two strongest scores, ranked strengths with own counts, radar focus, totals fixed');
}finally{await b?.close();await h.close();}
