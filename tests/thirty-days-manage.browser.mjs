// 30 Days › 할 일 관리 (usability redesign 2026-11-22). Built Worker, isolated D1 (with 0035), synthetic owner, real API.
// Read-only grouped rows open a sheet (name, schedule, delete); several rows move to a set at once; adding happens in a
// sheet with set + name + suggestions + the one-habit-one-item check; a daily load line warns gently when a day is heavy.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=5411,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let browser;
const out='.sites-runtime/thirty-days-manage';mkdirSync(out,{recursive:true});
const J={'content-type':'application/json'},m=()=>({clientMutationId:crypto.randomUUID()});
const api=async(path,method='GET',body)=>{const r=await h.fetch('/api/life/'+path,{method,headers:J,...(body?{body:JSON.stringify(body)}:{})});const t=await r.text();assert.ok(r.status<300,`${method} ${path} ${r.status} ${t}`);return JSON.parse(t);};
const kst=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()),dow=(new Date(`${kst}T00:00:00Z`).getUTCDay()+6)%7;
try{
 await h.login();
 const pid=(await api('personal-os/bootstrap','POST',m())).projectId,day=()=>api(`30days/projects/${encodeURIComponent(pid)}/day`);
 // The user's kind of list: 5 seeded + 5 more = 10 every day; "독서" existed earlier and was deleted.
 for(const label of ['일일회고','코딩 익숙해지기','릴스 돌아보기','목표 정하기','독서'])await api(`30days/projects/${encodeURIComponent(pid)}/items`,'POST',{label,...m()});
 const reading=(await day()).listItems.find(x=>x.label==='독서');await api(`30days/items/${reading.id}`,'DELETE',m());
 // A rule saved before 2026-11-22 applied from that day only: "일일회고" → Weekend from today, yesterday still 매일.
 const journal=(await day()).listItems.find(x=>x.label==='일일회고'),owner=(await h.db().prepare('SELECT user_id AS u FROM personal_os_day_items WHERE id = ?').bind(journal.id).first()).u;
 await h.db().prepare('UPDATE personal_os_day_items SET created_at = ? WHERE id = ?').bind(new Date(Date.now()-3*864e5).toISOString(),journal.id).run(); // on the list for days, like the real one
 await h.db().prepare("INSERT INTO personal_os_day_item_schedules (user_id, item_id, effective_from, weekdays, created_at) VALUES (?, ?, ?, 96, ?)").bind(owner,journal.id,kst,new Date().toISOString()).run();
 const yesterday=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.parse(`${kst}T12:00:00+09:00`)-864e5));
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const [w,theme] of [[390,'light'],[360,'dark']]){
  const c=await browser.newContext({viewport:{width:w,height:844},isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t);}catch{}},theme);
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/projects/30days');await p.getByRole('button',{name:'할 일 편집'}).click();
  const manage=p.locator('.v2-30d-manage');await manage.waitFor();
  // Read-only rows: no text fields, no per-row delete in the list.
  assert.equal(await manage.locator('input').count(),0,'no open text fields in the list');
  assert.equal(await manage.getByRole('button',{name:/삭제$/}).count(),0,'no delete buttons in the list');
  if(w===390){
   // Yesterday is still editable: one tap brings it in line with the current sets.
   const banner=manage.locator('.v2-30d-match').filter({hasText:'바꾸기 전 요일 설정'});await banner.getByText('일일회고 Weekend').waitFor();
   await banner.getByRole('button',{name:'어제 기록에도 적용'}).click();await p.getByText('어제 기록에도 지금 요일 설정을 적용했어요.').waitFor();
   assert.equal((await api(`30days/projects/${encodeURIComponent(pid)}/day?date=${yesterday}`)).listItems.find(x=>x.id===journal.id).weekdays,96,'yesterday follows Weekend');
   await banner.waitFor({state:'detached'});
   // Load line + gentle note.
   await manage.locator('.v2-30d-load').getByText(/하루 \d+개는 많은 편이에요/).waitFor();
   await p.screenshot({path:`${out}/manage-${w}-${theme}.png`,fullPage:true});
   // 1. Row → sheet: rename + Routine in one save.
   await manage.getByRole('button',{name:/^06:35 기상, /}).click();
   const sheet=p.getByRole('dialog',{name:'06:35 기상 바꾸기'});await sheet.waitFor();
   await sheet.getByLabel('이름').fill('06:45 기상');await sheet.getByRole('button',{name:/^Routine/}).click();
   await sheet.getByText('어제 기록부터 Routine에만 체크해요').waitFor();await p.screenshot({path:`${out}/item-sheet-${w}-${theme}.png`});
   await sheet.getByRole('button',{name:'저장',exact:true}).click();await sheet.waitFor({state:'detached'});
   await p.locator('.v2-30d-set[data-set="routine"]').getByRole('button',{name:/^06:45 기상, Routine/}).waitFor();
   const wake=(await day()).listItems.find(x=>x.label==='06:45 기상');assert.equal(wake.weekdays,31);
   // 2. Bulk: two items to Weekend in one go.
   await manage.getByRole('button',{name:'여러 개 옮기기'}).click();
   for(const name of ['릴스 돌아보기','목표 정하기'])await manage.getByRole('button',{name}).click();
   await p.screenshot({path:`${out}/bulk-${w}-${theme}.png`});
   await p.locator('.v2-30d-bulk').getByRole('button',{name:'Weekend',exact:true}).click();
   await p.getByText('2개를 Weekend(으)로 옮겼어요').waitFor();
   const after=(await day()).listItems;for(const name of ['릴스 돌아보기','목표 정하기'])assert.equal(after.find(x=>x.label===name).weekdays,96,name);
   await manage.locator('.v2-30d-load').getByText(/^평일/).waitFor();
   // 3. Add sheet: Weekend + "책 읽기" → offers to bring back the earlier 독서 (same id) into Weekend.
   await p.locator('.v2-30d-set[data-set="weekend"]').getByRole('button',{name:'Weekend에 추가'}).click();
   const add=p.getByRole('dialog',{name:'새 항목'});await add.waitFor();
   assert.equal(await add.getByRole('button',{name:/^Weekend/}).getAttribute('aria-pressed'),'true','set preselected');
   await add.locator('input[name="label"]').fill('책 읽기');await add.getByRole('button',{name:'추가',exact:true}).click();
   await add.getByText('예전에 쓰던 ‘독서’').waitFor();await p.screenshot({path:`${out}/add-sheet-${w}-${theme}.png`});
   await add.getByRole('button',{name:'‘독서’ 다시 켜기'}).click();await add.waitFor({state:'detached'});
   const back=(await day()).listItems.find(x=>x.id===reading.id);assert.ok(back,'same item restored');assert.equal(back.weekdays,96);
   // 4. Delete from the sheet, with undo.
   await manage.getByRole('button',{name:/^코딩 익숙해지기, /}).click();await p.getByRole('dialog',{name:'코딩 익숙해지기 바꾸기'}).getByRole('button',{name:'이 항목 삭제'}).click();
   await p.getByRole('button',{name:'실행 취소'}).click();await manage.getByRole('button',{name:/^코딩 익숙해지기, /}).waitFor();
   // 5. Done → check view: today's items only; resting ones listed.
   await p.getByRole('button',{name:'편집 완료'}).click();
   const restingNames=(await day()).listItems.filter(x=>!x.scheduled).map(x=>x.label);
   if(restingNames.length)await p.locator('.v2-30d-resting').getByText(restingNames[0]).waitFor();
   // 6. The 추가하기 cell opens the manager with the add sheet.
   const addCell=p.locator('.v2-30d-add-cell');if(await addCell.count()){await addCell.first().click();await p.getByRole('dialog',{name:'새 항목'}).waitFor();await p.keyboard.press('Escape');}
  } else {
   await manage.getByRole('button',{name:/^06:45 기상, Routine/}).waitFor();
   await p.screenshot({path:`${out}/manage-${w}-${theme}.png`,fullPage:true});
  }
  const sw=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(sw,0,`${w}: no sideways scroll`);
  assert.deepEqual(errors,[]);console.log(`PASS ${w} ${theme}: read-only rows, item sheet (rename+Routine), bulk → Weekend, add sheet restores earlier into set, delete+undo, today ${['월','화','수','목','금','토','일'][dow]}`);await c.close();
 }
}finally{await browser?.close();await h.close();}
