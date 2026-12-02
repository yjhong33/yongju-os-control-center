// VALUE-PREVIEW-02: a locked insight shows the days recorded toward it and 예시 보기, which opens the same panels filled
// with the fictional demo records (read-only, no API call). Account route with only 2 recorded days.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const out=process.env.OUT??'.sites-runtime/value-preview';mkdirSync(out,{recursive:true});
const origin='http://127.0.0.1:5541',h=await oidcWorkerFixture({origin,port:5541,bindings:{OIDC_INVITE_CODE:'value-preview-fixture-12345'}});let b;
const issues=[],checks=[];
try{
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});
 await h.login();
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),add=n=>new Date(Date.parse(today+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const created=await (await h.fetch('/api/life/30days/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID(),title:'New start',start:add(-2),end:add(27),items:[{label:'Walk',weekdays:127},{label:'Read',weekdays:127}]})})).json();
 assert.ok(created.challenge?.id);
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE project_id=? LIMIT 1').bind(created.challenge.id).first();
 await h.db().batch(created.items.flatMap(item=>[-2,-1].map(n=>h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,item.id,add(n),add(n)+'T10:00:00.000Z'))));
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(add(-2)+'T00:00:00.000Z',owner.user_id,created.challenge.id).run();
 await h.db().prepare('UPDATE personal_os_day_item_schedules SET effective_from=? WHERE user_id=? AND item_id IN(SELECT id FROM personal_os_day_items WHERE user_id=? AND project_id=?)').bind(add(-2),owner.user_id,owner.user_id,created.challenge.id).run();
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),session=h.session().split(';')[0],eq=session.indexOf('=');
 await ctx.addCookies([{name:session.slice(0,eq),value:session.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await ctx.newPage();p.on('pageerror',e=>issues.push(String(e)));
 await p.goto(origin+'/projects/30days?id='+created.challenge.id);await p.getByRole('tab',{name:'인사이트',exact:true}).click();await p.locator('#ins-trend').waitFor();await p.waitForTimeout(500);
 const trend=p.locator('section').filter({has:p.locator('#ins-trend')});
 assert.match(await trend.locator('.v2-30d-gate').innerText(),/2 \/ 4일/);
 assert.equal(await trend.getByRole('progressbar',{name:'추세'}).getAttribute('aria-valuenow'),'2');
 const buttons=await p.getByRole('button',{name:'예시 보기',exact:true}).count();assert.ok(buttons>=2,`예시 보기 buttons: ${buttons}`);
 for(const theme of ['light','dark']){await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);await trend.evaluate(e=>e.scrollIntoView({block:'start'}));await p.evaluate(()=>scrollBy(0,-90));await p.waitForTimeout(300);await p.screenshot({path:`${out}/01-locked-${theme}.png`});}
 await p.evaluate(()=>document.documentElement.dataset.theme='light');
 await trend.getByRole('tab',{name:'요일별',exact:true}).click();await p.waitForTimeout(300);
 assert.match(await trend.locator('.v2-30d-gate').innerText(),/\/ 14일/);
 const api=[];p.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))api.push(new URL(r.url()).pathname);});
 await trend.getByRole('button',{name:'예시 보기',exact:true}).click();
 const sheet=p.getByRole('dialog',{name:'예시 · 가상의 30일'});await sheet.waitFor();await sheet.locator('#ex-ins-trend').waitFor();await p.waitForTimeout(700);
 assert.equal(await sheet.getByRole('tab',{name:'요일별',exact:true}).getAttribute('aria-selected'),'true','opens on the weekday view it was asked from');
 assert.equal(await sheet.locator('.v2-30d-weekday').getAttribute('data-empty'),null,'example shows a real weekday pattern');
 assert.equal(await sheet.getByRole('button',{name:'예시 보기',exact:true}).count(),0,'no example inside the example');
 assert.equal(await p.locator('#ins-trend').count(),1,'section ids stay unique');
 await p.screenshot({path:`${out}/02-example-weekday.png`});
 await sheet.getByRole('button',{name:'닫기',exact:true}).click();await sheet.waitFor({state:'hidden'});
 const recovery=p.locator('section').filter({has:p.locator('#ins-recovery')});
 await recovery.getByRole('button',{name:'예시 보기',exact:true}).click();await sheet.locator('#ex-ins-recovery').waitFor();await p.waitForTimeout(700);
 assert.match(await sheet.locator('section').filter({has:p.locator('#ex-ins-recovery')}).innerText(),/\d+%/);
 const box=await sheet.locator('.v2-pos-sheet-box').boundingBox(),sec=await sheet.locator('section').filter({has:p.locator('#ex-ins-recovery')}).boundingBox();
 assert.ok(sec.y>=box.y-1&&sec.y<box.y+box.height/2,'reopened sheet scrolls to the section it was asked from');
 await p.evaluate(()=>document.documentElement.dataset.theme='dark');await p.waitForTimeout(200);await p.screenshot({path:`${out}/03-example-recovery-dark.png`});
 // Background refreshes (mail, profile, weather) keep running; the example itself never asks for demo records.
 assert.equal(api.filter(path=>/demo/.test(path)).length,0,'the example never requests demo data');
 assert.equal(await p.evaluate(async()=>(await indexedDB.databases()).some(d=>d.name==='culio-guest')),false,'the example creates no device records');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no sideways scroll');
 checks.push({buttons,trend:'2/4',weekdaySheet:true,recoverySheet:true,backgroundApi:api.length});
 // VALUE-PREVIEW-03: a habit with 2 counted days has no history curve yet; it shows today and the dotted line to 성공 (80).
 await p.goto(origin+`/projects/30days?id=${encodeURIComponent(created.challenge.id)}&item=${encodeURIComponent(created.items[0].id)}`);
 const curve=p.locator('.ii-curve-box');await curve.waitFor();await p.waitForTimeout(2300);
 assert.equal(await curve.locator('.ii-curve-ahead').count(),1,'projection line');
 assert.equal(await curve.locator('.ii-curve-line').count(),0,'no history line before 3 counted days');
 assert.match(await curve.getAttribute('aria-label'),/계속 지키면 \d+번 뒤 성공 단계/);
 assert.match(await curve.locator('.ii-curve-x-today').innerText(),/오늘/);
 for(const theme of ['light','dark']){await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);await p.waitForTimeout(200);await p.locator('.ii-strength').screenshot({path:`${out}/04-strength-ahead-${theme}.png`});}
 checks.push({strengthAhead:await curve.getAttribute('aria-label')});
 // With 20 counted days (some missed) the real curve and the dotted continuation share one axis.
 const longer=await (await h.fetch('/api/life/30days/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID(),title:'Twenty days',start:add(-20),end:add(9),items:[{label:'Stretch',weekdays:127}]})})).json();
 await h.db().batch(Array.from({length:20},(_,n)=>n).filter(n=>n%4!==1).map(n=>h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,longer.items[0].id,add(-20+n),add(-20+n)+'T10:00:00.000Z')));
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(add(-20)+'T00:00:00.000Z',owner.user_id,longer.challenge.id).run();
 await h.db().prepare('UPDATE personal_os_day_item_schedules SET effective_from=? WHERE user_id=? AND item_id IN(SELECT id FROM personal_os_day_items WHERE user_id=? AND project_id=?)').bind(add(-20),owner.user_id,owner.user_id,longer.challenge.id).run();
 await p.goto(origin+`/projects/30days?id=${encodeURIComponent(longer.challenge.id)}&item=${encodeURIComponent(longer.items[0].id)}`);
 const curve2=p.locator('.ii-curve-box');await curve2.waitFor();await p.waitForTimeout(2300);
 assert.equal(await curve2.locator('.ii-curve-line').count(),1);assert.equal(await curve2.locator('.ii-curve-ahead').count(),1);
 const xs=await curve2.locator('.ii-curve-x-ahead > span').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right];}));
 for(let i=1;i<xs.length;i++)assert.ok(xs[i][0]>=xs[i-1][1],'axis labels do not overlap');
 await p.locator('.ii-strength').screenshot({path:`${out}/05-strength-history-ahead.png`});
 // Facts only (user, 2026-11-29): no citation, no 근거 lines, no tap hints on the habit page.
 const cite=p.locator('.ii-cite');assert.match(await cite.innerText(),/^\d+일째 · \S[^\n]{1,20}( — [A-Za-z. ]+)?$/,'one line: day count, a situational line, its author (habitLine, 2026-11-30)');
 assert.ok((await cite.boundingBox()).height<=20,'citation stays on one line');
 for(const [name,file] of [['한눈에','09-habit-glance'],['패턴','10-habit-pattern'],['다음 행동','11-habit-next']]){
  await p.getByRole('tab',{name:new RegExp('^'+name)}).click();await p.waitForTimeout(900);
  const text=await p.locator('main').innerText();
  assert.doesNotMatch(text,/근거 ·|Lally et al|날짜를 누르면|추정치예요|비교해 드려요|이야기를 남기면/,`${name}: explanatory copy removed`);
  await p.screenshot({path:`${out}/${file}.png`,fullPage:true});
 }
 checks.push({strengthWithHistory:await curve2.getAttribute('aria-label')});
 // VALUE-PREVIEW-04: the report compares the first and latest week and the habit that grew most; the weekday pattern
 // shows its facts without hedge notes (user, 2026-11-29: facts only).
 await p.goto(origin+'/projects/30days?id='+encodeURIComponent(longer.challenge.id));await p.getByRole('tab',{name:'인사이트',exact:true}).click();
 const grow=p.locator('.record-discovery');await grow.waitFor();
 assert.match(await grow.innerText(),/기록|%|실천/);assert.ok(await grow.locator('.discovery-comparison,.discovery-completion').count()>0);
 assert.doesNotMatch(await p.locator('.v2-30d-report').innerText(),/참고/);
 await p.evaluate(()=>document.documentElement.dataset.theme='light');await p.locator('.v2-30d-report').screenshot({path:`${out}/06-report-grow.png`});
 const trend20=p.locator('section').filter({has:p.locator('#ins-trend')});await trend20.getByRole('tab',{name:/요일별/}).click();await p.waitForTimeout(300);
 assert.equal(await trend20.locator('.v2-30d-caveat').count(),0,'no hedge note under the weekday pattern');
 assert.equal(await trend20.locator('.v2-30d-new').count(),0,'20 recorded days is not a new unlock');
 await trend20.screenshot({path:`${out}/07-weekday-caveat.png`});
 // A record that just reached 5 scored days marks 달성률 추이 as 새로 열림 today, and not on a later day.
 const five=await (await h.fetch('/api/life/30days/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID(),title:'Five days',start:add(-5),end:add(24),items:[{label:'Water',weekdays:127}]})})).json();
 await h.db().batch([-5,-4,-3,-2,-1].map(n=>h.db().prepare('INSERT INTO personal_os_day_checks(user_id,item_id,date,checked_at) VALUES(?,?,?,?)').bind(owner.user_id,five.items[0].id,add(n),add(n)+'T10:00:00.000Z')));
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(add(-5)+'T00:00:00.000Z',owner.user_id,five.challenge.id).run();
 await h.db().prepare('UPDATE personal_os_day_item_schedules SET effective_from=? WHERE user_id=? AND item_id IN(SELECT id FROM personal_os_day_items WHERE user_id=? AND project_id=?)').bind(add(-5),owner.user_id,owner.user_id,five.challenge.id).run();
 const openFive=async()=>{await p.goto(origin+'/projects/30days?id='+encodeURIComponent(five.challenge.id));await p.getByRole('tab',{name:'인사이트',exact:true}).click();await p.locator('#ins-trend').waitFor();await p.waitForTimeout(400);return p.locator('section').filter({has:p.locator('#ins-trend')});};
 let t5=await openFive();assert.equal(await t5.locator('.v2-30d-new').innerText(),'새로 열림');
 await t5.screenshot({path:`${out}/08-new-unlock.png`});
 t5=await openFive();assert.equal(await t5.locator('.v2-30d-new').count(),1,'still marked later the same day');
 await p.evaluate(()=>{for(const k of Object.keys(localStorage))if(k.startsWith('v2-30d-opened:'))localStorage.setItem(k,'2000-01-01');});
 t5=await openFive();assert.equal(await t5.locator('.v2-30d-new').count(),0,'gone on a later day');
 checks.push({reportGrow:true,weekdayCaveat:true,newUnlock:true});
 assert.deepEqual(issues,[]);
 console.log('PASS value preview',JSON.stringify(checks));
}catch(e){issues.push(String(e));throw e;}finally{writeFileSync(out+'/results.json',JSON.stringify({checks,issues},null,2));await b?.close();await h.close();}
