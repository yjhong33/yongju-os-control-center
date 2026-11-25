import test from 'node:test';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {todayKST,addDays} from '../lib/personal-os/model.mjs';
test('built private Worker authenticates new challenge/today routes and checks the original owning challenge',async()=>{
 const h=await oidcWorkerFixture();
 try {
  assert.equal((await h.fetch('/api/life/30days/today')).status,401);
  assert.equal((await h.login()).status,303);
  const date=todayKST(new Date()),created=await h.fetch('/api/life/30days/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Synthetic challenge',start:date,end:addDays(date,29),items:[{label:'Water'}],clientMutationId:crypto.randomUUID()})});
  assert.equal(created.status,200,await created.clone().text());const body=await created.json();
  let today=await (await h.fetch('/api/life/30days/today')).json();assert.equal(today.items[0].challengeId,body.challenge.id);
  const checked=await h.fetch(`/api/life/30days/items/${body.items[0].id}/checks/${date}`,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({done:true,clientMutationId:crypto.randomUUID()})});assert.equal(checked.status,200);
  today=await (await h.fetch('/api/life/30days/today')).json();assert.equal(today.items[0].done,true);
  assert.equal((await (await h.fetch('/api/projects/'+body.challenge.id)).json()).item.kind,'habit');
  const events=await h.fetch(`/api/projects/${body.challenge.id}/events?from=${date}&to=${addDays(date,1)}`);assert.equal(events.status,200);assert.deepEqual((await events.json()).events,[]);
 }finally{await h.close();}
});
