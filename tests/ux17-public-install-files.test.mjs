// UX-17: only the six data-free install files are readable without a session; everything else stays gated.
import test from 'node:test';import assert from 'node:assert/strict';
import {createGoogleGateway} from '../lib/oidc/auth.mjs';
import {oidcFixture} from './oidc-fixture.mjs';
const PUBLIC=['/manifest.webmanifest','/app-icon-192.png','/app-icon-512.png','/app-icon-maskable-192.png','/app-icon-maskable-512.png','/favicon.svg'];
test('install files are public, read-only, cookie-free; other paths stay gated',async()=>{
 const f=await oidcFixture();const seen=[];
 const gate=createGoogleGateway({fetchImpl:f.fetchImpl,appFetch:async(r,e,c,u)=>{seen.push({path:new URL(r.url).pathname,user:u,cookie:r.headers.get('cookie')});return new Response('x',{headers:{'content-type':'image/png','set-cookie':'a=b'}});}});
 const call=(path,init={})=>gate(new Request(f.env.PUBLIC_ORIGIN+path,{redirect:'manual',...init}),f.env,{});
 for(const p of PUBLIC){const r=await call(p,{headers:{cookie:'__Host-yj_oidc_session=bogus'}});assert.equal(r.status,200,p);assert.equal(r.headers.get('set-cookie'),null,'no cookies set');assert.equal(r.headers.get('cache-control'),'public, max-age=3600');assert.equal((await call(p,{method:'HEAD'})).status,200);}
 assert.ok(seen.every(s=>s.user===null&&s.cookie===null),'no user and no cookie reach the app');
 for(const p of ['/manifest.webmanifest?x=1','/app-icon-1024.png','/_next/static/chunk.js','/_private_shell/home.shell','/private/user-file.svg'])assert.equal((await call(p)).status,403,p);
 assert.equal((await call('/favicon.svg/../api/projects')).status,401,'normalized path stays gated');
 assert.equal((await call('/api/projects')).status,401);assert.equal((await call('/')).status,303);
 assert.equal((await call('/manifest.webmanifest',{method:'POST',headers:{origin:f.env.PUBLIC_ORIGIN}})).status,403,'writes are not public');
});
