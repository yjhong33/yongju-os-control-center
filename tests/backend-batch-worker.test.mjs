import test from 'node:test';
import assert from 'node:assert/strict';
import {EncryptJWT,jwtDecrypt,base64url} from 'jose';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {SESSION_COOKIE} from '../lib/oidc/auth.mjs';

test('integrated built Worker keeps new APIs authenticated/owner-scoped, local-only and renews one session cookie',async()=>{
 let providers=0;
 const h=await oidcWorkerFixture({outbound:async url=>{if(/open-meteo|\/calendar\/v3|\/gmail\/v1/.test(url)){providers++;throw Error('provider forbidden');}return null;}});
 try{
  for(const path of ['/api/home/bootstrap','/api/calendar/checks?from=2026-11-01&to=2026-11-30','/api/weather/daily?from=2026-11-01&to=2026-11-02','/api/life/30days/projects/foreign/reflections'])assert.equal((await h.fetch(path)).status,401);
  const login=await h.login();assert.equal(login.status,303);assert.match(login.headers.getSetCookie().find(s=>s.startsWith(SESSION_COOKIE+'=')),/Max-Age=1800/);
  const put=await h.fetch('/api/calendar/checks',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({date:'2026-11-20',calendarId:'primary',eventId:'fixture-event',done:true,clientMutationId:crypto.randomUUID()})});assert.equal(put.status,200);
  const checks=await(await h.fetch('/api/calendar/checks?from=2026-11-01&to=2026-11-30')).json();assert.equal(checks.checks.length,1);
  const missing=await h.fetch('/api/weather/daily?from=2026-11-01&to=2026-11-02');assert.equal(missing.status,404);assert.equal((await missing.json()).code,'weather_location_missing');
  const seeded=await h.fetch('/api/life/personal-os/bootstrap',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientMutationId:crypto.randomUUID()})});assert.equal(seeded.status,200);const {projectId}=await seeded.json();
  const refs=await h.fetch(`/api/life/30days/projects/${projectId}/reflections`);assert.equal(refs.status,200);assert.deepEqual(await refs.json(),{reflections:[]});
  const day=await h.fetch(`/api/life/30days/projects/${projectId}/day?date=2026-11-09&historyDays=7`);assert.equal(day.status,200);assert.ok((await day.json()).history.every(row=>row.days.length===7));
  const bundle=await h.fetch('/api/home/bootstrap?date=2026-11-09');assert.equal(bundle.status,200);assert.deepEqual((await bundle.json()).errors,{});
  const master=await crypto.subtle.importKey('raw',base64url.decode(h.env.OIDC_SESSION_KEY),'HKDF',false,['deriveBits']);
  const key=new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode('YONGJU OIDC v1'),info:new TextEncoder().encode('session')},master,256));
  const now=Math.floor(Date.now()/1000),authAt=now-2000;
  const value=await new EncryptJWT({sub:'synthetic-google-owner',email:h.env.OIDC_OWNER_EMAIL,provider:'https://accounts.google.com',auth_at:authAt}).setProtectedHeader({alg:'dir',enc:'A256GCM',typ:'JWT'}).setIssuer(h.env.PUBLIC_ORIGIN).setAudience(h.env.GOOGLE_OIDC_CLIENT_ID+':session').setIssuedAt(now-1000).setExpirationTime(now+800).encrypt(key);
  const refreshed=await h.fetch('/api/calendar/checks?from=2026-11-01&to=2026-11-30',{headers:{cookie:SESSION_COOKIE+'='+value}});
  assert.equal(refreshed.status,200);assert.equal(refreshed.headers.getSetCookie().length,1);
  const token=refreshed.headers.getSetCookie()[0].split(';')[0].slice(SESSION_COOKIE.length+1);
  const claims=(await jwtDecrypt(token,key)).payload;assert.equal(claims.auth_at,authAt);assert.equal(claims.exp-claims.iat,1800);
  assert.equal((await h.fetch('/_next/static/missing.js',{headers:{cookie:SESSION_COOKIE+'='+value}})).headers.get('set-cookie'),null);
  assert.equal(providers,0);
 }finally{await h.close();}
});
