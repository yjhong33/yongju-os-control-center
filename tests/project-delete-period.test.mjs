import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './notion-http-fixture.mjs';
import {createProjectExecutionApi} from '../lib/life/project-execution-api.mjs';
import {createLifeDataStore} from '../lib/life/life-data-store.mjs';

test('project trash is owner scoped, CAS protected, preserves records and archive state, and expires at exactly 30 days',async t=>{
 const h=await harness();t.after(()=>h.close());let user={userId:'u'},clock=Date.parse('2026-11-26T01:00:00Z');
 const api=createProjectExecutionApi({getUser:async()=>user,getDb:h.db,now:()=>clock});
 const call=async(path='',method='GET',body,headers={})=>{const r=await api(new Request('https://app.local/api/projects'+path,{method,headers:{'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})}));return {status:r.status,...await r.json()};};
 const db=h.db();await db.prepare("UPDATE life_projects SET archived_at='2026-11-25',created_at='2026-11-25T16:00:00Z' WHERE id='project'").run();
 await db.prepare("INSERT INTO life_journal_entries(id,user_id,title,body,occurred_at,source_type,created_at,project_id) VALUES('note','u','keep','original','2026-11-26','user_entry','now','project')").run();
 const initial=(await call('/project')).item;assert.equal(initial.periodStart,'2026-11-26');
 assert.equal((await call('/project','DELETE',{expectedVersion:initial.version},{origin:'https://evil.test'})).status,403);
 assert.equal((await call('/project','DELETE',{expectedVersion:'stale'})).status,409);
 user={userId:'other'};assert.equal((await call('/project','DELETE',{expectedVersion:initial.version})).status,404);user={userId:'u'};
 const deleted=await call('/project','DELETE',{expectedVersion:initial.version});assert.equal(deleted.status,200);
 assert.equal((await call('/project')).status,404);assert.equal((await call('/project/milestones')).status,404);
 assert.equal((await call('/project','PATCH',{expectedVersion:deleted.version,title:'hidden'})).status,400);
 assert.deepEqual((await call()).items,[]);
 const trash=await call('?status=deleted');assert.equal(trash.items.length,1);assert.equal(trash.items[0].deletedAt,deleted.deletedAt);
 assert.equal((await createLifeDataStore(db).listByUser('u')).projects.length,0);
 assert.equal((await db.prepare("SELECT body FROM life_journal_entries WHERE id='note'").first()).body,'original');
 assert.equal((await call('/project','PATCH',{expectedVersion:initial.version,deleted:false})).status,409);
 const restored=await call('/project','PATCH',{expectedVersion:deleted.version,deleted:false});assert.equal(restored.status,200);assert.equal(restored.item.archivedAt,'2026-11-25');
 const again=await call('/project','DELETE',{expectedVersion:restored.item.version});clock+=30*86400000;
 assert.equal((await call('/project','PATCH',{expectedVersion:again.version,deleted:false})).code,'restore_expired');
 user=null;assert.equal((await call('?status=deleted')).status,401);
});

test('goal period supports null and KST fallback, validates both boundaries, rejects habit edits and does not dispatch',async t=>{
 const h=await harness();t.after(()=>h.close());const db=h.db(),clock=Date.parse('2026-11-26T03:00:00Z');
 await db.prepare("UPDATE life_projects SET created_at='2026-11-25T16:00:00Z' WHERE id='project'").run();
 const api=createProjectExecutionApi({getUser:async()=>({userId:'u'}),getDb:()=>db,now:()=>clock});
 const call=async(body)=>{const r=await api(new Request('https://app.local/api/projects/project',{method:body?'PATCH':'GET',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})}));return {status:r.status,...await r.json()};};
 let current=await call();assert.equal(current.item.periodStart,'2026-11-26');
 for(const patch of [{periodStart:'2026-02-30'},{periodStart:'2026-12-02',targetDate:'2026-12-01'},{periodStart:3}])assert.equal((await call({expectedVersion:current.item.version,...patch})).code,'invalid_contract');
 current=await call({expectedVersion:current.item.version,periodStart:'2026-11-20',targetDate:'2026-12-01'});assert.equal(current.status,200);assert.equal(current.item.periodStart,'2026-11-20');
 assert.equal((await call({expectedVersion:current.item.version,targetDate:'2026-11-19'})).status,400);
 current=await call({expectedVersion:current.item.version,periodStart:null});assert.equal(current.item.periodStart,'2026-11-26');assert.equal(current.dispatched,0);
 await db.prepare("UPDATE life_projects SET kind='habit' WHERE id='project'").run();assert.equal((await call({expectedVersion:current.item.version,periodStart:'2026-11-20'})).code,'invalid_contract');
 assert.deepEqual(h.stats(),{reads:0,patches:0});
});

test('deleted habits disappear from Home and every project-scoped read while journal data survives',async t=>{
 const h=await harness();t.after(()=>h.close());const db=h.db();
 const {handlePersonalOsRequest}=await import('../lib/personal-os/http.mjs');
 const {createSearchStore}=await import('../lib/search/search-store.mjs');
 const now=()=>new Date('2026-11-26T03:00:00Z'),getUser=async()=>({userId:'u'});
 const req=(path,method='GET',body)=>new Request('https://app.local/api/'+path,{method,...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const personal=async(path,method='GET',body)=>handlePersonalOsRequest(req(path,method,body),{db,getUser,now});
 const r=await personal('life/30days/projects','POST',{clientMutationId:crypto.randomUUID(),title:'Hidden challenge',why:'keep',start:'2026-11-26',end:'2026-12-25',items:[{label:'Water'}]});
 const created=await r.json();assert.equal(r.status,200,JSON.stringify(created));const pid=created.challenge.id;
 const api=createProjectExecutionApi({getUser,getDb:()=>db,now:()=>now().getTime()});const before=await (await api(req('projects/'+pid))).json();
 assert.equal((await (await personal('life/30days/today')).json()).challenges.some(p=>p.id===pid),true);
 assert.equal((await api(req('projects/'+pid,'DELETE',{expectedVersion:before.item.version}))).status,200);
 assert.equal((await (await personal('life/30days/today')).json()).challenges.some(p=>p.id===pid),false);
 assert.equal((await personal('life/30days/projects/'+pid)).status,404);
 assert.equal((await personal('life/30days/items/'+created.items[0].id+'/checks/2026-11-26','PUT',{clientMutationId:crypto.randomUUID(),done:true})).status,404);
 const search=await createSearchStore(db).search('u','Hidden challenge');assert.equal(search.results.some(r=>r.type==='project'),false);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
});

test('0037 preserves populated project and record rows and passes integrity and FK checks', async t=>{
 const {DatabaseSync}=await import('node:sqlite');const {readFileSync}=await import('node:fs');const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
 for(const e of journal.entries.filter(e=>e.idx<37))db.exec(readFileSync(new URL('../drizzle/'+e.tag+'.sql',import.meta.url),'utf8'));
 db.exec("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('p','u','Preserved','active','2026-11-26','original'); INSERT INTO life_journal_entries(id,user_id,title,body,occurred_at,source_type,created_at,project_id) VALUES('n','u','Note','untouched','2026-11-26','user_entry','now','p');");
 const before=db.prepare('SELECT * FROM life_projects').get(),note=db.prepare('SELECT * FROM life_journal_entries').get();
 db.exec(readFileSync(new URL('../drizzle/0037_project_delete.sql',import.meta.url),'utf8'));
 const {deleted_at,...rest}=db.prepare('SELECT * FROM life_projects').get();assert.equal(deleted_at,null);assert.deepEqual(rest,{...before});assert.deepEqual(db.prepare('SELECT * FROM life_journal_entries').get(),note);
 assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});

test('concurrent delete and edit have one CAS winner and a deleted row cannot be edited', async t=>{
 const h=await harness();t.after(()=>h.close());const db=h.db(),api=createProjectExecutionApi({getUser:async()=>({userId:'u'}),getDb:()=>db,now:()=>Date.parse('2026-11-26T03:00:00Z')});
 const req=(method,body)=>new Request('https://app.local/api/projects/project',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const responses=await Promise.all([api(req('DELETE',{expectedVersion:'1'})),api(req('PATCH',{expectedVersion:'1',title:'Changed'}))]);
 assert.equal(responses.filter(r=>r.status===200).length,1);
 const stored=await db.prepare("SELECT title,deleted_at,updated_at FROM life_projects WHERE id='project'").first();
 if(stored.deleted_at){assert.equal(stored.title,'fixture');assert.equal((await api(req('PATCH',{expectedVersion:stored.updated_at,title:'Cannot change'}))).status,400);}else assert.equal(stored.title,'Changed');
});
