import test from 'node:test';import assert from 'node:assert/strict';import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {normalizeName} from '../lib/onboarding/onboarding-api.mjs';
// Friends' onboarding profile on the real built Worker: name + completion time, per account, kept across sign-ins.
test('name rules follow the design (≤12 characters, skip = null)',()=>{
 assert.deepEqual(normalizeName('  용주  '),{ok:true,value:'용주'});
 assert.deepEqual(normalizeName(''),{ok:true,value:null});
 assert.deepEqual(normalizeName(null),{ok:true,value:null});
 assert.equal(normalizeName('가'.repeat(13)).ok,false);
 assert.equal(normalizeName('<b>').ok,false);
 assert.equal(normalizeName(42).ok,false);
});
test('onboarding profile saves, survives sign-in again, and stays per account',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_ALLOWED_EMAILS:'friend@gmail.com'}});
 const put=body=>h.fetch('/api/onboarding',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 try{
  assert.equal((await h.fetch('/api/onboarding')).status,401);
  assert.equal((await h.login({claims:{sub:'friend-sub',email:'friend@gmail.com'}})).status,303);
  assert.deepEqual((await(await h.fetch('/api/onboarding')).json()).profile,{displayName:null,onboardedAt:null},'new person: not onboarded');
  assert.equal((await put({displayName:'가'.repeat(13),complete:true})).status,422);
  assert.equal((await put({displayName:'민지',complete:true,extra:1})).status,400);
  const saved=await(await put({displayName:' 민지 ',complete:true})).json();
  assert.equal(saved.profile.displayName,'민지');assert.equal(typeof saved.profile.onboardedAt,'number');
  const first=saved.profile.onboardedAt;
  const again=await(await put({displayName:null,complete:true})).json();
  assert.equal(again.profile.displayName,null,'name can be cleared');assert.equal(again.profile.onboardedAt,first,'first completion time kept');
  await put({displayName:'민지',complete:true});
  assert.equal((await h.login({claims:{sub:'friend-sub',email:'friend@gmail.com'}})).status,303);
  assert.equal((await(await h.fetch('/api/onboarding')).json()).profile.displayName,'민지','restored after signing in again');
  assert.equal((await h.login()).status,303);
  assert.deepEqual((await(await h.fetch('/api/onboarding')).json()).profile,{displayName:null,onboardedAt:null},'owner has their own profile');
 }finally{await h.close();}
});
