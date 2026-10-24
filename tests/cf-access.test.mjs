import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import { createAccessVerifier, accessConfig, safeReturnTo } from '../lib/access/identity.mjs';
import { createAccessGateway } from '../lib/access/gateway.mjs';
import { accessFixture } from './cf-access-fixture.mjs';
const f = await accessFixture();let calls=0;
const verify=createAccessVerifier({cryptoImpl:f.crypto,fetchImpl:async url=>{calls++;assert.equal(url,f.env.ACCESS_TEAM_DOMAIN+'/cdn-cgi/access/certs');return Response.json({keys:[f.jwk]});}});
const headers=token=>new Headers({'cf-access-jwt-assertion':token,'oai-authenticated-user-id':'attacker','cf-access-authenticated-user-email':f.env.ACCESS_OWNER_EMAIL});
test('Access signature/issuer/audience/time/type/owner enforced; no email-header identity',async()=>{
 const valid=await f.token();assert.equal((await verify(headers(valid),f.env)).userId,'access:synthetic-owner');
 for(const claims of [{iss:'https://evil.test'},{aud:['wrong']},{exp:1},{iat:Math.floor(Date.now()/1000)+3600},{nbf:Math.floor(Date.now()/1000)+3600},{email:'other@example.test'},{type:'service'},{sub:''}]) { const token=await f.token(claims); await assert.rejects(()=>verify(headers(token),f.env)); }
 async function bad(c){await assert.rejects(()=>verify(headers(c),f.env));}
 await bad(valid.slice(0,-8)+'AAAAAAAA');await bad(await f.token({}, {alg:'none'}));await bad(await f.token({}, {kid:'unknown'}));
 await assert.rejects(()=>verify(new Headers({'oai-authenticated-user-id':'local_seedy','cf-access-authenticated-user-email':f.env.ACCESS_OWNER_EMAIL}),f.env));
 await assert.rejects(()=>verify(headers(valid),{...f.env,ACCESS_OWNER_SUB:'other'}));
 assert.equal(calls,1,'unknown kid fetches bounded');
});
test('gateway protects HTML, API, assets, previews and unsafe writes',async()=>{
 let dispatches=0;const gate=createAccessGateway({verify,appFetch:async(req,env,ctx,user)=>{dispatches++;assert.equal(req.headers.get('oai-authenticated-user-id'),null);assert.equal(user.userId,'access:synthetic-owner');return new Response('synthetic fixture');}});
 for(const path of ['/','/life','/api/projects','/favicon.svg','/_next/static/test.js','/v2-preview/archive']) assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+path),f.env)).status,403);
 assert.equal(dispatches,0);
 const jwt=await f.token(),h=headers(jwt);assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+'/life',{headers:h}),f.env)).status,200);
 assert.equal((await gate(new Request('https://version-trial.example.test/life',{headers:h}),f.env)).status,403);
 assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+'/api/projects',{method:'POST',headers:h}),f.env)).status,403);
 assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+'/',{headers:h}),{...f.env,NOTION_API_TOKEN:'synthetic-forbidden'})).status,503);
 assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+'/',{headers:h}),{})).status,503);
 assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+'/auth/logout',{headers:h}),f.env)).status,405);
 h.set('origin',f.env.PUBLIC_ORIGIN);const logout=await gate(new Request(f.env.PUBLIC_ORIGIN+'/auth/logout',{method:'POST',headers:h}),f.env);assert.equal(logout.status,303);assert.ok(logout.headers.get('location').startsWith(f.env.ACCESS_TEAM_DOMAIN+'/cdn-cgi/access/logout?'));
 assert.equal((await gate(new Request(f.env.PUBLIC_ORIGIN+'/auth/signed-out'),f.env)).status,200);
 assert.equal(dispatches,1);
});
test('unsafe return paths/configuration and JWKS failure fail closed',async()=>{
 for(const p of ['https://evil.test','//evil.test','/auth/logout','/\\evil.test']) assert.equal(safeReturnTo(p),'/');
 assert.equal(safeReturnTo('/life#projects'),'/life#projects');
 for(const patch of [{ACCESS_TEAM_DOMAIN:'https://evil.test'},{ACCESS_AUD:''},{PUBLIC_ORIGIN:'https://ok.test/path'},{ACCESS_OWNER_EMAIL:''}]) assert.throws(()=>accessConfig({...f.env,...patch}));
 const failed=createAccessVerifier({cryptoImpl:f.crypto,fetchImpl:async()=>{throw Error('fixture network failure');}});const token=await f.token();await assert.rejects(()=>failed(headers(token),f.env));
});

test('local auth timing records are not hosted Workers CPU evidence',async()=>{
 const token=await f.token(),h=headers(token);await verify(h,f.env);
 const cpu=process.cpuUsage(),start=performance.now();for(let i=0;i<100;i++)await verify(h,f.env);
 const used=process.cpuUsage(cpu);writeFileSync('.sites-runtime/cf-auth-performance.json',JSON.stringify({environment:'Node WebCrypto, warm public keys; not Workers CPU',samples:100,totalWallMs:performance.now()-start,processCpuMs:(used.user+used.system)/1000,hostedFreeCpuVerified:false},null,2)+'\n');
});
