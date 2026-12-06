import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const port=5645,origin=`http://127.0.0.1:${port}`,out='.sites-runtime/notes-today-editor';mkdirSync(out,{recursive:true});
const h=await oidcWorkerFixture({origin,port,bindings:{ONBOARDING_GATE:'off'}});let browser;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const api=async(path,body,method='POST')=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});assert.ok(r.ok,`${path} ${r.status}`);return r.json();};
try{
 await h.login();await api('/api/life/personal-os/bootstrap',{clientMutationId:crypto.randomUUID()});
 browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium'});const ck=h.session().split(';')[0],ci=ck.indexOf('=');
 for(const {width,english,large,past} of [{width:390,english:false,large:false,past:true},{width:320,english:false,large:true,past:false},{width:430,english:true,large:false,past:false},{width:1440,english:true,large:false,past:true}].filter(c=>!process.env.NOTES_EDITOR_CASE||String(c.width)===process.env.NOTES_EDITOR_CASE)){
  const {challenge}=await api('/api/life/30days/projects',{title:'Daily project',start:shift(-20),end:shift(9),items:[{label:'하루 기록'}],clientMutationId:crypto.randomUUID()}),pid=challenge.id;
  const owner=await h.db().prepare('SELECT user_id FROM personal_os_day_items WHERE project_id=? LIMIT 1').bind(pid).first();await h.db().prepare('INSERT INTO personal_os_day_reflections(user_id,project_id,date,body,updated_at) VALUES(?,?,?,?,?)').bind(owner.user_id,pid,shift(-2),'지난 날의 생각을 그대로 남겨요.',new Date().toISOString()).run();
  const c=await browser.newContext({viewport:{width,height:844},isMobile:width<800,hasTouch:true,reducedMotion:large?'reduce':'no-preference'});await c.addCookies([{name:ck.slice(0,ci),value:ck.slice(ci+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);await c.addInitScript(({english,large})=>{if(!localStorage.getItem('yj-prefs'))localStorage.setItem('yj-prefs',JSON.stringify({english,textSize:large?'large':'default',reduceMotion:large}));},{english,large});
  const p=await c.newPage(),errors=[],puts=[],reads=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{const u=new URL(r.url());if(r.method()==='PUT'&&u.pathname.includes('/reflections/'))puts.push({date:u.pathname.split('/').at(-1),...r.postDataJSON()});if(u.pathname.endsWith('/insights'))reads.push(u.pathname);});
  if(width<800){const safe=await c.newCDPSession(p);await safe.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});}
  const selected=past?shift(-2):today,url=origin+`/projects/30days?id=${pid}&date=${selected}&tab=insights&insight=notes`;
  await p.goto(url);const dialog=p.locator('.v2-pos-sheet[open]'),write=dialog.locator('.insight-notes-write'),editor=dialog.locator('.insight-notes-editor'),input=editor.locator('textarea');await write.waitFor();await p.waitForFunction(()=>!document.querySelector('.insight-notes-write')?.disabled);
  // Let the independent 2s challenge/dock warm-up finish before measuring save-induced reads.
  await p.waitForTimeout(2400);await p.evaluate(()=>new Promise(resolve=>requestIdleCallback(resolve,{timeout:5500})));await p.waitForTimeout(1500);
  const neighbour=await p.locator('.insight-teaser[data-topic=trend]').elementHandle();const beforeReads=reads.length,initial=p.url();assert.equal(puts.length,0);
  await write.click();await input.waitFor();assert.equal(await input.inputValue(),'');assert.equal(await input.getAttribute('maxlength'),'5000');assert.equal(await input.evaluate(el=>el===document.activeElement),true);
  await input.fill('취소할 초안');await editor.getByRole('button',{name:english?'Cancel':'취소',exact:true}).click();assert.equal(await editor.count(),0);assert.equal(puts.length,0,'open/cancel never writes');
  await write.click();await input.fill('오늘의 작은 순간을 기록했어요.');
  if(width===390){await p.route('**/reflections/'+today,r=>r.request().method()==='PUT'?r.fulfill({status:503,json:{ok:false,code:'storage_unavailable'}}):r.continue());await editor.getByRole('button',{name:'저장',exact:true}).click();await editor.getByRole('alert').waitFor();assert.equal(await input.inputValue(),'오늘의 작은 순간을 기록했어요.');await p.unroute('**/reflections/'+today);await editor.getByRole('button',{name:'다시 시도',exact:true}).click();}else await editor.getByRole('button',{name:english?'Save':'저장',exact:true}).click();
  await editor.waitFor({state:'detached'});await dialog.locator('.v2-30d-note').first().filter({hasText:'오늘의 작은 순간을 기록했어요.'}).waitFor();
  if(width===390)assert.equal(puts[0].clientMutationId,puts[1].clientMutationId,'unchanged failed payload reuses idempotency key');
  assert.ok(puts.every(x=>x.date===today));assert.equal(p.url(),initial,'saving stays in notes with selected date unchanged');assert.equal(reads.length,beforeReads,'writing does not refresh the insight charts');assert.ok(await neighbour.evaluate(el=>el===document.querySelector('.insight-teaser[data-topic=trend]')));
  const stored=await api(`/api/life/30days/projects/${pid}/reflections`,undefined,'GET');assert.equal(stored.reflections.find(r=>r.date===today).body,'오늘의 작은 순간을 기록했어요.');assert.equal(stored.reflections.find(r=>r.date===shift(-2)).body,'지난 날의 생각을 그대로 남겨요.');
  await write.click();assert.equal(await input.inputValue(),'오늘의 작은 순간을 기록했어요.');await input.fill('오늘의 회고를 조금 더 다듬었어요.');await editor.getByRole('button',{name:english?'Save':'저장',exact:true}).click();await editor.waitFor({state:'detached'});await p.waitForTimeout(1100);assert.equal(puts.at(-1).body,'오늘의 회고를 조금 더 다듬었어요.','hidden log cannot overwrite a new reflection');
  await p.reload();await dialog.locator('.v2-30d-note').first().filter({hasText:'오늘의 회고를 조금 더 다듬었어요.'}).waitFor();await dialog.getByRole('button',{name:english?'Last 7 days':'최근 7일',exact:true}).click();await write.click();await input.waitFor();assert.equal(await input.inputValue(),'오늘의 회고를 조금 더 다듬었어요.');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);const bounds=await editor.evaluate(el=>{const r=el.getBoundingClientRect(),a=el.querySelector('textarea').getBoundingClientRect();return {left:r.left,right:r.right,input:a.width};});assert.ok(bounds.left>=0&&bounds.right<=width+1&&bounds.input>100,JSON.stringify(bounds));
  const targets=await dialog.locator('.insight-notes-write,.insight-notes-editor button').evaluateAll(es=>es.map(el=>{const r=el.getBoundingClientRect();return{width:r.width,height:r.height,left:r.left,right:r.right};}));for(const r of targets)assert.ok(r.width>=43&&r.height>=43&&r.left>=0&&r.right<=width+1,JSON.stringify(r));
  await p.screenshot({path:`${out}/editor-${width}${english?'-en':''}${large?'-large':''}.png`});await editor.getByRole('button',{name:english?'Cancel':'취소',exact:true}).click();await dialog.locator('.reflection-month-date-link').click();await p.locator('#thirty-day-reflection').waitFor();assert.equal(await p.locator('#thirty-day-reflection').inputValue(),'오늘의 회고를 조금 더 다듬었어요.');assert.equal(new URL(p.url()).searchParams.get('date')??today,today);
  if(width===390){
   await p.goto(origin+`/projects/30days?id=${pid}&tab=insights&insight=notes`);await write.waitFor();await write.click();await input.fill('응답을 기다리며 남긴 오늘의 회고');await dialog.locator('.reflection-month-selection').getByRole('button',{name:'전체 회고',exact:true}).click();
   let release,received;const hold=new Promise(r=>release=r),seen=new Promise(r=>received=r);
   await p.route('**/reflections/'+today,async route=>{const response=await route.fetch();received();await hold;await route.fulfill({response});});
   await editor.getByRole('button',{name:'저장',exact:true}).click();await seen;
   await dialog.locator('.v2-30d-note-date').last().click();await p.waitForFunction(expected=>document.querySelector('#thirty-day-reflection')?.value===expected,'지난 날의 생각을 그대로 남겨요.');assert.equal(await p.locator('#thirty-day-reflection').inputValue(),'지난 날의 생각을 그대로 남겨요.');
   release();await p.waitForTimeout(1200);assert.equal(await p.locator('#thirty-day-reflection').inputValue(),'지난 날의 생각을 그대로 남겨요.','late today acknowledgement never changes another selected day');
   const confirmed=await api(`/api/life/30days/projects/${pid}/reflections`,undefined,'GET');assert.equal(confirmed.reflections.find(r=>r.date===shift(-2)).body,'지난 날의 생각을 그대로 남겨요.');await p.unroute('**/reflections/'+today);
   await p.goto(origin+`/projects/30days?id=${pid}&tab=insights&insight=notes`);await write.waitFor();await write.click();await input.fill('늦게 도착할 이전 저장');
   let releaseToday,receivedToday;const holdToday=new Promise(r=>releaseToday=r),seenToday=new Promise(r=>receivedToday=r);
   await p.route('**/reflections/'+today,async route=>{const response=await route.fetch();receivedToday();await holdToday;await route.fulfill({response});});
   await editor.getByRole('button',{name:'저장',exact:true}).click();await seenToday;await dialog.getByRole('button',{name:'상세 닫기',exact:true}).click();await p.locator('#thirty-tab-log').click();
   const newer='기록 탭에서 새로 작성한 내용';const newerSaved=p.waitForResponse(r=>r.request().method()==='PUT'&&r.url().endsWith('/reflections/'+today)&&r.request().postDataJSON()?.body===newer&&r.ok());await p.locator('#thirty-day-reflection').fill(newer);releaseToday();await newerSaved;
   assert.equal(await p.locator('#thirty-day-reflection').inputValue(),newer,'late sheet acknowledgement preserves a newer log draft');assert.equal((await api(`/api/life/30days/projects/${pid}/reflections`,undefined,'GET')).reflections.find(r=>r.date===today).body,newer);await p.unroute('**/reflections/'+today);

  }
  assert.deepEqual(errors,[]);await c.close();console.log('PASS',width,english?'en':'ko',large?'Large':'normal','inline create/edit/cancel/retry, today targeting, saved log consistency, stable charts, reload and period');
 }
}catch(error){for(const c of browser?.contexts()??[])for(const p of c.pages())await p.screenshot({path:out+'/failure.png'}).catch(()=>{});throw error;}finally{await browser?.close();await h.close();}
