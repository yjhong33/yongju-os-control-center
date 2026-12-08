import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {dropoffCurve} from '../lib/personal-os/deep-insights.mjs';
// 고비 moments (2026-12-08): the once-a-day sheet on a hard day, its 지금 체크, the capsule after the check, and no repeat.
const origin='http://127.0.0.1:5667',out='.sites-runtime/hard-day-moments';mkdirSync(out,{recursive:true});const h=await oidcWorkerFixture({origin,port:5667,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});assert.ok(r.ok,`${path} ${r.status}`);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'고비 넘기기',start:shift(-30),end:shift(20),items:[{label:'10분 스트레칭'},{label:'책 10쪽 읽기'},{label:'물 한 잔'}],clientMutationId:crypto.randomUUID()}),pid=made.challenge.id;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(made.items[0].id).first();await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-30)+'T00:00:00+09:00',owner.user_id,pid).run();
 // Every run breaks on its third day; one habit was kept the last two days, so today is its day 3.
 const q=[];for(let n=-30;n<=-1;n++)for(let i=0;i<3;i++)if((n+30+i)%3!==2)q.push(h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,made.items[i].id,shift(n),shift(n)+'T08:00:00+09:00'));await h.db().batch(q);
 const read=await api(`/api/life/30days/projects/${pid}/insights?include=record`),curve=dropoffCurve(read.record,{startDate:shift(-30),endDate:shift(20),today});
 assert.equal(curve.risk?.day,3);assert.equal(curve.today.length,1);const hard=read.record.items.find(x=>x.itemId===curve.today[0]).label;
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const [width,theme,en,reduce] of [[390,'dark',false,false],[430,'dark',false,true],[390,'dark',true,false]]){
  const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:reduce?'reduce':'no-preference'});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(([p,t])=>{localStorage.setItem('yj-prefs',JSON.stringify(p));localStorage.setItem('yj-theme',t);},[{english:en},theme]);const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+`/projects/30days?id=${pid}&tab=log`);const sheet=p.locator('dialog:has(.hard-sheet)');await sheet.waitFor({timeout:15000});await p.waitForTimeout(700);
  assert.match(await sheet.locator('.hard-sheet-lead').innerText(),new RegExp(en?`${hard}: day 3 today`:`${hard}, 오늘이 3일째예요`));
  assert.equal(await sheet.locator('.streak-continuation-chart').count(),1);
  for(const b of await sheet.locator('.hard-sheet-actions button').all()){const box=await b.boundingBox();assert.ok(box.height>=44,'44px action');}
  await p.screenshot({path:`${out}/${width}-${theme}${en?'-en':''}-sheet.png`});
  await sheet.getByRole('button',{name:en?'Check now':'지금 체크',exact:true}).click();
  const pass=p.locator('.hard-pass');await pass.waitFor();assert.match(await pass.innerText(),en?/Day 3 hard day passed/:/3일째 고비 넘겼어요/);assert.equal(await p.locator('.hard-sheet').count(),0);
  const box=await pass.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width,'capsule fits');await p.waitForTimeout(reduce?100:700);await p.screenshot({path:`${out}/${width}-${theme}${en?'-en':''}-pass.png`});
  assert.equal(await p.locator('.v2-30d-item').filter({hasText:hard}).locator('.v2-30d-check').getAttribute('aria-pressed'),'true');
  await pass.waitFor({state:'detached',timeout:6000});
  // Not again today, even after unchecking and reloading.
  await p.locator('.v2-30d-item').filter({hasText:hard}).locator('.v2-30d-check').click();await p.waitForTimeout(1500);
  await p.reload();await p.locator('.v2-30d-item').first().waitFor();await p.waitForTimeout(3500);assert.equal(await p.locator('.hard-sheet').count(),0,'once a day');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);await c.close();console.log('PASS hard-day sheet + capsule',width,theme,en?'en':'ko',reduce?'reduced':'motion');
 }
}catch(e){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw e;}finally{await browser?.close();await h.close();}
