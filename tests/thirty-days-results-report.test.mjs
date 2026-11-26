import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {handlePersonalOsRequest} from '../lib/personal-os/http.mjs';
import {computeThirtyDayInsights,coverageDates,mergeDayViews} from '../lib/personal-os/thirty-days-insights.mjs';
function fixture(t){
 const {sqlite,binding}=createMigratedD1();t.after(()=>sqlite.close());
 for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>/^(?!0000)\d{4}.*\.sql$/.test(f)).sort())applySqlFile(sqlite,new URL('../drizzle/'+f,import.meta.url));
 let instant=new Date('2026-11-01T03:00:00Z'),owner='u',db=binding;
 const call=async(path,method='GET',body,headers={})=>{const response=await handlePersonalOsRequest(new Request('https://app.local/api/life/30days/'+path,{method,headers:{'Content-Type':'application/json',...headers},...(body?{body:JSON.stringify(body)}:{})}),{db,getUser:async()=>owner?{userId:owner}:null,now:()=>instant});return {status:response.status,...await response.json()};};
 const mutation=a=>({...a,clientMutationId:crypto.randomUUID()});
 return {sqlite,binding,call,mutation,clock:day=>instant=new Date(day+'T03:00:00Z'),user:v=>owner=v,db:v=>db=v,async seed(){const r=await call('projects','POST',mutation({title:'Report',start:'2026-11-01',end:'2026-11-30',items:[{label:'Water'},{label:'Monday',weekdays:1}]}));assert.equal(r.status,200);return {id:r.challenge.id,a:r.items[0].id,b:r.items[1].id};}};
}
const missPath=(p,date,item)=>`projects/${p.id}/day/${date}/items/${item??p.a}/miss`;
test('misses accept 0–3 preset causes and 140-character note, closed days, and reject done/future/foreign dates',async t=>{
 const f=fixture(t),p=await f.seed();f.clock('2026-11-20');const path=missPath(p,'2026-11-01');
 let r=await f.call(path,'PUT',{causes:['overtime','tired'],note:'어제 야근'});assert.equal(r.status,200);assert.deepEqual(r.miss.causes,['tired','overtime']);assert.equal(r.miss.updatedAt,'2026-11-20T03:00:00.000Z');
 let day=await f.call('projects/'+p.id+'/day?date=2026-11-01');assert.deepEqual(day.items[0].miss,{causes:['tired','overtime'],note:'어제 야근'});assert.equal(day.items[0].checkedAt,null);
 for(const body of [{causes:['unknown']},{causes:['tired','tired']},{causes:['tired','overtime','plans','forgot']},{causes:null},{causes:[],note:'x'.repeat(141)},{causes:[],updatedAt:'client'}])assert.equal((await f.call(path,'PUT',body)).status,422,JSON.stringify(body));
 assert.equal((await f.call(path,'PUT',{causes:[],note:'🙂'.repeat(140)})).status,200);
 assert.equal((await f.call(missPath(p,'2026-12-01'),'PUT',{causes:[]})).status,422);
 assert.equal((await f.call(missPath(p,'2026-10-31'),'PUT',{causes:[]})).status,422);
 assert.equal((await f.call(missPath(p,'2026-11-01',p.b),'PUT',{causes:['forgot']})).status,404,'off-weekday item');
 assert.equal((await f.call(path,'PUT',{causes:[]},{origin:'https://evil.test'})).status,403);
 f.user('other');assert.equal((await f.call(path,'PUT',{causes:[]})).status,404);f.user('u');
 assert.equal((await f.call(path,'DELETE')).status,200);assert.equal((await f.call('projects/'+p.id+'/day?date=2026-11-01')).items[0].miss,null);
 f.sqlite.prepare('INSERT INTO personal_os_day_checks VALUES(?,?,?,?)').run('u',p.a,'2026-11-01','legacy-original');
 assert.equal((await f.call(path,'PUT',{causes:['forgot']})).status,422);
 assert.equal((await f.call('projects/'+p.id+'/day?date=2026-11-01')).items[0].checkedAt,'legacy-original');
});
test('checking done clears a miss atomically with check and replay receipt; failed batch preserves note',async t=>{
 const f=fixture(t),p=await f.seed(),path=missPath(p,'2026-11-01');await f.call(path,'PUT',{causes:['environment'],note:'keep'});
 const body=f.mutation({done:true}),check='items/'+p.a+'/checks/2026-11-01';
 f.db({prepare:sql=>f.binding.prepare(sql),batch:statements=>f.binding.batch([...statements,f.binding.prepare('INSERT INTO missing_table VALUES(1)')])});
 assert.equal((await f.call(check,'PUT',body)).status,500);f.db(f.binding);
 assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM personal_os_day_checks').get().n,0);assert.equal(f.sqlite.prepare('SELECT note FROM personal_os_day_misses').get().note,'keep');
 const success=await f.call(check,'PUT',body);assert.equal(success.status,200);assert.equal(success.checkedAt,'2026-11-01T03:00:00.000Z');assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM personal_os_day_misses').get().n,0);
 f.clock('2026-11-02');assert.deepEqual(await f.call(check,'PUT',body),success);
});
test('one insights read matches existing pure calculation and adds closed-day causes and KST median times',async t=>{
 const f=fixture(t),p=await f.seed();
 for(const day of ['2026-11-01','2026-11-03','2026-11-04']){f.clock(day);await f.call('items/'+p.a+'/checks/'+day,'PUT',f.mutation({done:true}));}
 f.clock('2026-11-05');await f.call(missPath(p,'2026-11-02'),'PUT',{causes:['tired','overtime'],note:'야근'});
 const views=[];for(const d of coverageDates({startDate:'2026-11-01',endDate:'2026-11-30',today:'2026-11-05'}))views.push(await f.call('projects/'+p.id+'/day?date='+d));
 const expected=computeThirtyDayInsights({startDate:'2026-11-01',endDate:'2026-11-30',today:'2026-11-05'},mergeDayViews(views),{activeItemIds:[p.a,p.b]});
 let writes=0;f.db({prepare:sql=>{if(/^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)/i.test(sql)){writes++;throw Error('insights_wrote');}return f.binding.prepare(sql);}});
 const r=await f.call('projects/'+p.id+'/insights');assert.equal(r.status,200,JSON.stringify(r));assert.equal(writes,0);
 for(const key of ['summary','daily','trend','recovery','weekday','streaks','slipping','weeks'])assert.deepEqual(r[key],expected[key],key);
 assert.equal(r.summary.rate,60);const water=r.items.find(i=>i.itemId===p.a);assert.equal(water.medianCheckTime,'12:00');assert.equal(water.checkTimeSamples,3);assert.deepEqual(water.topCauses,[{cause:'tired',count:1},{cause:'overtime',count:1}]);assert.equal(r.misses.length,1);
 for(const q of ['period=unknown','period=all&period=week','base=other','owner=v'])assert.equal((await f.call('projects/'+p.id+'/insights?'+q)).status,422);
 for(const period of ['week','d7'])assert.equal((await f.call('projects/'+p.id+'/insights?period='+period)).status,200);
 f.user('other');assert.equal((await f.call('projects/'+p.id+'/insights')).status,404);f.user(null);assert.equal((await f.call('projects/'+p.id+'/insights')).status,401);
 f.user('u');f.db(f.binding);f.sqlite.prepare('UPDATE life_projects SET deleted_at=? WHERE id=?').run('now',p.id);assert.equal((await f.call('projects/'+p.id+'/insights')).status,404);
});
test('personal backup restores misses and notes without rewriting historical checks',async t=>{
 const f=fixture(t),p=await f.seed();await f.call(missPath(p,'2026-11-01'),'PUT',{causes:['environment','other'],note:'original'});
 const {buildPersonalRecordsExport}=await import('../lib/records/personal-export.mjs');const {importRecords}=await import('../lib/records/personal-import.mjs');
 const archive=JSON.parse((await buildPersonalRecordsExport(f.binding,'u')).body);assert.equal(archive.records.thirty_days_misses.length,1);assert.ok(!('user_id' in archive.records.thirty_days_misses[0]));
 const before=f.sqlite.prepare('SELECT * FROM personal_os_day_misses').all();f.sqlite.exec('DELETE FROM personal_os_day_misses');await importRecords(f.binding,'u',archive);assert.deepEqual(f.sqlite.prepare('SELECT * FROM personal_os_day_misses').all(),before);
 await assert.rejects(importRecords(f.binding,'other',archive),/different_account/);assert.deepEqual(f.sqlite.prepare('PRAGMA foreign_key_check').all(),[]);
});
test('next-cycle creation accepts the kept/edited item list and new start without copying previous results',async t=>{
 const f=fixture(t),p=await f.seed();await f.call('items/'+p.a+'/checks/2026-11-01','PUT',f.mutation({done:true}));
 const next=await f.call('projects','POST',f.mutation({title:'Next cycle',start:'2026-12-01',end:'2026-12-30',items:[{label:'Water',weekdays:127},{label:'Edited routine',weekdays:31}]}));
 assert.equal(next.status,200);assert.equal(next.challenge.start,'2026-12-01');assert.notEqual(next.challenge.id,p.id);assert.ok(next.items.every(i=>i.id!==p.a&&i.id!==p.b));
 assert.equal(f.sqlite.prepare('SELECT count(*) n FROM personal_os_day_checks c JOIN personal_os_day_items i ON i.user_id=c.user_id AND i.id=c.item_id WHERE i.project_id=?').get(next.challenge.id).n,0);
});
test('oversized historical insight windows fail explicitly before building an unbounded record',async t=>{
 const f=fixture(t),p=await f.seed();f.sqlite.prepare('UPDATE life_projects SET period_end=? WHERE id=?').run('2030-11-01',p.id);
 for(let i=0;i<100;i++)f.sqlite.prepare('INSERT INTO personal_os_day_items(user_id,id,project_id,label,sort_order,created_at,archived_at) VALUES(\'u\',?,?,?,0,\'2026-11-01\',\'2026-11-02\')').run('historic-'+i,p.id,'old-'+i);
 const r=await f.call('projects/'+p.id+'/insights');assert.equal(r.status,422);assert.equal(r.error.code,'insights_limit');
});
