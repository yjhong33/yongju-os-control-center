// iPhone app sign-in hand-off (2026-12-23). Google refuses OAuth inside the app's web view, so the app runs the same
// Google flow in the system browser sheet and trades a 60 s code, bound to its own verifier, for the normal session.
import test from 'node:test';import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createGoogleGateway,sessionUser,SESSION_COOKIE,FLOW_COOKIE,NATIVE_CALLBACK} from '../lib/oidc/auth.mjs';
import {oidcFixture,responseCookies} from './oidc-fixture.mjs';
async function harness(){
 const f=await oidcFixture();
 const gate=createGoogleGateway({fetchImpl:f.fetchImpl,appFetch:async(r,e,c,u)=>Response.json({userId:u.userId})});
 const call=(path,{method='GET',cookie,body,origin=f.env.PUBLIC_ORIGIN,headers={},env=f.env}={})=>gate(new Request(new URL(path,f.env.PUBLIC_ORIGIN),{method,headers:{...(cookie?{cookie}:{}),...(origin?{origin}:{}),...headers},...(body?{body}:{})}),env);
 const pair=()=>{const verifier=randomBytes(32).toString('base64url');return {verifier,challenge:createHash('sha256').update(verifier).digest('base64url')};};
 // The whole sheet: start → Google → callback. Returns the code the app receives on its scheme.
 const signIn=async(challenge,returnTo='/projects/30days')=>{
  const s=await call(`/auth/native/start?challenge=${challenge}&returnTo=${encodeURIComponent(returnTo)}`);assert.equal(s.status,303);
  const r=await call(await f.issue(new URL(s.headers.get('location'))),{cookie:responseCookies(s)});
  return {start:s,callback:r};
 };
 const exchange=(body,options={})=>call('/auth/native/exchange',{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'},...options});
 return {...f,call,pair,signIn,exchange};
}
const codeOf=r=>{const to=new URL(r.headers.get('location'));assert.equal(`${to.protocol}//${to.host}`,NATIVE_CALLBACK);return to.searchParams.get('code');};

test('app sign-in: the sheet ends on the app scheme with a code and no session; the code and verifier give the normal session',async()=>{
 const h=await harness(),{verifier,challenge}=h.pair(),{start,callback}=await h.signIn(challenge);
 const google=new URL(start.headers.get('location'));
 assert.equal(google.origin,'https://accounts.google.com');assert.equal(google.searchParams.get('login_hint'),h.env.OIDC_OWNER_EMAIL);
 assert.notEqual(google.searchParams.get('code_challenge'),challenge,'Google gets the server\'s own PKCE challenge, not the app\'s');
 assert.ok(responseCookies(start).includes(FLOW_COOKIE));
 assert.equal(callback.status,303);const code=codeOf(callback);
 assert.ok(!callback.headers.getSetCookie().some(c=>c.startsWith(SESSION_COOKIE+'=')&&!c.startsWith(SESSION_COOKIE+'=;')),'no session in the browser sheet');
 assert.ok(!code.includes('synthetic-google-owner')&&!code.includes('owner@gmail.com'),'the code is sealed');
 assert.equal(await sessionUser(new Headers({cookie:`${SESSION_COOKIE}=${code}`}),h.env),null,'a code is not a session');
 const r=await h.exchange({code,verifier});assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{ok:true,returnTo:'/projects/30days'});
 const set=r.headers.getSetCookie();assert.equal(set.length,1);assert.match(set[0],new RegExp(`^${SESSION_COOKIE}=[^;]+; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=\\d+$`));
 const user=await sessionUser(new Headers({cookie:responseCookies(r)}),h.env);assert.equal(user.userId,'google:synthetic-google-owner');
 assert.equal((await h.call('/api/projects',{cookie:responseCookies(r)})).status,200);
});

test('app sign-in refuses a wrong verifier, a changed code, an old code, a foreign origin and malformed input',async()=>{
 const h=await harness(),{verifier,challenge}=h.pair(),code=codeOf((await h.signIn(challenge)).callback);
 const refused=async(body,options,why)=>{const r=await h.exchange(body,options);assert.equal(r.status,options?.status??400,why);assert.equal(r.headers.getSetCookie().length,0,why);};
 await refused({code,verifier:h.pair().verifier},undefined,'another verifier');
 await refused({code:code.slice(0,-6)+(code.at(-6)==='A'?'B':'A')+code.slice(-5),verifier},undefined,'changed code');
 await refused({code,verifier:verifier+'!'},undefined,'malformed verifier');
 await refused({code,verifier:'short'},undefined,'short verifier');
 await refused({code},undefined,'no verifier');
 await refused({code,verifier},{origin:'https://evil.test',status:403},'foreign origin');
 await refused({code,verifier},{origin:null,status:403},'no origin');
 assert.equal((await h.call('/auth/native/exchange')).status,405);
 const big=await h.call('/auth/native/exchange',{method:'POST',body:JSON.stringify({code:'x'.repeat(5000),verifier})});assert.equal(big.status,400);
 assert.equal((await h.exchange({code:`${code}`,verifier},{env:{...h.env,OIDC_OWNER_SUB:'someone-else'}})).status,400,'an account no longer allowed');
 // 60 seconds later the code is gone.
 const now=Date.now;try{Date.now=()=>now()+61_000;await refused({code,verifier},undefined,'expired');}finally{Date.now=now;}
 assert.equal((await h.exchange({code,verifier})).status,200,'still valid inside its minute');
});

test('app sign-in start checks its challenge; the browser sign-in is unchanged',async()=>{
 const h=await harness();
 for(const bad of ['','short','x'.repeat(44),'a'.repeat(42)+'!'])assert.equal((await h.call(`/auth/native/start?challenge=${encodeURIComponent(bad)}`)).status,400,bad);
 assert.equal((await h.call(`/auth/native/start?challenge=${h.pair().challenge}`,{method:'POST'})).status,405);
 const s=await h.call(`/auth/native/start?challenge=${h.pair().challenge}&returnTo=${encodeURIComponent('https://evil.test/x')}`);
 const {verifier,challenge}=h.pair(),sheet=await h.signIn(challenge,'//evil.test');const r=await h.exchange({code:codeOf(sheet.callback),verifier});
 assert.equal((await r.json()).returnTo,'/','return paths stay on this site');assert.equal(s.status,303);
 // The ordinary web sign-in still ends with a session cookie and /auth/complete.
 const web=await h.call('/auth/login',{method:'POST',body:'returnTo=%2F'}),done=await h.call(await h.issue(new URL(web.headers.get('location'))),{cookie:responseCookies(web)});
 assert.equal(done.headers.get('location'),'/auth/complete?returnTo=%2F');assert.ok(responseCookies(done).includes(SESSION_COOKIE));
});
