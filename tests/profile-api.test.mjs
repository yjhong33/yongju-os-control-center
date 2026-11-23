import test from 'node:test';import assert from 'node:assert/strict';import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {normalizeBio,inviteLink} from '../lib/profile/profile-api.mjs';
// My page (friends' build, 2026-11-23): name, introduction and avatar colour per account, plus the server-side
// onboarding gate that sends new people to /onboarding before Home is drawn.
test('introduction and invite link rules',()=>{
 assert.deepEqual(normalizeBio('  안녕하세요  '),{ok:true,value:'안녕하세요'});
 assert.deepEqual(normalizeBio(''),{ok:true,value:null});
 assert.equal(normalizeBio('가'.repeat(81)).ok,false);
 assert.equal(normalizeBio('<script>').ok,false);
 assert.equal(inviteLink({}),null);
 assert.equal(inviteLink({OIDC_INVITE_CODE:'friends-invite-code-0123456789',PUBLIC_ORIGIN:'https://curlio.example'}),'https://curlio.example/join?code=friends-invite-code-0123456789');
});
test('profile saves per account and the onboarding gate redirects until onboarding is done',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_ALLOWED_EMAILS:'friend@gmail.com',ONBOARDING_GATE:'on'}});
 const patch=body=>h.fetch('/api/profile',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 try{
  assert.equal((await h.fetch('/api/profile')).status,401);
  assert.equal((await h.login({claims:{sub:'friend-sub',email:'friend@gmail.com'}})).status,303);
  const home=await h.fetch('/');assert.equal(home.status,303);assert.equal(home.headers.get('location'),'/onboarding','new person goes to onboarding first');
  assert.equal((await h.fetch('/onboarding')).status,200,'onboarding itself is never redirected');
  const fresh=await(await h.fetch('/api/profile')).json();
  assert.deepEqual(fresh.profile,{displayName:null,joinedAt:null,bio:null,avatarColor:'sage'});
  assert.equal((await patch({bio:'가'.repeat(81)})).status,422);
  assert.equal((await patch({avatarColor:'neon'})).status,422);
  assert.equal((await patch({other:1})).status,400);
  const saved=await(await patch({displayName:' 민지 ',bio:'매일 조금씩',avatarColor:'clay'})).json();
  assert.deepEqual({...saved.profile,joinedAt:null},{displayName:'민지',joinedAt:null,bio:'매일 조금씩',avatarColor:'clay'});
  const colourOnly=await(await patch({avatarColor:'sky'})).json();assert.equal(colourOnly.profile.bio,'매일 조금씩','other fields kept');
  assert.equal((await h.fetch('/api/onboarding',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({displayName:'민지',complete:true})})).status,200);
  const opened=await h.fetch('/');assert.equal(opened.status,200,'onboarded person sees Home');
  const mark=opened.headers.getSetCookie().find(c=>c.startsWith('curlio_ob='));assert.ok(mark,'done is remembered');
  assert.equal((await(await h.fetch('/api/profile/invite')).json()).link,null,'no invite code: no link');
  assert.equal((await h.login()).status,303);
  assert.equal((await(await h.fetch('/api/profile')).json()).profile.displayName,null,'owner has their own profile');
 }finally{await h.close();}
});
