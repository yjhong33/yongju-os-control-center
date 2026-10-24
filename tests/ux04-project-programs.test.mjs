import test from 'node:test';
import assert from 'node:assert/strict';
import {createProjectProgramApi,runProjectProgramSchedule} from '../lib/projects/program-api.mjs';
import {harness} from './notion-http-fixture.mjs';

test('program records are owner-scoped, official-source constrained, versioned, and dates require explicit confirmation',async()=>{
 const h=await harness();try{let user='u';const api=createProjectProgramApi({getUser:async()=>({userId:user}),getDb:()=>h.db(),now:()=>1792500000000});const call=async(method,path,body)=>{const r=await api(new Request('https://app.local/api/project-programs'+path,{method,headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}));return{status:r.status,data:await r.json()};};
  assert.equal((await call('POST','',{projectId:'project',title:'2027 예비창업패키지',targetYear:2027,sourceUrl:'https://kised.or.kr/'})).status,201);
  assert.equal((await call('POST','',{projectId:'project',title:'Bad',targetYear:2027,sourceUrl:'https://example.com/'})).status,400);
  const rows=(await call('GET','?projectId=project')).data.items;assert.equal(rows[0].status,'unverified');assert.equal(rows[0].datesConfirmed,0);
  const id=rows[0].id;assert.equal((await call('PATCH','/'+id,{expectedVersion:1,applicationOpensOn:'2027-02-01',applicationClosesOn:'2027-02-28',datesConfirmed:true})).status,200);
  assert.equal((await call('PATCH','/'+id,{expectedVersion:1,status:'open'})).status,409);
  assert.equal((await call('GET','?projectId=project')).data.items[0].applicationClosesOn,'2027-02-28');
  user='other';assert.equal((await call('GET','?projectId=project')).data.items.length,0);assert.equal((await call('PATCH','/'+id,{expectedVersion:2,status:'open'})).status,404);
 }finally{await h.close();}
});

test('scheduled source checks are bounded, change markers are not represented as verified announcements, deadline alerts are deduplicated',async()=>{
 const h=await harness();try{await h.db().prepare("INSERT INTO project_programs(user_id,id,project_id,title,target_year,source_url,application_closes_on,dates_confirmed,created_at,updated_at) VALUES('u','program001','project','Reference',2027,'https://kised.or.kr/','2026-10-22',1,1,1)").run();await h.db().prepare("INSERT INTO project_program_sources(user_id,id,program_id,source_url,state,failure_count) VALUES('u','source001','program001','https://kised.or.kr/','pending',0)").run();await h.db().prepare("INSERT INTO project_reminder_settings(user_id,timezone,weekly_check_enabled,deadline_offsets_json,updated_at) VALUES('u','Asia/Seoul',1,'[14,7,1]',1)").run();let calls=0;const result=await runProjectProgramSchedule({db:h.db(),now:Date.parse('2026-10-20T15:00:00Z'),fetchImpl:async(_url,init)=>{calls++;assert.equal(init.redirect,'manual');return new Response('official source snapshot',{headers:{etag:'"x1"'}});}});assert.equal(calls,1);assert.equal(result.source,'mock');assert.equal(result.checked,1);const alert=await h.db().prepare("SELECT event_type,state FROM project_program_events WHERE user_id='u'").all();assert.equal(alert.results.length,1);assert.equal(alert.results[0].event_type,'deadline_1d');await runProjectProgramSchedule({db:h.db(),now:Date.parse('2026-10-20T15:00:00Z'),fetchImpl:async()=>new Response('official source snapshot')});assert.equal((await h.db().prepare("SELECT count(*) n FROM project_program_events WHERE user_id='u'").first()).n,1);
 }finally{await h.close();}
});

test('daily deadline schedule does not fetch official sources',async()=>{
 const h=await harness();try{await h.db().prepare("INSERT INTO project_programs(user_id,id,project_id,title,target_year,source_url,application_closes_on,dates_confirmed,created_at,updated_at) VALUES('u','program001','project','Reference',2027,'https://kised.or.kr/','2026-10-22',1,1,1)").run();await h.db().prepare("INSERT INTO project_program_sources(user_id,id,program_id,source_url,state,failure_count) VALUES('u','source001','program001','https://kised.or.kr/','pending',0)").run();await h.db().prepare("INSERT INTO project_reminder_settings(user_id,timezone,weekly_check_enabled,deadline_offsets_json,updated_at) VALUES('u','Asia/Seoul',1,'[14,7,1]',1)").run();let fetches=0;const result=await runProjectProgramSchedule({db:h.db(),now:Date.parse('2026-10-20T15:00:00Z'),includeSources:false,includeDeadlines:true,fetchImpl:async()=>{fetches++;throw Error('daily mode must not fetch');}});assert.equal(fetches,0);assert.equal(result.checked,0);assert.equal(result.source,'mock');assert.equal((await h.db().prepare("SELECT last_checked_at FROM project_program_sources WHERE user_id='u'").first()).last_checked_at,null);assert.equal((await h.db().prepare("SELECT count(*) AS n FROM project_program_events WHERE user_id='u'").first()).n,1);
 }finally{await h.close();}
});

test('weekly source checks process at most two due URLs and resume from the remaining sources',async()=>{
 const h=await harness();try{
  await h.db().prepare("INSERT INTO project_programs(user_id,id,project_id,title,target_year,source_url,created_at,updated_at) VALUES('u','program001','project','Reference',2027,'https://kised.or.kr/',1,1)").run();
  for(let i=1;i<=5;i++)await h.db().prepare("INSERT INTO project_program_sources(user_id,id,program_id,source_url,state,failure_count) VALUES('u',?,?,?,'pending',0)").bind(`source00${i}`,'program001',`https://kised.or.kr/source-${i}`).run();
  await h.db().prepare("INSERT INTO project_reminder_settings(user_id,timezone,weekly_check_enabled,deadline_offsets_json,updated_at) VALUES('u','Asia/Seoul',1,'[14,7,1]',1)").run();
  let calls=0;const fetchImpl=async()=>{calls++;return new Response('official source snapshot');};
  const first=await runProjectProgramSchedule({db:h.db(),now:Date.parse('2026-10-20T15:00:00Z'),includeDeadlines:false,fetchImpl});
  assert.equal(calls,2);assert.equal(first.checked,2);
  const checked=await h.db().prepare("SELECT count(*) AS n FROM project_program_sources WHERE user_id='u' AND last_checked_at IS NOT NULL").first();assert.equal(checked.n,2);
  const second=await runProjectProgramSchedule({db:h.db(),now:Date.parse('2026-10-27T15:00:00Z'),includeDeadlines:false,fetchImpl});
  assert.equal(calls,4);assert.equal(second.checked,2);
 }finally{await h.close();}
});

test('changed sources save one alert; failed source status survives daily and no-op runs',async()=>{
 const h=await harness();try{
 await h.db().prepare("INSERT INTO project_programs(user_id,id,project_id,title,target_year,source_url,created_at,updated_at) VALUES('u','p','project','Source',2027,'https://kised.or.kr/',1,1)").run();
 await h.db().prepare("INSERT INTO project_program_sources(user_id,id,program_id,source_url,state,failure_count,content_hash) VALUES('u','s','p','https://kised.or.kr/','ok',0,'old')").run();
 let stamp=1792500000000;
 const success=await runProjectProgramSchedule({db:h.db(),now:stamp,includeDeadlines:false,fetchImpl:async()=>new Response('changed source')});assert.equal(success.checked,1);assert.equal(success.failed,0);
 assert.equal((await h.db().prepare("SELECT count(*) n FROM project_program_events WHERE event_type='source_changed'").first()).n,1);
 stamp+=8*86400000;await runProjectProgramSchedule({db:h.db(),now:stamp,includeDeadlines:false,fetchImpl:async()=>new Response('failed',{status:503})});
 const before=await h.db().prepare("SELECT * FROM project_reminder_settings WHERE user_id='u'").first();assert.equal(before.last_failure_code,'source_unavailable');
 await runProjectProgramSchedule({db:h.db(),now:stamp+1000,includeSources:false});
 await runProjectProgramSchedule({db:h.db(),now:stamp+2000,includeDeadlines:false});
 const after=await h.db().prepare("SELECT * FROM project_reminder_settings WHERE user_id='u'").first();assert.deepEqual(after,before);
 }finally{await h.close();}
});

test('existing official references register idempotently only for the owned patent profile; never invent dates',async()=>{
 const h=await harness();try{let user='u';const api=createProjectProgramApi({getUser:async()=>({userId:user}),getDb:()=>h.db()});const call=()=>api(new Request('https://app.local/api/project-programs/register-references',{method:'POST',headers:{origin:'https://app.local','content-type':'application/json'},body:JSON.stringify({projectId:'project'})}));
 assert.equal((await call()).status,404);await h.db().prepare("INSERT INTO project_workspace_profiles(user_id,project_id,workspace_kind,version,updated_at) VALUES('u','project','patent',1,'t')").run();
 const first=await call();assert.equal(first.status,200);assert.equal((await first.json()).items.length,3);assert.equal((await call()).status,200);assert.equal((await h.db().prepare('SELECT count(*) n FROM project_programs').first()).n,3);assert.equal((await h.db().prepare('SELECT count(*) n FROM project_programs WHERE dates_confirmed=1 OR application_closes_on IS NOT NULL').first()).n,0);
 user='other';assert.equal((await call()).status,404);user='u';await h.db().prepare("UPDATE project_programs SET application_closes_on='2026-10-22',dates_confirmed=1 WHERE user_id='u'").run();await h.db().prepare("UPDATE life_projects SET archived_at='t' WHERE id='project'").run();const stopped=await runProjectProgramSchedule({db:h.db(),now:Date.parse('2026-10-20T15:00:00Z'),fetchImpl:async()=>{throw Error('archived project must not fetch');}});assert.equal(stopped.checked,0);assert.equal(stopped.failed,0);assert.equal((await h.db().prepare('SELECT count(*) n FROM project_program_sources').first()).n,3);assert.equal((await h.db().prepare('SELECT count(*) n FROM project_program_events').first()).n,0);
 }finally{await h.close();}
});
