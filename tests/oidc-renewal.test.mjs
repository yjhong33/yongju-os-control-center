import test from 'node:test';
import assert from 'node:assert/strict';
import { EncryptJWT, jwtDecrypt, base64url } from 'jose';
import { createGoogleGateway, sessionUser, SESSION_COOKIE, SESSION_IDLE_TTL, SESSION_ABSOLUTE_TTL } from '../lib/oidc/auth.mjs';
import { oidcFixture, responseCookies } from './oidc-fixture.mjs';

async function fixture(t) {
 const f=await oidcFixture(),now=Math.floor(Date.now()/1000);
 t.mock.method(Date,'now',()=>now*1000);
 const master=await crypto.subtle.importKey('raw',base64url.decode(f.env.OIDC_SESSION_KEY),'HKDF',false,['deriveBits']);
 const key=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode('YONGJU OIDC v1'),info:new TextEncoder().encode('session')},master,256));
 const token=async ({iat=now-900,exp=now+900,auth_at=now-900,...claims}={}) => new EncryptJWT({sub:'synthetic-google-owner',email:f.env.OIDC_OWNER_EMAIL,provider:'https://accounts.google.com',...(auth_at===null?{}:{auth_at}),...claims}).setProtectedHeader({alg:'dir',enc:'A256GCM',typ:'JWT'}).setIssuer(f.env.PUBLIC_ORIGIN).setAudience(f.env.GOOGLE_OIDC_CLIENT_ID+':session').setIssuedAt(iat).setExpirationTime(exp).encrypt(key);
 const gate=createGoogleGateway({fetchImpl:f.fetchImpl,appFetch:async r=>new Response(r.method==='HEAD'?null:'ok')});
 const call=async (path,cookie,method='GET',env=f.env) => gate(new Request(f.env.PUBLIC_ORIGIN+path,{method,headers:{origin:f.env.PUBLIC_ORIGIN,...(cookie?{cookie:SESSION_COOKIE+'='+cookie}:{})}}),env);
 return {...f,now,token,call,decrypt:async r=>{const raw=responseCookies(r).slice(SESSION_COOKIE.length+1);return (await jwtDecrypt(raw,key,{currentDate:new Date(now*1000)})).payload;}};
}
test('idle TTL is 30 minutes; > half stays unchanged, <= half renews once for API/page GET HEAD and POST',async t=>{
 const f=await fixture(t);assert.equal(SESSION_IDLE_TTL,1800);assert.equal(SESSION_ABSOLUTE_TTL,43200);
 assert.equal((await f.call('/api/tasks',await f.token({iat:f.now-899,exp:f.now+901}))).headers.get('set-cookie'),null);
 const original=await f.token();
 for(const [path,method] of [['/api/tasks','GET'],['/','GET'],['/api/tasks','HEAD'],['/api/tasks','POST']]) {
  const r=await f.call(path,original,method);assert.equal(r.status,200);assert.equal(r.headers.getSetCookie().length,1);
  assert.match(r.headers.get('set-cookie'),/Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=1800/);
  const p=await f.decrypt(r);assert.equal(p.auth_at,f.now-900);assert.equal(p.exp-p.iat,1800);assert.equal(p.sub,'synthetic-google-owner');
 }
});
test('absolute >12h stops renewal, existing expiry remains valid then returns 401',async t=>{
 const f=await fixture(t),token=await f.token({auth_at:f.now-43201});
 assert.equal((await f.call('/api/tasks',token)).headers.get('set-cookie'),null);
 assert.equal((await f.call('/api/tasks',token)).status,200);
 t.mock.method(Date,'now',()=> (f.now+901)*1000);
 assert.equal((await f.call('/api/tasks',token)).status,401);
});
test('legacy 15-minute cookie without auth_at renews with its original iat',async t=>{
 const f=await fixture(t),r=await f.call('/api/tasks',await f.token({iat:f.now-700,exp:f.now+200,auth_at:null}));
 assert.equal((await f.decrypt(r)).auth_at,f.now-700);
});
test('static assets never renew; future/malformed auth_at, oversized TTL and wrong owner remain rejected',async t=>{
 const f=await fixture(t),token=await f.token();
 for(const path of ['/_next/static/chunk.js','/private/file.svg','/favicon.svg','/manifest.webmanifest']) {
  const env={...f.env,ASSETS:{fetch:()=>new Response('asset')}};
  assert.equal((await f.call(path,token,'GET',env)).headers.get('set-cookie'),null);
 }
 for(const claims of [{auth_at:f.now+1},{auth_at:'bad'},{auth_at:-1},{iat:f.now-1,exp:f.now+1800},{email:'other@gmail.com'},{sub:'other'}]) {
  const value=await f.token(claims);
  assert.equal(await sessionUser(new Headers({cookie:SESSION_COOKIE+'='+value}),{...f.env,OIDC_OWNER_SUB:'synthetic-google-owner'}),null);
 }
});
test('new OIDC login records auth_at and no OAuth scope or refresh-token change',async t=>{
 const f=await fixture(t);const r=await f.call('/auth/login');
 assert.equal(new URL(r.headers.get('location')).searchParams.get('scope'),'openid email');
 const cb=await f.issue(r.headers.get('location'));
 const gate=createGoogleGateway({fetchImpl:f.fetchImpl,appFetch:()=>new Response('ok')});
 const done=await gate(new Request(cb,{headers:{cookie:responseCookies(r)}}),f.env);
 const sessionCookie=done.headers.getSetCookie().find(v=>v.startsWith(SESSION_COOKIE+'='));
 const p=await f.decrypt(new Response(null,{headers:{'set-cookie':sessionCookie}}));
 assert.equal(p.auth_at,f.now);assert.equal(p.exp-p.iat,1800);
});
