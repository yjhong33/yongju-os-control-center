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
  // The first page (2026-11-25): ring, 30 Days and a "Google로 계속하기" link into the unchanged sign-in, only the data-free guest preference bootstrap.
  const join=await h.fetch('/join?code='+code);assert.equal(join.status,200);
  const landing=await join.text();assert.match(landing,/href="\/auth\/login\?returnTo=%2Fonboarding"/);assert.match(landing,process.env.APP_EDITION==='friends'?/Google로 로그인하기/:/Google로 계속하기/);if(process.env.APP_EDITION==='friends'){assert.match(landing,/href="\/guest"/);assert.match(landing,/src="\/guest-entry.js"/);}else assert.match(landing,/src="\/onboarding\/intro.js"/);
  assert.match(join.headers.get('content-security-policy'),/default-src 'none'/);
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
test('open sign-up (friends build): any Google account joins on first sign-in; revoked members stay out',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_OPEN_SIGNUP:'on'}});
 try{
  const first=await h.fetch('/projects');assert.equal(first.status,200,'signed-out visitors see the first page');assert.match(await first.text(),process.env.APP_EDITION==='friends'?/Google로 로그인하기/:/Google로 계속하기/);
  const joined=await h.login({claims:friend});assert.equal(joined.status,303,'a new account joins without an invite');
  const {responseCookies}=await import('./oidc-fixture.mjs');const session=responseCookies(joined);
  assert.equal((await h.fetch('/api/projects',{headers:{cookie:session}})).status,200,'the new member is signed in');
  assert.equal((await h.dispatch(h.env.PUBLIC_ORIGIN+'/join?code=anything-old-link-000000')).status,200,'old invite links still open the first page');
  assert.equal((await h.fetch('/join?code=anything-old-link-000000')).status,303,'a member following an old link goes into the app');
  await h.db().prepare('UPDATE friends_members SET revoked_at=? WHERE sub=?').bind(Date.now(),friend.sub).run();
  assert.equal((await h.fetch('/api/projects',{headers:{cookie:session}})).status,401,'revoked member is signed out');
  assert.equal((await h.login({claims:friend})).status,403,'revoked member cannot sign up again');
  delete h.env.OIDC_OPEN_SIGNUP;await h.reopen();
  assert.equal((await h.login({claims:{sub:'stranger',email:'stranger@gmail.com'}})).status,403,'switched off: the owner-only gate returns');
 }finally{await h.close();}
});
test('invite flow guides people out of in-app browsers and explains refusals in Korean',async()=>{
 const {inAppBrowser}=await import('../lib/oidc/auth.mjs');
 assert.equal(inAppBrowser('Mozilla/5.0 (iPhone) AppleWebKit KAKAOTALK 10.4.5'),'kakao');
 assert.equal(inAppBrowser('Mozilla/5.0 (Linux; Android 14) Line/14.1.0'),'line');
 assert.equal(inAppBrowser('Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) Chrome/120'),'other');
 assert.equal(inAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1'),null);
 const code='friends-invite-code-0123456789';
 const h=await oidcWorkerFixture({bindings:{OIDC_INVITE_CODE:code,OIDC_SESSION_IDLE_TTL:'1209600',OIDC_SESSION_ABSOLUTE_TTL:'5184000'}});
 try{
  const kakao=await h.fetch('/join?code='+code,{headers:{'user-agent':'Mozilla/5.0 (iPhone) KAKAOTALK 10.4.5'}});
  assert.equal(kakao.status,200);const body=await kakao.text();
  assert.match(body,/kakaotalk:\/\/web\/openExternal\?url=/);assert.ok(!kakao.headers.getSetCookie().length,'no invite cookie inside the web view');
  const line=await h.fetch('/join?code='+code,{headers:{'user-agent':'Line/14.1.0'}});assert.match(line.headers.get('location'),/openExternalBrowser=1/);
  const refused=await h.login({claims:friend});assert.equal(refused.status,403);assert.match(await refused.text(),/초대 링크로 먼저/);
  const cancelled=await h.fetch('/auth/google/callback?error=access_denied&state=x');assert.equal(cancelled.status,403);assert.match(await cancelled.text(),/구글 로그인이 완료되지 않았어요/);
  const join=await h.fetch('/join?code='+code);const {responseCookies}=await import('./oidc-fixture.mjs');const invite=responseCookies(join);
  const start=await h.fetch('/auth/login?returnTo=%2Fonboarding',{headers:{cookie:invite}});
  const done=await h.fetch(await h.issue(start.headers.get('location'),{claims:friend}),{headers:{cookie:responseCookies(start)+'; '+invite}});
  assert.ok(done.headers.getSetCookie().some(c=>c.startsWith('__Host-yj_oidc_session=')&&c.includes('Max-Age=1209600')),'friends stay signed in for two weeks');
  h.env.OIDC_SESSION_IDLE_TTL='60';await h.reopen();assert.equal((await h.fetch('/api/projects')).status,503,'out-of-range lifetime fails closed');
 }finally{await h.close();}
});
test('friends build serves its home page, privacy policy and terms without sign-in; the owner build does not',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_INVITE_CODE:'friends-invite-code-0123456789'}});
 try{
  for(const path of ['/about','/privacy','/terms']){const r=await h.fetch(path);assert.equal(r.status,200,path);const t=await r.text();assert.match(t,/30 Days/);assert.doesNotMatch(t,/<script/i);}
  assert.match(await(await h.fetch('/privacy')).text(),/Limited Use/);
  // Signed out: the first page instead of Google straight away; its button returns to where the person was going.
  const home=await h.fetch('/projects?id=x');assert.equal(home.status,200);const page=await home.text();
  assert.match(page,/href="\/auth\/login\?returnTo=%2Fprojects%3Fid%3Dx"/);assert.match(page,/rel="apple-touch-icon" href="\/app-icon-maskable-192\.png/,'iPhone home-screen icon');assert.match(page,/apple-mobile-web-app-title" content="30 Days"/);assert.match(home.headers.get('content-security-policy'),/img-src 'self'/,'Chrome may load the install icons from the first page');if(process.env.APP_EDITION==='friends')assert.match(page,/src="\/guest-entry.js"/);else assert.match(page,/src="\/onboarding\/intro.js"/);
  assert.equal((await h.fetch('/api/life')).status,401,'the API still refuses');
  // New welcome uses platform typography; keep testing the legacy exact font gate without requiring a font request.
  assert.doesNotMatch(page,/\/fonts\/gowun-dodum\//);
  const font=await h.fetch('/fonts/gowun-dodum/gowun-dodum-latin-400-normal.woff2');
  assert.equal(font.status,200,'its font slices load before sign-in');assert.match(font.headers.get('cache-control'),/immutable/);
  assert.equal((await h.fetch('/fonts/other/x.woff2')).status,403,'nothing else is public');
 }finally{await h.close();}
 const owner=await oidcWorkerFixture();
 try{
  assert.equal((await owner.fetch('/privacy')).status,303,'owner build: sign-in as before');
  assert.equal((await owner.fetch('/')).status,303,'owner build: no first page, straight to sign-in');
 }finally{await owner.close();}
});
