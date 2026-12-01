import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const origin='http://127.0.0.1:5547',out='.sites-runtime/insights-refinements';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port:5547,bindings:{ONBOARDING_GATE:'off'}});let b;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,`${path}: ${r.status} ${JSON.stringify(data).slice(0,180)}`);return data;};
try{
 await h.login();await api('/api/life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});
 const made=await api('/api/life/30days/projects','POST',{title:'실제 기록 검증',start:shift(-19),end:shift(10),items:[{label:'독서'},{label:'운동'},{label:'일기'}],clientMutationId:crypto.randomUUID()});
 const pid=made.challenge.id,items=made.items,href=`/projects/30days?id=${encodeURIComponent(pid)}`;
 const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE id=?').bind(items[0].id).first();
 await h.db().prepare('UPDATE personal_os_day_items SET created_at=? WHERE user_id=? AND project_id=?').bind(shift(-19)+'T00:00:00+09:00',owner.user_id,pid).run();
 for(let n=1;n<=19;n++)for(let i=0;i<items.length;i++)if(i===0||(n+i)%3===0)await h.db().prepare('INSERT INTO personal_os_day_checks (user_id,item_id,date,checked_at) VALUES (?,?,?,?)').bind(owner.user_id,items[i].id,shift(-n),shift(-n)+'T09:00:00+09:00').run();
 assert.ok((await api(`/api/life/30days/projects/${pid}/insights?period=all`)).summary.eligible>0,'historical synthetic records are eligible');
 const goal=await api('/api/life','POST',{type:'project',title:'특허 사업화 검증'});
 const goalId=goal.item.id,execution=await api(`/api/projects/${goalId}`);
 await api(`/api/projects/${goalId}`,'PATCH',{expectedVersion:execution.item.version,periodStart:today,targetDate:shift(89)});
 for(let i=0;i<6;i++)await api(`/api/projects/${goalId}/steps`,'POST',{clientId:crypto.randomUUID(),title:`계획서 검토 ${i+1}`,makeNext:i===0});
 await h.db().prepare("UPDATE project_steps SET status='done' WHERE project_id=? AND id IN (SELECT id FROM project_steps WHERE project_id=? ORDER BY position LIMIT 4)").bind(goalId,goalId).run();
 b=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE??'/usr/bin/chromium'});
 const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const width of [390,430,1440])for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width,height:900},isMobile:true,hasTouch:true});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(t=>localStorage.setItem('yj-theme',t),theme);
  const p=await c.newPage();let observations=0;p.on('request',r=>{if(r.url().includes('/observations'))observations++;});
  await p.goto(origin+href+'&tab=insights');await p.getByRole('button',{name:'가장 많이 놓친 항목은?',exact:true}).waitFor();
  await p.getByRole('button',{name:'가장 많이 놓친 항목은?',exact:true}).click();await p.locator('.v2-30d-focus-result li').first().waitFor();assert.ok(await p.locator('.v2-30d-focus-result li').count()>0);
  await p.getByRole('button',{name:'가장 낮았던 날은?',exact:true}).click();assert.equal(await p.locator('.v2-30d-focus-result li').count(),0);await p.getByRole('button',{name:'이날 기록 보기'}).waitFor();
  await p.getByRole('tab',{name:/요일별/}).click();const bars=p.locator('.v2-30d-weekday');await bars.waitFor();assert.equal(await bars.locator('.v2-30d-weekday-value').count(),7);assert.ok((await bars.boundingBox()).height>=150);assert.equal(await p.getByText('체크 시각',{exact:true}).count(),0);assert.equal(observations,0);
  await bars.scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/weekday-${width}-${theme}.png`,fullPage:true});
  await p.goto(origin);await p.locator(`.v2-pj-card[data-project-row="${goalId}"] .v2-period-badge`).waitFor();const card=p.locator(`.v2-pj-card[data-project-row="${goalId}"]`);assert.equal(await card.locator('.v2-period-badge').innerText(),'3M');
  const status=await card.locator('.v2-goal-cells-row').boundingBox(),tasks=await card.locator('.v2-pj-tasks,.v2-pj-step').first().boundingBox();assert.ok(status.y+status.height<=tasks.y+1,'progress before tasks');assert.ok(status.width>(await card.boundingBox()).width*.8,'progress uses the card width');assert.equal(await card.locator('.v2-goal-cells i').count(),30);assert.equal(await card.locator('.v2-goal-cells i[data-progress-current]').count(),1);assert.equal(await card.locator('.v2-goal-cells i').evaluateAll(cells=>cells.findIndex(el=>el.hasAttribute('data-progress-current'))),19,'4/6 tasks marks the last completed cell, independently of the calendar date');
  const hb=p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-period-badge`);await hb.waitFor();assert.equal(await hb.innerText(),'30D');const habitGrid=p.locator(`.v2-pj-card[data-project-row="${pid}"] .v2-30d-home-progress`);assert.equal(await habitGrid.locator('i').count(),30);const sizes=await Promise.all([habitGrid.locator('i').first(),card.locator('.v2-goal-cells i').first()].map(el=>el.boundingBox()));assert.ok(Math.abs(sizes[0].height-sizes[1].height)<1);assert.ok(Math.abs(sizes[0].width-sizes[1].width)<3,'habit and goal cells have matching card proportions');await p.screenshot({path:`${out}/home-${width}-${theme}.png`,fullPage:true});
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);console.log(width,theme,'charts, focused insights, card order and badges passed');
  if(width===390&&theme==='dark'){
   await p.goto(origin+'/projects');const goalCard=p.locator('.v2-project-card').filter({hasText:'특허 사업화 검증'}),habitCard=p.locator('.v2-project-card').filter({hasText:'실제 기록 검증'});await goalCard.locator('.v2-goal-cells i').first().waitFor();const grids=[goalCard.locator('.v2-goal-cells'),habitCard.locator('.v2-30d-home-progress')];for(const grid of grids)assert.equal(await grid.locator('i').count(),30);const projectSizes=await Promise.all(grids.map(grid=>grid.locator('i').first().boundingBox()));assert.ok(Math.abs(projectSizes[0].height-projectSizes[1].height)<1);assert.ok(Math.abs(projectSizes[0].width-projectSizes[1].width)<3);await p.screenshot({path:`${out}/projects-grid-390.png`,fullPage:true});
   await p.goto(origin+'/projects?id='+goalId);await p.locator('.v2-goal-progress-key').waitFor();const lead=p.locator('.v2-mobile-top .v2-top-back');assert.equal(await lead.locator('span').evaluate(el=>el.scrollWidth>el.clientWidth),false,'back label stays readable without a circular container');const cover=await p.locator('.v2-pj-cover').boundingBox(),nav=await p.locator('.v2-mobile-top').boundingBox();assert.ok(cover.y<=nav.y+1,'project scene continues behind its bare header');const coverAction=await p.locator('.v2-pj-cover .v2-icon-btn').first().boundingBox();assert.ok(coverAction.y>=nav.y+nav.height+6,'project menu cannot collide with the global Add action');assert.equal(await p.locator('.v2-goal-progress-key').innerText(),'현재 진척');const todayCell=p.locator('.v2-goal-cells i[data-progress-current]').first();assert.equal(await todayCell.getAttribute('title'),'현재 진척');assert.equal(await todayCell.evaluate(el=>getComputedStyle(el).animationDuration),'2.4s');assert.equal(await todayCell.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');await p.screenshot({path:`${out}/goal-today-marker.png`,fullPage:true});
   await p.goto(origin+href);await p.getByRole('button',{name:'독서 메뉴',exact:true}).first().click();await p.getByRole('menuitem',{name:'현황 보기',exact:true}).click();await p.waitForURL(url=>url.searchParams.get('item')===items[0].id);
   await p.getByRole('button',{name:'독서 메뉴',exact:true}).click();await p.getByRole('menuitem',{name:'삭제',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'삭제',exact:true}).click();await p.waitForURL(origin+href);console.log('delete returns to the previous challenge');
   // A fresh browser visit has no remembered caller and must still return safely.
   const direct=await c.newPage();await direct.goto(origin+href+'&item='+items[1].id);await direct.getByRole('button',{name:'운동 메뉴',exact:true}).click();await direct.getByRole('menuitem',{name:'삭제',exact:true}).click();await direct.getByRole('dialog').getByRole('button',{name:'삭제',exact:true}).click();await direct.waitForURL(origin+href);await direct.close();console.log('direct item deletion falls back to its challenge');
  }
  await c.close();
 }
}finally{await b?.close();await h.close();}
