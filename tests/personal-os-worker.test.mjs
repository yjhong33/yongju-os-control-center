import test from 'node:test';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {privateApi} from '../worker/private-api.mjs';

test('built Google-gated Worker stores Personal OS atomically, isolates users and survives restart',async()=>{
 const h=await oidcWorkerFixture();try{
  assert.equal((await h.fetch('/api/life/personal-os/bootstrap',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID()})})).status,401);
  assert.equal((await h.login()).status,303);
  const call=async(path,method='GET',body)=>h.fetch('/api/life/'+path,{method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const seed=await(await call('personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()})).json();assert.ok(seed.projectId);
  const input={title:'[synthetic] persisted task',dueDate:'2026-11-06',clientMutationId:crypto.randomUUID()};
  const first=await(await call(`projects/${seed.projectId}/tasks`,'POST',input)).json();const again=await(await call(`projects/${seed.projectId}/tasks`,'POST',input)).json();assert.deepEqual(first,again);
  const foreign=await privateApi(new Request(`https://test/api/life/tasks/${first.id}`,{method:'PATCH',body:JSON.stringify({status:'completed',clientMutationId:crypto.randomUUID()})}),{DB:h.db()},{userId:'other'});assert.equal(foreign.status,404);
  const count=await h.db().prepare('SELECT count(*) AS n FROM personal_os_tasks WHERE id=?').bind(first.id).first();assert.equal(count.n,1);
  assert.equal((await call(`tasks/${first.id}`,'PATCH',{status:'completed',clientMutationId:crypto.randomUUID()})).status,200);
  await h.reopen();const restored=await(await call(`projects/${seed.projectId}/day`)).json();assert.equal(restored.tasks.find(t=>t.id===first.id).status,'completed');assert.equal(restored.tasks.find(t=>t.priorityLevel==='critical').status,'open');
 }finally{await h.close();}
});

test('built Worker routes the 30 Days period change to the existing contract and scopes it to the owner',async()=>{
 const h=await oidcWorkerFixture();try{
  assert.equal((await h.login()).status,303);
  const call=async(path,method='GET',body)=>h.fetch('/api/life/'+path,{method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const seed=await(await call('personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()})).json();
  const id=encodeURIComponent(seed.projectId);
  const changed=await call(`projects/${id}`,'PATCH',{periodStart:'2026-11-08',periodEnd:'2026-12-10',clientMutationId:crypto.randomUUID()});
  assert.equal(changed.status,200);assert.deepEqual(await changed.json(),{id:seed.projectId,periodStart:'2026-11-08',periodEnd:'2026-12-10'});
  const view=await(await call(`30days/projects/${id}/day?date=2026-11-10`)).json();
  assert.equal(view.experiment.startDate,'2026-11-08');assert.equal(view.experiment.endDate,'2026-12-10');assert.equal(view.experiment.totalDays,33);assert.equal(view.calendar.length,33);
  assert.equal((await call(`projects/${id}`,'PATCH',{periodStart:'2026-12-10',periodEnd:'2026-11-08',clientMutationId:crypto.randomUUID()})).status,400);
  const foreign=await privateApi(new Request(`https://test/api/life/projects/${id}`,{method:'PATCH',body:JSON.stringify({periodStart:'2026-11-01',periodEnd:'2026-11-30',clientMutationId:crypto.randomUUID()})}),{DB:h.db()},{userId:'other'});assert.equal(foreign.status,404);
  assert.equal((await(await call(`30days/projects/${id}/day?date=2026-11-10`)).json()).experiment.startDate,'2026-11-08');
 }finally{await h.close();}
});
