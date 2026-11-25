import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './notion-http-fixture.mjs';
import {handlePersonalOsRequest} from '../lib/personal-os/http.mjs';
import {createProjectExecutionApi} from '../lib/life/project-execution-api.mjs';
const instant=Date.parse('2026-11-25T03:00:00Z');
function measured(raw,onRead,queries) {
 const originals=new WeakMap();
 const observe=r=>{onRead(r.meta?.rows_read??0);return r;};
 const wrap=(sql,args=[])=>{
  const prepared=raw.prepare(sql).bind(...args);
  const s={bind:(...v)=>wrap(sql,v),all:async()=>{queries.push({sql,args});return observe(await prepared.all());},first:async()=>{queries.push({sql,args});return observe(await prepared.all()).results[0]??null;},run:async()=>observe(await prepared.run())};
  originals.set(s,{prepared,sql,args});return s;
 };
 return {prepare:sql=>wrap(sql),async batch(statements){const data=statements.map(s=>originals.get(s));queries.push(...data.map(({sql,args})=>({sql,args})));const results=await raw.batch(data.map(s=>s.prepared));results.forEach(observe);return results;}};
}
test('new daily/project reads use owner/date indexes and do not grow with unrelated owners or ended challenges',async t=>{
 const h=await harness();t.after(()=>h.close());const raw=h.db();
 const req=(path,body)=>new Request('https://app.local/api/'+path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
 const personal=(request,db=raw)=>handlePersonalOsRequest(request,{getUser:()=>({userId:'u'}),db,now:()=>new Date(instant)});
 let challengeId;
 for(const title of ['One','Two']){const r=await personal(req('life/30days/projects',{title,start:'2026-11-25',end:'2026-12-24',items:[{label:'Water'}],clientMutationId:crypto.randomUUID()}));assert.equal(r.status,200);challengeId=(await r.json()).challenge.id;}
 await raw.prepare("INSERT INTO calendar_connection(user_id,token_enc,scopes,state,generation,source,last_success_at) VALUES('u','synthetic','read','connected',1,'google_remote',?)").bind(instant).run();
 await raw.prepare("INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES('u','current-event',?,1,1,'google_remote')").bind(JSON.stringify({id:'current-event',summary:'[fixture] Current event',start:{date:'2026-11-25'},end:{date:'2026-11-26'}})).run();
 await raw.prepare("INSERT INTO project_milestones VALUES('u','milestone','project','Milestone',NULL,NULL,0,1)").run();
 await raw.prepare("INSERT INTO project_weekly_reviews VALUES('u','project','2026-11-23','Summary','[\"One\",\"Two\",\"Three\"]',1)").run();
 const requestPaths=[`life/30days/projects/${challengeId}/day?date=2026-11-25`,'life/30days/today','projects/project/milestones','projects/project/reviews/2026-11-23','projects/project/events?from=2026-11-25&to=2026-11-26'];
 const read=async path=>{
  let rows=0;const queries=[],db=measured(raw,n=>rows+=n,queries);
  const response=path.startsWith('life/')?await personal(req(path),db):await createProjectExecutionApi({getUser:()=>({userId:'u'}),getDb:()=>db,now:()=>instant})(req(path));
  assert.equal(response.status,200);return {body:await response.json(),rows,queries};
 };
 const before=await Promise.all(requestPaths.map(read));
 for(let start=0;start<2000;start+=100) {
  const statements=[];
  for(let i=start;i<start+100;i++) {
   statements.push(raw.prepare("INSERT INTO life_projects(id,user_id,title,status,kind,period_start,period_end,created_at,updated_at) VALUES(?,?,'Unrelated',?,'habit','2026-10-01',?,'1','1')").bind('old-'+i,i%2?'u':'other',i%4===3?'paused':'active',i%4===3?'2026-12-24':'2026-10-31'));
   if(i%4===3)statements.push(
    raw.prepare("INSERT INTO personal_os_day_items(user_id,id,project_id,label,sort_order,created_at) VALUES('u',?,?,'Unrelated',0,'2026-10-01T00:00:00Z')").bind('old-item-'+i,'old-'+i),
    raw.prepare("INSERT INTO personal_os_day_item_schedules VALUES('u',?,'2026-10-01',127,'1')").bind('old-item-'+i),
    raw.prepare("INSERT INTO personal_os_day_checks VALUES('u',?,'2026-11-25','1')").bind('old-item-'+i));
   statements.push(raw.prepare("INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(?,?,?,1,1,'google_remote')").bind(i%2?'u':'other','event-'+i,JSON.stringify({id:'event-'+i,summary:'Unrelated',start:{date:'2027-01-01'},end:{date:'2027-01-02'}})));
  }
  await raw.batch(statements);
 }
 const metrics=[];
 for(const [i,path] of requestPaths.entries()) {
  const after=await read(path);assert.deepEqual(after.body,before[i].body);
  assert.ok(after.rows<=before[i].rows+8,`${path}: ${before[i].rows} -> ${after.rows}`);assert.ok(after.rows<100);
  metrics.push({path,before:before[i].rows,after:after.rows});
  for(const {sql,args} of after.queries) {
   if(!sql.startsWith('SELECT'))continue;
   const plan=(await raw.prepare('EXPLAIN QUERY PLAN '+sql).bind(...args).all()).results.map(r=>r.detail).join('\n');
   if(sql.includes('CROSS JOIN personal_os_day_checks')||sql.includes('CROSS JOIN personal_os_day_item_schedules'))assert.match(plan,/personal_os_day_items_project_archived_idx/);
   if(sql.includes('FROM calendar_events WHERE'))assert.match(plan,/calendar_events_owner_range_idx/);
   if(sql.includes('CROSS JOIN personal_os_day_items'))assert.match(plan,/life_projects_habit_active_idx/);
   assert.doesNotMatch(plan,/SCAN (?:calendar_events|life_projects|project_milestones|project_weekly_reviews)(?:\n|$)/);
  }
 }
 console.log(JSON.stringify(metrics));
});
