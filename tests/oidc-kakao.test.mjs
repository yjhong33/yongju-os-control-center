import test from 'node:test';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {responseCookies} from './oidc-fixture.mjs';
import {googleAccountMatches} from '../lib/oidc/google-account.mjs';
// Friends' build, 2026-11-28 (owner: "Google or Kakao, either one"): Kakao sign-in beside Google, on the built Worker with
// a synthetic Kakao server. Kakao accounts are members only (never the owner), get their own user id (kakao:<id>) and
// carry no Google address, so a Google account they connect for Calendar or Gmail is accepted as theirs.
const KAKAO={KAKAO_CLIENT_ID:'0123456789abcdef0123456789abcdef',KAKAO_CLIENT_SECRET:'synthetic-kakao-secret-123'};
function kakaoServer(){
 const codes=new Map(),calls={token:[],me:0};
 const outbound=async(url,options)=>{
  if(url==='https://kauth.kakao.com/oauth/token'){
   const body=new URLSearchParams(options.body);calls.token.push(Object.fromEntries(body));
   const account=codes.get(body.get('code'));codes.delete(body.get('code'));
   if(!account||body.get('grant_type')!=='authorization_code'||body.get('client_id')!==KAKAO.KAKAO_CLIENT_ID||body.get('client_secret')!==KAKAO.KAKAO_CLIENT_SECRET||body.get('redirect_uri')!=='https://trial.example.test/auth/kakao/callback')return Response.json({error:'invalid_grant',error_code:'KOE320'},{status:400});
   return Response.json({token_type:'bearer',access_token:'synthetic-kakao-access-'+account.id,expires_in:21599,refresh_token:'synthetic-kakao-refresh',refresh_token_expires_in:5183999,scope:'profile_nickname'});
  }
  if(url==='https://kapi.kakao.com/v2/user/me'){
   calls.me++;const auth=new Headers(options.headers).get('authorization')??'',id=Number(auth.replace('Bearer synthetic-kakao-access-',''));
   if(!auth.startsWith('Bearer synthetic-kakao-access-'))return Response.json({msg:'this access token does not exist',code:-401},{status:401});
   return Response.json({id,connected_at:'2026-11-28T07:00:00Z',kakao_account:{profile_nickname_needs_agreement:false,profile:{nickname:'카카오친구'},...(id===5151?{email_needs_agreement:false,is_email_valid:true,is_email_verified:true,email:'Friend@Kakao.com'}:{})}});
  }
  return null;
 };
 return {outbound,calls,issue:(state,id)=>{const code='kcode-'+id+'-'+codes.size;codes.set(code,{id});return 'https://trial.example.test/auth/kakao/callback?'+new URLSearchParams({code,state});}};
}
async function kakaoLogin(h,k,id,extraCookie=''){
 // Always send the cookie header explicitly, so the fixture's own Google session never rides along.
 const start=await h.fetch('/auth/kakao/login?returnTo=%2Fprofile',{headers:{cookie:extraCookie}});
 assert.equal(start.status,303);const authorize=new URL(start.headers.get('location'));
 const flow=responseCookies(start),r=await h.fetch(k.issue(authorize.searchParams.get('state'),id),{headers:{cookie:[flow,extraCookie].filter(Boolean).join('; ')}});
 return {response:r,cookie:r.status===303?responseCookies(r):null,authorize};
}
const asKakao=(h,cookie,path,init={})=>h.fetch(path,{...init,headers:{...init.headers,cookie}});

test('googleAccountMatches: Google sign-in needs the same address; Kakao sign-in accepts the account it connects',()=>{
 assert.equal(googleAccountMatches({userId:'google:1',email:'me@gmail.com'},'Me@Gmail.com'),true);
 assert.equal(googleAccountMatches({userId:'google:1',email:'me@gmail.com'},'other@gmail.com'),false);
 assert.equal(googleAccountMatches({userId:'google:1',email:''},'me@gmail.com'),false,'a Google session without an address never matches');
 assert.equal(googleAccountMatches({userId:'kakao:42',email:''},'any@gmail.com'),true);
 assert.equal(googleAccountMatches({userId:'kakao:42',email:''},''),false);
 assert.equal(googleAccountMatches(null,'me@gmail.com'),false);
});

test('without Kakao keys nothing changes: no button, no Kakao routes, Google sign-in as before',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_OPEN_SIGNUP:'on'}});
 try{
  const page=await(await h.fetch('/')).text();assert.ok(page.includes(process.env.APP_EDITION==='friends'?'Google로 로그인하기':'Google로 계속하기'));assert.ok(!page.includes('카카오로 계속하기'));
  assert.equal((await h.fetch('/auth/kakao/login')).status,404);assert.equal((await h.fetch('/auth/kakao/callback?code=x&state=y')).status,404);
  assert.equal((await h.login()).status,303);
 }finally{await h.close();}
});

test('malformed Kakao keys switch Kakao off and leave Google sign-in working',async()=>{
 const h=await oidcWorkerFixture({bindings:{OIDC_OPEN_SIGNUP:'on',KAKAO_CLIENT_ID:'not a key',KAKAO_CLIENT_SECRET:'x'}});
 try{assert.ok(!(await(await h.fetch('/')).text()).includes('카카오로 계속하기'));assert.equal((await h.fetch('/auth/kakao/login')).status,404);assert.equal((await h.login()).status,303);}
 finally{await h.close();}
});

test('open sign-up: a Kakao account joins, keeps its own data apart from Google accounts, and can be removed',async()=>{
 const k=kakaoServer(),h=await oidcWorkerFixture({bindings:{OIDC_OPEN_SIGNUP:'on',...KAKAO},outbound:k.outbound});
 try{
  const page=await(await h.fetch('/')).text();assert.ok(page.indexOf(process.env.APP_EDITION==='friends'?'Google로 로그인하기':'Google로 계속하기')<page.indexOf('카카오로 계속하기'),'Kakao button below Google');assert.ok(page.includes('href="/auth/kakao/login?returnTo=%2F"'));
  const {response,cookie,authorize}=await kakaoLogin(h,k,4242);
  assert.equal(authorize.origin+authorize.pathname,'https://kauth.kakao.com/oauth/authorize');
  assert.equal(authorize.searchParams.get('client_id'),KAKAO.KAKAO_CLIENT_ID);assert.equal(authorize.searchParams.get('redirect_uri'),'https://trial.example.test/auth/kakao/callback');assert.equal(authorize.searchParams.get('response_type'),'code');assert.ok(authorize.searchParams.get('state').length>=32);
  assert.equal(response.status,303);assert.equal(response.headers.get('location'),'/auth/complete?returnTo=%2Fprofile');
  assert.ok(!JSON.stringify([...response.headers]).includes('synthetic-kakao-access'),'no Kakao token reaches the browser');
  assert.equal(k.calls.token.length,1);assert.equal(k.calls.me,1);
  const created=await asKakao(h,cookie,'/api/life',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'project',title:'[합성 테스트] 카카오 프로젝트',status:'active'})});
  assert.equal(created.status,201);const kakaoProject=(await created.json()).item.id;
  assert.ok(JSON.stringify(await(await asKakao(h,cookie,'/api/projects')).json()).includes(kakaoProject),'Kakao member sees own project');
  assert.equal((await h.login({claims:{sub:'synthetic-google-friend',email:'friend@gmail.com'}})).status,303,'a Google account still signs up');
  assert.ok(!JSON.stringify(await(await h.fetch('/api/projects')).json()).includes(kakaoProject),'the Google account does not see Kakao data');
  const row=await h.db().prepare("SELECT sub,email,revoked_at FROM friends_members WHERE sub='kakao:4242'").first();assert.deepEqual(row,{sub:'kakao:4242',email:'',revoked_at:null});
  // Same Kakao account again: the same user, not a second one.
  const again=await kakaoLogin(h,k,4242);assert.equal(again.response.status,303);assert.ok(JSON.stringify(await(await asKakao(h,again.cookie,'/api/projects')).json()).includes(kakaoProject));
  assert.equal((await h.db().prepare("SELECT COUNT(*) AS n FROM friends_members WHERE sub='kakao:4242'").first()).n,1);
  // Verified Kakao e-mail (when shared) is kept only on the membership row.
  const withMail=await kakaoLogin(h,k,5151);assert.equal(withMail.response.status,303);assert.equal((await h.db().prepare("SELECT email FROM friends_members WHERE sub='kakao:5151'").first()).email,'friend@kakao.com');
  // Removing the member ends the session at once.
  await h.db().prepare("UPDATE friends_members SET revoked_at=1 WHERE sub='kakao:4242'").run();
  assert.equal((await asKakao(h,cookie,'/api/projects')).status,401);assert.equal((await kakaoLogin(h,k,4242)).response.status,403,'a removed Kakao account cannot sign in again');
 }finally{await h.close();}
});

test('Kakao refusals: cancel, wrong state, bad code, Google flow cookie, unexpected profile',async()=>{
 const k=kakaoServer(),h=await oidcWorkerFixture({bindings:{OIDC_OPEN_SIGNUP:'on',...KAKAO},outbound:k.outbound});
 try{
  const cancel=await h.fetch('/auth/kakao/callback?error=access_denied&error_description=User%20denied%20access');assert.equal(cancel.status,403);assert.match(await cancel.text(),/카카오 로그인이 완료되지 않았어요/);
  const start=await h.fetch('/auth/kakao/login'),flow=responseCookies(start),state=new URL(start.headers.get('location')).searchParams.get('state');
  assert.equal((await h.fetch(k.issue('wrong-state-wrong-state-wrong-state',7),{headers:{cookie:flow}})).status,403,'state must match the sealed flow');
  assert.equal((await h.fetch('/auth/kakao/callback?'+new URLSearchParams({code:'never-issued',state}),{headers:{cookie:flow}})).status,403,'Kakao refuses the code');
  assert.equal((await h.fetch(k.issue(state,7))).status,403,'no flow cookie');
  const google=await h.fetch('/auth/login',{method:'POST',body:'returnTo=%2F'});
  assert.equal((await h.fetch(k.issue(state,7),{headers:{cookie:responseCookies(google)}})).status,403,'a Google flow cannot finish a Kakao sign-in');
  assert.equal((await h.fetch('/api/projects')).status,401);
  assert.equal((await h.fetch('/auth/kakao/login',{method:'POST',body:''})).status,405);
 }finally{await h.close();}
});

test('invite-only build: a new Kakao account needs the invite link first',async()=>{
 const k=kakaoServer(),code='synthetic-invite-code-123456',h=await oidcWorkerFixture({bindings:{OIDC_INVITE_CODE:code,...KAKAO},outbound:k.outbound});
 try{
  const refused=await kakaoLogin(h,k,777);assert.equal(refused.response.status,403);assert.match(await refused.response.text(),/초대 링크로 먼저 들어와 주세요/);
  const join=await h.fetch('/join?code='+code);assert.equal(join.status,200);assert.ok((await join.text()).includes('카카오로 계속하기'));
  const joined=await kakaoLogin(h,k,777,responseCookies(join));assert.equal(joined.response.status,303);
  assert.equal((await asKakao(h,joined.cookie,'/api/projects')).status,200);
  assert.equal((await kakaoLogin(h,k,777)).response.status,303,'once a member, no invite needed');
 }finally{await h.close();}
});

test('the owner-only build never offers Kakao, even with keys',async()=>{
 const k=kakaoServer(),h=await oidcWorkerFixture({bindings:{...KAKAO},outbound:k.outbound});
 try{assert.equal((await h.fetch('/auth/kakao/login')).status,404);assert.equal((await h.login()).status,303);}
 finally{await h.close();}
});
