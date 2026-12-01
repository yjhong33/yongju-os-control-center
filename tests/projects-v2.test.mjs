import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './notion-http-fixture.mjs';
import {handlePersonalOsRequest} from '../lib/personal-os/http.mjs';
import {createProjectExecutionApi} from '../lib/life/project-execution-api.mjs';
import {createLifeApi} from '../lib/life/life-api.mjs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {readFileSync} from 'node:fs';
const instant=Date.parse('2026-11-25T03:00:00Z');
const mutation=a=>({...a,clientMutationId:crypto.randomUUID()});
const seed={title:'Morning',why:'A calmer day',start:'2026-11-25',end:'2026-12-24',items:[{label:'Water',weekdays:127},{label:'Walk',weekdays:96}]};
async function fixture(t) {
 const h=await harness();t.after(()=>h.close());let user={userId:'u'},override=null;
 const deps={getUser:async()=>user,getDb:()=>override??h.db(),now:()=>instant};
 const call=async(path,method='GET',body,headers={})=>{
  const req=new Request('https://app.local/api/'+path,{method,headers:{...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const response=path.startsWith('life/30days')||path==='life/personal-os/bootstrap'||path.startsWith('life/projects/')?await handlePersonalOsRequest(req,{getUser:deps.getUser,db:override??h.db(),now:()=>new Date(instant)}):path==='life'?await createLifeApi(deps)(req):await createProjectExecutionApi(deps)(req);
  return {status:response.status,body:await response.json()};
 };
 return {h,call,setDb:db=>override=db,setUser:id=>{user=id?{userId:id}:null;},async goal(title='Goal'){const r=await call('life','POST',{type:'project',title,status:'active'});assert.equal(r.status,201);return r.body.item.id;}};
}

test('two challenges create atomically, replay once, share Home and keep checks/period/why/legacy responses separate',async t=>{
 const f=await fixture(t),legacy=await f.call('life/personal-os/bootstrap','POST',mutation({}));assert.equal(legacy.status,200);
 const beforeActive=await f.call('life/30days/active');
 const create=mutation(seed),[a,replay]=await Promise.all([f.call('life/30days/projects','POST',create),f.call('life/30days/projects','POST',create)]);
 assert.equal(a.status,200,JSON.stringify(a));assert.deepEqual(a,replay);
 const b=await f.call('life/30days/projects','POST',mutation({...seed,title:'Evening'}));assert.equal(b.status,200);
 const aid=a.body.challenge.id,bid=b.body.challenge.id,ai=a.body.items[0].id,bi=b.body.items[0].id;
 assert.notEqual(ai,bi);assert.deepEqual(await f.call('life/30days/active'),beforeActive);
 let today=await f.call('life/30days/today');assert.equal(today.status,200);assert.equal(today.body.challenges.length,3);
 assert.equal(today.body.items.filter(i=>[aid,bid].includes(i.challengeId)).length,2,'weekend-only Walk is not scheduled Wednesday');
 assert.equal((await f.call(`life/30days/items/${ai}/checks/2026-11-25`,'PUT',mutation({done:true,challengeId:bid}))).status,422);
 const check=mutation({done:true});assert.equal((await f.call(`life/30days/items/${ai}/checks/2026-11-25`,'PUT',check)).status,200);
 assert.equal((await f.call(`life/30days/items/${ai}/checks/2026-11-25`,'PUT',check)).status,200);
 today=await f.call('life/30days/today');assert.equal(today.body.items.find(i=>i.id===ai).done,true);assert.equal(today.body.items.find(i=>i.id===bi).done,false);
 assert.equal((await f.call(`life/30days/projects/${aid}/day?date=2026-11-25`)).body.items[0].done,true);
 assert.equal((await f.call(`life/30days/projects/${bid}/day?date=2026-11-25`)).body.items[0].done,false);
 const p=(await f.call('projects/'+aid)).body.item;assert.equal(p.kind,'habit');assert.equal(p.why,seed.why);
 assert.equal((await f.call('projects/'+aid,'PATCH',{expectedVersion:p.version,why:'New reason'})).body.item.why,'New reason');
 assert.equal((await f.call('life/projects/'+aid,'PATCH',mutation({periodStart:'2026-11-25',periodEnd:'2027-01-01'}))).status,200);
 assert.equal((await f.call(`life/30days/projects/${aid}`)).body.challenge.end,'2027-01-01');
 assert.equal((await f.h.db().prepare('SELECT count(*) AS n FROM personal_os_day_checks WHERE user_id=? AND item_id=?').bind('u',ai).first()).n,1);
 f.setUser('other');assert.deepEqual((await f.call('life/30days/today')).body.items,[]);
 assert.equal((await f.call(`life/30days/projects/${aid}`)).status,404);
 assert.equal((await f.call(`life/30days/items/${ai}/checks/2026-11-25`,'PUT',mutation({done:true}))).status,404);
 f.setUser(null);assert.equal((await f.call('life/30days/today')).status,401);
});

test('challenge validation, failed transaction, origin and mutation idempotency preserve source/receipt boundaries',async t=>{
 const f=await fixture(t);
 for(const patch of [{why:1},{end:'2039-01-01'},{items:[{label:'same'},{label:'SAME'}]},{items:[{label:'x',weekdays:0}]},{start:'2026-02-30'},{owner:'other'}])assert.equal((await f.call('life/30days/projects','POST',mutation({...seed,...patch}))).status,422);
 assert.equal((await f.call('life/30days/projects','POST',mutation(seed),{origin:'https://evil.test'})).status,403);
 assert.equal((await f.call('life/30days/today?date=2026-11-24')).status,422);
 assert.equal((await f.h.db().prepare("SELECT count(*) AS n FROM life_projects WHERE kind='habit'").first()).n,0);
 const original=f.h.db().batch.bind(f.h.db());let failed=true;
 const raw=f.h.db();f.setDb(new Proxy(raw,{get(target,key){if(key==='batch')return async statements=>{if(failed){failed=false;return original([...statements.slice(0,3),raw.prepare("INSERT INTO personal_os_day_items(user_id,id,project_id,label,sort_order,created_at) VALUES(NULL,'fault','none','Fault',0,'1')"),...statements.slice(3)]);}return original(statements);};const value=target[key];return typeof value==='function'?value.bind(target):value;}}));
 const payload=mutation(seed);assert.equal((await f.call('life/30days/projects','POST',payload)).status,500);
 assert.equal((await f.h.db().prepare('SELECT count(*) AS n FROM personal_os_mutations').first()).n,0);
 assert.equal((await f.h.db().prepare("SELECT count(*) AS n FROM life_projects WHERE kind='habit'").first()).n,0);
 assert.equal((await f.call('life/30days/projects','POST',payload)).status,200);
});

test('goal milestones CRUD, parallel CAS, ownership, weekly review and targetDate null',async t=>{
 const f=await fixture(t),pid=await f.goal();let p=(await f.call('projects/'+pid)).body.item;
 assert.equal(p.kind,'goal');
 // Project creation uses the real clock; specify both period boundaries rather than letting this fixture expire.
 const invalid=await f.call('projects/'+pid,'PATCH',{expectedVersion:p.version,periodStart:'2026-11-25',targetDate:'2026-11-24'});assert.equal(invalid.status,400,'end before start is still rejected');
 let patch=await f.call('projects/'+pid,'PATCH',{expectedVersion:p.version,periodStart:'2026-11-25',targetDate:'2026-12-01'});assert.equal(patch.status,200,JSON.stringify(patch.body));
 patch=await f.call('projects/'+pid,'PATCH',{expectedVersion:patch.body.item.version,targetDate:null});assert.equal(patch.status,200);assert.equal(patch.body.item.targetDate,null);
 const base=`projects/${pid}/milestones`;const created=await f.call(base,'POST',{title:'Prototype',dueOn:null,position:2});assert.equal(created.status,200,JSON.stringify(created));const mid=created.body.item.id;
 const race=await Promise.all([f.call(base+'/'+mid,'PATCH',{expectedVersion:1,done:true}),f.call(base+'/'+mid,'PATCH',{expectedVersion:1,title:'Changed'})]);
 assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);assert.equal((await f.call(base)).body.items.length,1);
 const done=await f.call(base+'/'+mid,'PATCH',{expectedVersion:2,done:true,position:0,dueOn:'2026-12-01'});assert.equal(done.status,200);assert.ok(done.body.item.doneAt);
 const undone=await f.call(base+'/'+mid,'PATCH',{expectedVersion:3,done:false});assert.equal(undone.body.item.doneAt,null);
 assert.equal((await f.call(base+'/'+mid,'DELETE',{expectedVersion:3})).status,409);
 assert.equal((await f.call(base+'/'+mid,'DELETE',{expectedVersion:4})).status,200);
 const habit=(await f.call('life/30days/projects','POST',mutation(seed))).body.challenge.id;assert.equal((await f.call(`projects/${habit}/milestones`)).status,409);
 const review=`projects/${habit}/reviews/2026-11-23`,body={expectedVersion:0,completedSummary:'Done four times',nextActions:['One','Two','Three']};
 assert.equal((await f.call(review)).body.item,null);assert.equal((await f.call(review,'PUT',{...body,nextActions:['One']})).status,400);
 assert.equal((await f.call(review,'PUT',body)).body.item.version,1);assert.equal((await f.call(review,'PUT',body)).status,409);
 assert.deepEqual((await f.call(review)).body.item.nextActions,body.nextActions);
 assert.equal((await f.call(review,'PUT',{...body,expectedVersion:1,completedSummary:'Updated'})).body.item.version,2);
 assert.equal((await f.call(`projects/${habit}/reviews/2026-11-24`)).status,400);
 f.setUser('other');assert.equal((await f.call(base)).status,404);assert.equal((await f.call(review)).status,404);
});

test('event color ownership wins over tags; primary/current-generation cache, boundaries and mapping conflicts stay scoped',async t=>{
 const f=await fixture(t),a=await f.goal('Alpha'),b=await f.goal('Beta');
 assert.equal((await f.call(`projects/${a}/calendar-color`,'PUT',{expectedVersion:0,colorId:1})).status,200);
 assert.equal((await f.call(`projects/${b}/calendar-color`,'PUT',{expectedVersion:0,colorId:1})).body.code,'color_in_use');
 assert.equal((await f.call(`projects/${b}/calendar-color`,'PUT',{expectedVersion:0,colorId:2})).status,200);
 assert.equal((await f.call(`projects/${a}/calendar-color`,'PUT',{expectedVersion:0,colorId:3})).status,409);
 await f.h.db().prepare("INSERT INTO calendar_connection(user_id,token_enc,scopes,state,generation,source,last_success_at) VALUES('u','synthetic','https://www.googleapis.com/auth/calendar.events.owned.readonly','connected',1,'google_remote',?)").bind(instant).run();
 const add=async(id,summary,colorId,extra={},generation=1)=>f.h.db().prepare('INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(?,?,?,?,?,?)').bind('u',id,JSON.stringify({id,summary,colorId,start:{date:'2026-11-25'},end:{date:'2026-11-26'},...extra}),instant,generation,'google_remote').run();
 await add('color-a','No tag','1');await add('color-b','[Alpha] conflict','2');await add('tag-a','[Alpha] fallback',undefined);
 await add('other-calendar','[Alpha] outside',1,{__calendarId:'secondary'});await add('old-generation','[Alpha] old',1,{},2);
 await add('cancelled','[Alpha]',1,{status:'cancelled'});await add('next-day','[Alpha]',1,{start:{date:'2026-11-26'},end:{date:'2026-11-27'}});
 const path=id=>`projects/${id}/events?from=2026-11-25&to=2026-11-26`;
 const events=await f.call(path(a));assert.equal(events.status,200,JSON.stringify(events));assert.deepEqual(events.body.events.map(e=>e.id).sort(),['color-a','tag-a']);
 assert.equal(events.body.events.find(e=>e.id==='color-a').classification,'color');assert.equal(events.body.events.find(e=>e.id==='tag-a').classification,'title_tag');
 assert.deepEqual((await f.call(path(b))).body.events.map(e=>e.id),['color-b']);
 await f.goal('Alpha');assert.deepEqual((await f.call(path(a))).body.events.map(e=>e.id),['color-a'],'ambiguous duplicate title is not assigned');
 assert.equal((await f.call(path(a)+'&owner=other')).status,400);
 assert.equal((await f.call(`projects/${a}/calendar-color`,'PUT',{expectedVersion:1,colorId:3})).body.item.version,2);
 assert.equal((await f.call(`projects/${a}/calendar-color`,'DELETE',{expectedVersion:1})).status,409);
 assert.equal((await f.call(`projects/${a}/calendar-color`,'DELETE',{expectedVersion:2})).status,200);
 assert.equal((await f.call(`projects/${a}/calendar-color`)).body.item,null);
 f.setUser('other');assert.equal((await f.call(path(a))).status,404);
 const own=await f.goal('Other owner');assert.equal((await f.call(`projects/${own}/calendar-color`,'PUT',{expectedVersion:0,colorId:1})).status,200);
 f.setUser('u');await f.h.db().prepare("UPDATE calendar_connection SET failure='calendar_auth_expired' WHERE user_id='u'").run();
 assert.equal((await f.call(path(b))).body.state,'unavailable');assert.deepEqual((await f.call(path(b))).body.events,[]);
});

test('additive migration preserves legacy values/checks and classifies kind without rewriting the ledger',async t=>{
 const {sqlite,binding}=createMigratedD1();t.after(()=>sqlite.close());const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
 for(const e of journal.entries.filter(e=>e.idx>0&&e.idx<36))applySqlFile(sqlite,new URL('../drizzle/'+e.tag+'.sql',import.meta.url));
 sqlite.exec("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at,period_start,period_end) VALUES('experiment-legacy','u','Old name','active','1','1','2026-11-01','2026-12-01'); INSERT INTO personal_os_day_items(user_id,id,project_id,label,sort_order,created_at) VALUES('u','item','experiment-legacy','Water',0,'1'); INSERT INTO personal_os_day_checks VALUES('u','item','2026-11-24','original');");
 const {createLifeDataStore}=await import('../lib/life/life-data-store.mjs');
 const legacyRead=await createLifeDataStore(binding).listByUser('u');assert.equal(legacyRead.projects[0].title,'Old name');assert.equal(legacyRead.projects[0].kind,'habit');
 const project=sqlite.prepare('SELECT * FROM life_projects').get(),check=sqlite.prepare('SELECT * FROM personal_os_day_checks').get();
 applySqlFile(sqlite,new URL('../drizzle/0036_projects_v2.sql',import.meta.url));
 const {kind,why,...preserved}=sqlite.prepare('SELECT * FROM life_projects').get();assert.deepEqual(preserved,{...project});assert.equal(kind,'habit');assert.equal(why,null);assert.deepEqual(sqlite.prepare('SELECT * FROM personal_os_day_checks').get(),check);
 assert.equal(sqlite.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
 assert.throws(()=>sqlite.exec("UPDATE life_projects SET kind='bad'"),/CHECK/);
});


test('existing account JSON backup/import retains new project records and multi-challenge checks without credentials/caches',async t=>{
 const f=await fixture(t),pid=await f.goal('Backup goal');
 const a=await f.call('life/30days/projects','POST',mutation(seed)),habit=a.body.challenge.id,itemId=a.body.items[0].id;
 await f.call(`life/30days/items/${itemId}/checks/2026-11-25`,'PUT',mutation({done:true}));
 await f.call(`projects/${pid}/milestones`,'POST',{title:'Backup milestone',dueOn:null,position:0});
 await f.call(`projects/${pid}/calendar-color`,'PUT',{expectedVersion:0,colorId:5});
 await f.call(`projects/${habit}/reviews/2026-11-23`,'PUT',{expectedVersion:0,completedSummary:'Saved summary',nextActions:['One','Two','Three']});
 const {buildPersonalRecordsExport}=await import('../lib/records/personal-export.mjs');
 const {importRecords}=await import('../lib/records/personal-import.mjs');
 const archive=JSON.parse((await buildPersonalRecordsExport(f.h.db(),'u',{now:()=>new Date(instant)})).body);
 assert.equal(archive.format,'yongju-os-personal-records/v2');assert.equal(archive.records.project_milestones.length,1);assert.equal(archive.records.project_calendar_colors.length,1);assert.equal(archive.records.project_weekly_reviews.length,1);
 assert.equal(archive.records.projects.find(p=>p.id===habit).why,seed.why);assert.equal(archive.records.projects.find(p=>p.id===habit).kind,'habit');
 assert.equal(archive.records.calendar_events,undefined);assert.equal(archive.records.calendar_connection,undefined);
 const target=await harness();t.after(()=>target.close());await importRecords(target.db(),'u',archive);
 for(const table of ['project_milestones','project_calendar_colors','project_weekly_reviews','personal_os_day_checks']) {
  assert.deepEqual((await target.db().prepare('SELECT * FROM '+table+" WHERE user_id='u'").all()).results,(await f.h.db().prepare('SELECT * FROM '+table+" WHERE user_id='u'").all()).results);
 }
 assert.equal((await target.db().prepare('SELECT why FROM life_projects WHERE user_id=? AND id=?').bind('u',habit).first()).why,seed.why);
});
