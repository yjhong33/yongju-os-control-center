import test from 'node:test';import assert from 'node:assert/strict';import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// 내 기록 불러오기 (2026-11-24): merge-only restore of an export into the same account.
const json=body=>({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
test('export includes 30 Days; restore adds back only what is missing, keeps the rest, and stays in its own account',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_ALLOWED_EMAILS:'friend@gmail.com'}});
 try{
  assert.equal((await h.fetch('/api/account/import',json({}))).status,401);
  assert.equal((await h.login({claims:{sub:'friend-sub',email:'friend@gmail.com'}})).status,303);
  const boot=await(await h.fetch('/api/life/personal-os/bootstrap',json({clientMutationId:crypto.randomUUID()}))).json();
  const item=await(await h.fetch(`/api/life/30days/projects/${boot.projectId}/items`,json({label:'물 한 잔 마시기',clientMutationId:crypto.randomUUID()}))).json();
  const itemId=item.id??item.result?.id;assert.ok(itemId);
  const archive=await(await h.fetch('/api/account/export')).json();
  assert.equal(archive.format,'yongju-os-personal-records/v2');
  assert.ok(archive.records.thirty_days_items.some(r=>r.id===itemId),'30 Days items are exported');
  assert.ok(archive.records.thirty_days_items.every(r=>!('user_id' in r)));
  await h.db().prepare('DELETE FROM personal_os_day_items WHERE user_id=? AND id=?').bind('google:friend-sub',itemId).run();
  const restored=await(await h.fetch('/api/account/import',json(archive))).json();
  assert.equal(restored.ok,true);assert.ok(restored.added>=1,'the deleted item comes back');
  assert.ok((await h.db().prepare('SELECT label FROM personal_os_day_items WHERE user_id=? AND id=?').bind('google:friend-sub',itemId).first())?.label==='물 한 잔 마시기');
  const again=await(await h.fetch('/api/account/import',json(archive))).json();
  assert.equal(again.added,0,'nothing is duplicated or overwritten');assert.ok(again.kept>=1);
  const edited=structuredClone(archive);edited.records.thirty_days_items[0].label='바뀐 이름';
  await h.fetch('/api/account/import',json(edited));
  assert.equal((await h.db().prepare('SELECT label FROM personal_os_day_items WHERE user_id=? AND id=?').bind('google:friend-sub',itemId).first()).label,'물 한 잔 마시기','existing records are never overwritten');
  assert.equal((await h.fetch('/api/account/import',json({format:'something-else',records:{}}))).status,400);
  assert.equal((await h.login()).status,303);
  const other=await h.fetch('/api/account/import',json(archive));assert.equal(other.status,409,'a backup only goes back into its own account');
  assert.equal((await other.json()).code,'different_account');
 }finally{await h.close();}
});
