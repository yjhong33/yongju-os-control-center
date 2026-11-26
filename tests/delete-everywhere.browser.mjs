// Delete from everywhere a project is managed (2026-11-26, user: "삭제 기능 꼭 추가"): Home's project card ⋯ › 삭제 and a
// 30 Days challenge's 챌린지 설정 › 챌린지 삭제, each with the red confirmation, undo / trash, and the records kept.
// Built Worker, isolated D1 (0037/0038), synthetic owner, 390px touch.
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const out=process.env.OUT??'.sites-runtime/delete-everywhere';mkdirSync(out,{recursive:true});const port=5510,origin=`http://127.0.0.1:${port}`,h=await oidcWorkerFixture({origin,port});let b;
const api=async(path,method='GET',body)=>{const r=await h.fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body)});return r.json().catch(()=>null);};
const kst=(d=0)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(Date.now()+d*86400000));
try{await h.login();
 const pid=(await api('/api/life','POST',{type:'project',title:'홈 삭제 테스트'})).item.id;
 await api(`/api/projects/${pid}/steps`,'POST',{clientId:crypto.randomUUID(),title:'첫 할 일'});
 const cid=(await api('/api/life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'지울 챌린지',start:kst(-2),end:kst(27),items:[{label:'a'}]})).challenge.id;
 b=await chromium.launch(process.env.YONGJU_CHROMIUM_EXECUTABLE?{executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE}:{});const ck=h.session().split(';')[0],i=ck.indexOf('=');
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await c.addCookies([{name:ck.slice(0,i),value:ck.slice(i+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 const p=await c.newPage();
 // Home card ⋯ › 삭제 → undo.
 await p.goto(origin+'/');const card=p.locator('article.v2-pj-card',{hasText:'홈 삭제 테스트'});await card.waitFor({timeout:20000});
 await card.getByRole('button',{name:'프로젝트 메뉴'}).tap();await p.getByRole('menuitem',{name:'삭제'}).tap();
 const dlg=p.getByRole('dialog',{name:'이 프로젝트를 삭제할까요?'});await dlg.waitFor();await p.screenshot({path:`${out}/home-delete-confirm.png`});
 await dlg.getByRole('button',{name:'삭제',exact:true}).tap();await card.waitFor({state:'detached',timeout:15000});
 const undo=p.getByRole('button',{name:'실행 취소'});await undo.waitFor();await undo.tap();await p.getByText('복원했어요').waitFor();
 assert.equal((await api(`/api/projects/${pid}`)).ok,true,'Home delete undone');
 // 30 Days 챌린지 설정 › 챌린지 삭제 → trash.
 await p.goto(`${origin}/projects/30days?id=${encodeURIComponent(cid)}`);
 const grid=p.locator('.v2-30d-progress-panel .v2-30d-home-progress i');await grid.first().waitFor({timeout:15000});
 assert.equal(await grid.count(),30,'진도표 shows in the challenge screen (30 days → 30 cells)');assert.equal(await p.locator('.v2-30d-progress-panel [data-state="past"]').count(),2,'two days gone');
 await p.screenshot({path:`${out}/30d-progress.png`});
 await p.getByRole('button',{name:'챌린지 설정 (이름·기간)'}).tap();const del=p.getByRole('button',{name:'챌린지 삭제'});await del.waitFor();
 await p.locator('#thirty-period').screenshot({path:`${out}/30d-settings-delete.png`});
 await del.tap();const d2=p.getByRole('dialog',{name:'이 프로젝트를 삭제할까요?'});await d2.waitFor();await d2.getByRole('button',{name:'삭제',exact:true}).tap();
 await p.waitForURL(/\/projects(\?|$)/,{timeout:15000});
 const trash=p.locator('details.v2-trash');await trash.waitFor({timeout:15000});await trash.locator('summary').tap();await trash.getByText('지울 챌린지').waitFor();
 assert.equal((await api('/api/life/30days/projects')).challenges.some(x=>x.id===cid),false,'challenge left the list');
 await trash.getByRole('button',{name:/복원/}).tap();await p.getByText(/복원했어요/).waitFor();
 assert.equal((await api('/api/life/30days/projects')).challenges.some(x=>x.id===cid),true,'challenge restored');
 console.log('PASS delete from Home card ⋯ (undo) and 30 Days 챌린지 설정 (trash › 복원)');
}finally{await b?.close();await h.close?.();}process.exit(0);
