import test from 'node:test';import assert from 'node:assert/strict';
import {createGoogleGateway,sessionUser,SESSION_COOKIE,FLOW_COOKIE} from '../lib/oidc/auth.mjs';
import {oidcFixture,responseCookies} from './oidc-fixture.mjs';
async function harness(){const f=await oidcFixture();f.env.ASSETS={fetch:async request=>new Response(request.method==='HEAD'?null:'static fixture')};let dispatched=0;const gate=createGoogleGateway({fetchImpl:f.fetchImpl,appFetch:async(r,e,c,u)=>{dispatched++;assert.equal(r.headers.get('oai-authenticated-user-id'),null);return Response.json({userId:u.userId});}});const call=(path,{method='GET',cookie,body,origin=f.env.PUBLIC_ORIGIN,headers={},env=f.env}={})=>gate(new Request(new URL(path,f.env.PUBLIC_ORIGIN),{method,headers:{...(cookie?{cookie}:{}),origin,...headers},...(body?{body}: {})}),env);const start=()=>call('/auth/login',{method:'POST',body:'returnTo=%2Flife%23projects'});return {...f,call,start,dispatched:()=>dispatched};}
test('OIDC owner login validates code+state+nonce+PKCE+signature; encrypted session, private paths, logout',async()=>{
 const h=await harness();assert.equal((await h.call('/api/projects')).status,401);assert.equal((await h.call('/private.svg')).status,403);assert.equal((await h.call('/')).status,303);const loginPage=await h.call('/auth/login');assert.equal(loginPage.status,303);assert.equal(new URL(loginPage.headers.get('location')).origin,'https://accounts.google.com');assert.equal(new URL(loginPage.headers.get('location')).searchParams.has('prompt'),false);
 const s=await h.start(),auth=new URL(s.headers.get('location'));assert.equal(auth.searchParams.get('login_hint'),h.env.OIDC_OWNER_EMAIL.toLowerCase());assert.equal(auth.searchParams.get('scope'),'openid email');assert.equal(auth.searchParams.get('access_type'),'online');assert.equal(auth.searchParams.get('code_challenge_method'),'S256');assert.equal(auth.searchParams.get('redirect_uri'),h.env.PUBLIC_ORIGIN+'/auth/google/callback');assert.match(s.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Lax/);
 const callback=await h.issue(auth),r=await h.call(callback,{cookie:responseCookies(s)});assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/auth/complete?returnTo=%2Flife%23projects');const session=responseCookies(r);assert.ok(session.includes(SESSION_COOKIE));assert.ok(!session.includes('synthetic-google-owner'));const user=await sessionUser(new Headers({cookie:session}),h.env);assert.equal(user.userId,'google:synthetic-google-owner');
 for(const path of ['/life','/api/projects','/favicon.svg','/_next/static/chunk.js','/private/user-file'])assert.equal((await h.call(path,{cookie:session,headers:{'oai-authenticated-user-id':'attacker'}})).status,200);
 assert.equal((await h.call('https://preview.example.test/',{cookie:session})).status,403);assert.equal((await h.call('/api/projects',{method:'POST',cookie:session,origin:'https://evil.test'})).status,403);
 assert.equal((await h.call('/auth/logout',{cookie:session})).status,405);const logout=await h.call('/auth/logout',{method:'POST',cookie:session});assert.equal(logout.status,303);assert.match(logout.headers.getSetCookie().join(' '),/Max-Age=0/);assert.equal((await h.call('/api/projects')).status,401);
 assert.equal((await h.call(callback,{cookie:responseCookies(s)})).status,403,'provider rejects code replay');
 assert.equal(await sessionUser(new Headers({cookie:session.slice(0,-10)+(session.at(-10)==='A'?'B':'A')+session.slice(-9)}),h.env),null);assert.equal(await sessionUser(new Headers({cookie:session}),{...h.env,OIDC_OWNER_SUB:'other'}),null);
});
test('invalid state/nonce/issuer/aud/expiry/signature/unverified email/other owner/scope are rejected',async()=>{
 const h=await harness();
 for(const opts of [{claims:{nonce:'wrong'}},{claims:{iss:'https://evil.test'}},{claims:{aud:'other.apps.googleusercontent.com'}},{claims:{exp:1}},{claims:{email_verified:false}},{claims:{email:'other@gmail.com'}},{mode:'tamper'},{mode:'calendar_scope'},{mode:'pkce_failure'},{claims:{iat:Math.floor(Date.now()/1000)+300}}]){const s=await h.start(),cb=await h.issue(s.headers.get('location'),opts);assert.equal((await h.call(cb,{cookie:responseCookies(s)})).status,403,JSON.stringify(opts));}
 const s=await h.start(),cb=new URL(await h.issue(s.headers.get('location')));cb.searchParams.set('state','attacker');const n=h.tokenCalls();assert.equal((await h.call(cb,{cookie:responseCookies(s)})).status,403);assert.equal(h.tokenCalls(),n,'invalid state never redeems');assert.equal((await h.call('/auth/google/callback?code=x&state=x')).status,403);assert.equal((await h.call('/auth/login',{method:'POST',origin:'https://evil.test'})).status,403);
 assert.equal((await h.call('/api/projects',{env:{...h.env,GOOGLE_OIDC_CLIENT_SECRET:''}})).status,503);assert.equal((await h.call('/',{env:{...h.env,GOOGLE_CALENDAR_CLIENT_ID:'not-allowed'}})).status,503);
 assert.equal((await h.call('/api/calendar/status',{env:{...h.env,TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'fixture'}})).status,401,'external mode never bypasses login');
 const synthetic={...h.env,TRIAL_EXTERNAL_MODE:'synthetic_write',NOTION_API_TOKEN:'fixture-only',GOOGLE_CALENDAR_CLIENT_ID:'fixture-only',GOOGLE_CALENDAR_CLIENT_SECRET:'fixture-only',CALENDAR_TOKEN_KEY:'fixture-only'};
 assert.equal((await h.call('/auth/login',{env:synthetic})).status,303,'server-selected synthetic mode may reach the login screen while credentials stay server-only');
 assert.equal((await h.call('/api/projects',{env:synthetic})).status,401,'synthetic mode never bypasses owner authentication');
 const manualNotion={...synthetic,TRIAL_EXTERNAL_MODE:'manual_notion_write'};
 assert.equal((await h.call('/auth/login',{env:manualNotion})).status,303,'approved manual Notion mode keeps the private login shell reachable');
 assert.equal((await h.call('/api/projects',{env:manualNotion})).status,401,'manual Notion mode never bypasses owner authentication');
 assert.equal((await h.call('/api/projects',{env:{...synthetic,TRIAL_EXTERNAL_MODE:'unexpected'}})).status,503,'unknown external mode fails closed');
 assert.equal((await h.call('/api/projects',{headers:{'cf-access-authenticated-user-email':h.env.OIDC_OWNER_EMAIL,'oai-authenticated-user-id':'fixture'}})).status,401);
});

test('session/flow expiration, cookie tampering, wrong purpose/client/origin and key rotation fail closed',async()=>{
 const {EncryptJWT,base64url}=await import('jose'),h=await harness(),now=Math.floor(Date.now()/1000);
 async function encrypted(kind,payload,iat=now,exp=now+600){const master=await crypto.subtle.importKey('raw',base64url.decode(h.env.OIDC_SESSION_KEY),'HKDF',false,['deriveBits']);const key=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode('YONGJU OIDC v1'),info:new TextEncoder().encode(kind)},master,256));return new EncryptJWT(payload).setProtectedHeader({alg:'dir',enc:'A256GCM',typ:'JWT'}).setIssuer(h.env.PUBLIC_ORIGIN).setAudience(h.env.GOOGLE_OIDC_CLIENT_ID+':'+kind).setIssuedAt(iat).setExpirationTime(exp).encrypt(key);}
 const p={sub:'synthetic-google-owner',email:h.env.OIDC_OWNER_EMAIL,provider:'https://accounts.google.com'};
 for(const [iat,exp] of [[now-1000,now-1],[now+60,now+600],[now,now+1801]]){const cookie=SESSION_COOKIE+'='+await encrypted('session',p,iat,exp);assert.equal(await sessionUser(new Headers({cookie}),h.env),null);}
 const flow=FLOW_COOKIE+'='+await encrypted('flow',{state:'s',nonce:'n',verifier:'v',back:'/'},now-1000,now-1);const calls=h.tokenCalls();assert.equal((await h.call('/auth/google/callback?code=c&state=s',{cookie:flow})).status,403);assert.equal(h.tokenCalls(),calls);
 const session=SESSION_COOKIE+'='+await encrypted('session',p);assert.ok(await sessionUser(new Headers({cookie:session}),h.env));for(const patch of [{OIDC_SESSION_KEY:base64url.encode(crypto.getRandomValues(new Uint8Array(32)))},{PUBLIC_ORIGIN:'https://other.test'},{GOOGLE_OIDC_CLIENT_ID:'other.apps.googleusercontent.com'}])assert.equal(await sessionUser(new Headers({cookie:session}),{...h.env,...patch}),null);
 assert.equal(await sessionUser(new Headers({cookie:SESSION_COOKIE+'='+await encrypted('flow',p)}),h.env),null);
 assert.equal((await h.call('/auth/login',{method:'POST',body:'x'.repeat(5000)})).status,400);
});

test('automatic entry preserves return path; cancelled flow stops, explicit retry creates a new flow without clearing app session',async()=>{
 const h=await harness(),start=await h.call('/auth/login?returnTo=%2Fcalendar%3Fday%3D2026-10-21'),auth=new URL(start.headers.get('location'));
 const cancel=await h.call('/auth/google/callback?error=access_denied&state='+auth.searchParams.get('state'),{cookie:responseCookies(start)});
 assert.equal(cancel.status,403);assert.equal(cancel.headers.get('location'),null);assert.match(await cancel.text(),/Sign in again/);assert.ok(!cancel.headers.getSetCookie().some(v=>v.startsWith(SESSION_COOKIE+'=')));
 const retry=await h.call('/auth/login?returnTo=%2Fcalendar%3Fday%3D2026-10-21');assert.equal(retry.status,303);assert.notEqual(new URL(retry.headers.get('location')).searchParams.get('state'),auth.searchParams.get('state'));
 const cb=await h.issue(retry.headers.get('location')),done=await h.call(cb,{cookie:responseCookies(retry)});assert.equal(done.headers.get('location'),'/auth/complete?returnTo=%2Fcalendar%3Fday%3D2026-10-21',String(done.status)+' '+await done.text());
 assert.equal((await h.call(done.headers.get('location'))).status,403,'blocked cookie never restarts OAuth automatically');
 const session=responseCookies(done);assert.equal((await h.call(done.headers.get('location'),{cookie:session})).headers.get('location'),'/calendar?day=2026-10-21');const entry=await h.call('/auth/login?returnTo=%2F',{cookie:session});assert.equal(entry.headers.get('location'),'/');
});


test('only six exact install assets are public GET/HEAD, without app identity or cookies',async()=>{
 const h=await harness(),seen=[];
 const assets=['/manifest.webmanifest','/app-icon-192.png','/app-icon-512.png','/app-icon-maskable-192.png','/app-icon-maskable-512.png','/favicon.svg','/sw.js'];
 const env={...h.env,ASSETS:{async fetch(request){seen.push(request);return new Response(request.method==='HEAD'?null:'static-only',{headers:{'content-type':'application/octet-stream','set-cookie':'must-not-leak=1','cache-control':'private'}});}}};
 for(const path of assets)for(const method of ['GET','HEAD']){
  const r=await h.call(path,{method,env,cookie:'untrusted=1',headers:{'x-yongju-user-id':'attacker','oai-authenticated-user-id':'attacker'}});
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),['/manifest.webmanifest','/sw.js'].includes(path)?'public, no-cache':'public, max-age=3600');assert.equal(r.headers.get('set-cookie'),null);
  assert.equal(await r.text(),method==='HEAD'?'':'static-only');
 }
 assert.equal(h.dispatched(),0,'public files never reach appFetch');
 for(const req of seen){assert.equal(req.headers.get('cookie'),null);assert.equal(req.headers.get('x-yongju-user-id'),null);assert.equal(req.headers.get('oai-authenticated-user-id'),null);}
 const count=seen.length;
 for(const path of ['/private.svg','/app-icon-extra.png','/favicon.svg/extra.png','/app-icon-192.png%2fsecret.png','/_next/static/chunk.js','/_private_shell/home.shell','/api/export.json']){
  assert.equal((await h.call(path,{env})).status,path.startsWith('/api/')?401:403,path);
 }
 for(const path of assets)for(const method of ['POST','PUT','DELETE'])assert.notEqual((await h.call(path,{method,env})).status,200);
 assert.equal(seen.length,count,'no other paths or methods reach public assets');
 assert.equal((await h.call('/manifest.webmanifest',{env:{...h.env,ASSETS:undefined}})).status,503,'missing asset binding fails closed');
});
