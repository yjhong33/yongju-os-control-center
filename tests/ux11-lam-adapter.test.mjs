import test from 'node:test';
import assert from 'node:assert/strict';
import {createLamJournalSource,LamJournalApiError,newLamJournalClientId} from '../lib/integrations/lam-journal.mjs';
test('LAM HTTP adapter preserves raw fields, stable draft key and server revision in the existing owner routes',async()=>{
 const calls=[],source=createLamJournalSource({fetchImpl:async(url,opts)=>{calls.push({url,opts});return Response.json({ok:true,entry:{id:'e',version:'actual-server-version',answer:'한국어 원문'}});}}),clientId=newLamJournalClientId();
 await source.list('project/1','2026-10-22');await source.get('entry/1','project/1');await source.create({clientId,projectId:'project/1',studyDate:'2026-10-22',topic:'주제',answer:'답변\n\n원문'});await source.create({clientId,projectId:'project/1',studyDate:'2026-10-22',topic:'주제',answer:'답변\n\n원문'});await source.update('entry/1','actual-server-version',{answer:'수정한 답변'},'project/1');
 assert.equal(calls[0].url,'/api/lam-journal?projectId=project%2F1&date=2026-10-22');assert.equal(calls[1].url,'/api/lam-journal/entry%2F1?projectId=project%2F1');assert.equal(calls[2].opts.body,calls[3].opts.body);assert.equal(JSON.parse(calls[2].opts.body).answer,'답변\n\n원문');assert.deepEqual(JSON.parse(calls[4].opts.body),{answer:'수정한 답변',expectedVersion:'actual-server-version',projectId:'project/1'});for(const c of calls){assert.equal(c.opts.credentials,'same-origin');assert.equal(c.opts.cache,'no-store');assert.equal(c.opts.redirect,'error');}
});
test('LAM adapter reports stale, auth and non-JSON failures without invented success or revisions',async()=>{
 for(const [status,body,code] of [[409,{ok:false,code:'version_conflict',error:'This record changed.'},'version_conflict'],[401,{ok:false,code:'unauthenticated'},'unauthenticated'],[503,null,'request_failed']]){
  const source=createLamJournalSource({fetchImpl:async()=>body?Response.json(body,{status}):new Response('<html>unavailable</html>',{status})});
  await assert.rejects(source.update('e','server-version',{answer:'입력 유지'}),e=>e instanceof LamJournalApiError&&e.status===status&&e.code===code);
 }
});

test('new LAM create adapter requires a caller-stable draft key before any HTTP request',()=>{let calls=0;const source=createLamJournalSource({fetchImpl:()=>{calls++;throw Error('unexpected');}});assert.throws(()=>source.create({studyDate:'2026-10-22',topic:'주제',answer:'답변'}),e=>e.code==='invalid_contract');assert.equal(calls,0);});
