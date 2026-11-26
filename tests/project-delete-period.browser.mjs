// Project delete, trash and goal progress cells (2026-11-26, owner decisions in docs/contracts/project-delete-and-period.md).
// Built Worker, isolated D1 (with 0037), synthetic owner, 390px with the iPhone safe area, Light and Dark:
// - a goal project with a start and a deadline shows one cell a day; tint = time gone, solid = work done, label = ahead/behind;
// - the edit form puts 시작일 | 마감일 on one row;
// - ⋯ › 삭제 asks in red, leaves the project, and 실행 취소 brings it back;
// - a deleted project shows in 휴지통 with the days left, and 복원 brings it back.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/project-delete-period';mkdirSync(out,{recursive:true});const port=5500,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 const made=await api('/api/life','POST',{type:'project',title:'App 개발'});const pid=made?.item?.id;assert.ok(pid,'project created');
 for(const title of ['기획','디자인','개발','테스트']){const r=await api(`/api/projects/${pid}/steps`,'POST',{clientId:crypto.randomUUID(),title});assert.equal(r?.ok,true,JSON.stringify(r));}
 let d=await api(`/api/projects/${pid}`);assert.ok(d.item.periodStart,'detail returns periodStart');
 for(const s of d.steps.slice(0,2))await api(`/api/projects/${pid}/steps/${s.id}`,'PATCH',{expectedUpdatedAt:s.version,status:'done'});
 d=await api(`/api/projects/${pid}`);
 const set=await api(`/api/projects/${pid}`,'PATCH',{expectedVersion:d.item.version,periodStart:kst(-9),targetDate:kst(20)});assert.equal(set?.ok,true,JSON.stringify(set));
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 for(const theme of ['light','dark']){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await c.addInitScript(t=>{try{localStorage.setItem('yj-theme',t)}catch{}},theme);
  const p=await c.newPage();const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34,left:0,right:0}});
  await p.goto(`${origin}/projects?id=${pid}`);
  const cells=p.locator('.v2-goal-cells');await cells.waitFor();
  const m=await p.evaluate(()=>{const c=[...document.querySelectorAll('.v2-goal-cells i')];return {n:c.length,past:c.filter(x=>x.dataset.time==='past').length,today:c.findIndex(x=>x.dataset.time==='today'),done:c.filter(x=>x.dataset.done!==undefined).length,label:document.querySelector('.v2-goal-cells-label')?.textContent};});
  assert.deepEqual(m,{n:30,past:9,today:9,done:15,label:'6칸 앞서는 중'},'cells: 30 days, 9 gone, today the 10th, half the tasks done');
  await p.locator('.v2-goal').screenshot({path:`${out}/${theme}-goal-cells.png`});
  // Edit form: 시작일 | 마감일 on one row.
  await p.getByRole('button',{name:'프로젝트 메뉴'}).tap();await p.getByRole('menuitem',{name:/이름·모양 편집/}).tap();
  const startBox=await p.getByLabel('시작일').boundingBox(),endBox=await p.getByLabel('마감일').boundingBox();
  assert.ok(startBox&&endBox&&Math.abs(startBox.y-endBox.y)<=1&&startBox.x<endBox.x,'start and deadline share one row');
  assert.equal(await p.getByLabel('시작일').inputValue(),kst(-9));
  await p.screenshot({path:`${out}/${theme}-edit-dates.png`});
  await p.getByRole('button',{name:'취소',exact:true}).tap();
  // Delete → undo.
  await p.getByRole('button',{name:'프로젝트 메뉴'}).tap();await p.getByRole('menuitem',{name:'삭제'}).tap();
  const dlg=p.getByRole('dialog',{name:'이 프로젝트를 삭제할까요?'});await dlg.waitFor();assert.match(await dlg.innerText(),/휴지통에 30일/);
  await p.screenshot({path:`${out}/${theme}-delete-confirm.png`});
  await dlg.getByRole('button',{name:'삭제',exact:true}).tap();
  await p.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();
  const undo=p.getByRole('button',{name:'실행 취소'});await undo.waitFor();await p.screenshot({path:`${out}/${theme}-deleted-toast.png`});
  assert.equal((await api(`/api/projects/${pid}`)).ok,false,'deleted project is gone from detail');
  await undo.tap();await p.getByText('복원했어요').waitFor();
  assert.equal((await api(`/api/projects/${pid}`)).ok,true,'undo restored it');
  // Delete again → 휴지통 → 복원.
  await p.goto(`${origin}/projects?id=${pid}`);await p.getByRole('button',{name:'프로젝트 메뉴'}).tap();await p.getByRole('menuitem',{name:'삭제'}).tap();
  await p.getByRole('dialog').getByRole('button',{name:'삭제',exact:true}).tap();await p.getByRole('heading',{name:'프로젝트',exact:true}).waitFor();
  const trash=p.locator('details.v2-trash');await trash.waitFor();await trash.locator('summary').tap();
  await trash.getByText('30일 남음').waitFor();await trash.scrollIntoViewIfNeeded();await p.screenshot({path:`${out}/${theme}-trash.png`});
  await trash.getByRole('button',{name:/복원/}).tap();await p.getByText(/복원했어요/).waitFor();await trash.waitFor({state:'detached'});
  assert.equal((await api(`/api/projects/${pid}`)).ok,true,'restored from the trash');
  await c.close();
 }
 console.log('PASS project delete/trash/undo and goal cells (30 cells, time vs work, ahead label), start|deadline row, Light/Dark');
}finally{await b?.close();await h.close?.();}process.exit(0);
