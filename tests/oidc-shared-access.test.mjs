import test from 'node:test';import assert from 'node:assert/strict';import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
// Friends' build: OIDC_ALLOWED_EMAILS lets invited Gmail accounts in besides the owner.
// With the variable unset the gate stays owner-only (see oidc-worker.test.mjs).
const friend={sub:'synthetic-google-friend',email:'friend@gmail.com'};
test('invited accounts sign in, keep separate data, and lose access when removed',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_ALLOWED_EMAILS:' Friend@Gmail.com, second@gmail.com '}});
 try{
  const start=await h.fetch('/auth/login',{method:'POST',body:'returnTo=%2F'});const authorize=new URL(start.headers.get('location'));
  assert.equal(authorize.searchParams.get('login_hint'),null,'no owner hint when friends share the app');
  assert.equal(authorize.searchParams.get('prompt'),'select_account');
  assert.equal((await h.login({claims:{sub:'stranger',email:'stranger@gmail.com'}})).status,403,'uninvited account refused');
  assert.equal((await h.login({claims:{...friend,email_verified:false}})).status,403,'unverified email refused');
  assert.equal((await h.login({claims:friend})).status,303,'invited friend signs in');
  const created=await h.fetch('/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'[합성 테스트] 친구 프로젝트',status:'active'})});
  assert.equal(created.status,201);const friendProject=(await created.json()).item.id;
  const friendList=await(await h.fetch('/api/projects')).json();assert.ok(JSON.stringify(friendList).includes(friendProject),'friend sees own project');
  assert.equal((await h.login()).status,303,'owner still signs in');
  const ownerList=await(await h.fetch('/api/projects')).json();assert.ok(!JSON.stringify(ownerList).includes(friendProject),'owner does not see friend data');
  assert.equal((await h.fetch('/api/projects/'+friendProject)).status===200,false,'owner cannot open friend project by id');
  assert.equal((await h.login({claims:friend})).status,303);assert.equal((await h.fetch('/api/projects')).status,200);
  h.env.OIDC_ALLOWED_EMAILS='second@gmail.com';await h.reopen();
  assert.equal((await h.fetch('/api/projects')).status,401,'removing a friend ends their existing session');
  h.env.OIDC_ALLOWED_EMAILS='not-an-email';await h.reopen();
  assert.equal((await h.fetch('/api/projects')).status,503,'malformed invite list fails closed');
 }finally{await h.close();}
});
test('owner-only gate is unchanged without an invite list',async()=>{
 const h=await oidcWorkerFixture();
 try{
  const start=await h.fetch('/auth/login',{method:'POST',body:'returnTo=%2F'});
  assert.equal(new URL(start.headers.get('location')).searchParams.get('login_hint'),'owner@gmail.com');
  assert.equal((await h.login({claims:friend})).status,403);assert.equal((await h.login()).status,303);
 }finally{await h.close();}
});
test('invite link lets people join once, keeps them signed up, and can be revoked',async()=>{
 const {responseCookies}=await import('./oidc-fixture.mjs');
 const code='friends-invite-code-0123456789';
 const h=await oidcWorkerFixture({bindings:{OIDC_INVITE_CODE:code}});
 try{
  assert.equal((await h.login({claims:friend})).status,403,'no invite: refused');
  const bad=await h.fetch('/join?code=wrong-invite-code-000000000');assert.equal(bad.status,403);
  const join=await h.fetch('/join?code='+code);assert.equal(join.status,303);
  assert.match(join.headers.get('location'),/^\/auth\/login\?returnTo=%2Fonboarding$/);
  const invite=responseCookies(join);assert.match(invite,/__Host-yj_invite=/);
  const start=await h.fetch('/auth/login?returnTo=%2Fonboarding',{headers:{cookie:invite}});assert.equal(start.status,303);
  const callback=await h.issue(start.headers.get('location'),{claims:friend});
  const done=await h.fetch(callback,{headers:{cookie:responseCookies(start)+'; '+invite}});assert.equal(done.status,303,'invited friend joins');
  assert.match(done.headers.get('location'),/returnTo=%2Fonboarding/);
  const session=responseCookies(done);assert.match(session,/__Host-yj_oidc_session=/);
  assert.ok(done.headers.getSetCookie().some(c=>c.startsWith('__Host-yj_invite=;')),'invite cookie cleared');
  assert.equal((await h.fetch('/api/projects',{headers:{cookie:session}})).status,200,'member session works');
  assert.equal((await h.login({claims:friend})).status,303,'member signs in later without the link');
  assert.equal((await h.login({claims:{sub:'stranger',email:'stranger@gmail.com'}})).status,403,'others still need the link');
  await h.db().prepare('UPDATE friends_members SET revoked_at=? WHERE sub=?').bind(Date.now(),friend.sub).run();
  assert.equal((await h.fetch('/api/projects',{headers:{cookie:session}})).status,401,'revoked member is signed out');
  assert.equal((await h.login({claims:friend})).status,403,'revoked member cannot sign in');
  await h.db().prepare('UPDATE friends_members SET revoked_at=NULL WHERE sub=?').bind(friend.sub).run();
  delete h.env.OIDC_INVITE_CODE;await h.reopen();
  assert.equal((await h.fetch('/api/projects',{headers:{cookie:session}})).status,401,'removing the invite code closes member access');
  h.env.OIDC_INVITE_CODE='short';await h.reopen();
  assert.equal((await h.fetch('/api/projects')).status,503,'malformed invite code fails closed');
 }finally{await h.close();}
});
