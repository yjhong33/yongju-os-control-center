import test from 'node:test';import assert from 'node:assert/strict';
import {readdirSync}from'node:fs';import{createMigratedD1,applySqlFile}from'./d1-test-helper.mjs';
import{createInflightReads}from'../lib/inflight-reads.mjs';
import{createHomeBootstrapApi}from'../lib/home/bootstrap-api.mjs';
import{createCalendarApi}from'../lib/calendar/api.mjs';
import{createLamJournalStore}from'../lib/lam/lam-journal-store.mjs';
import{handlePersonalOsRequest}from'../lib/personal-os/http.mjs';
function fixture(t){const h=createMigratedD1();t.after(()=>h.sqlite.close());for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>/^(?!0000)\d{4}.*\.sql$/.test(f)).sort())applySqlFile(h.sqlite,new URL('../drizzle/'+f,import.meta.url));return h;}
test('pending reads share one fetch but settled/failing reads are never cached; invalidation fences old tasks',async()=>{
 const r=createInflightReads();let n=0,done;const load=()=>{n++;return new Promise(resolve=>done=resolve);};
 const a=r.run('one',load),b=r.run('one',load);assert.equal(a,b);await Promise.resolve();assert.equal(n,1);done('old');assert.equal(await a,'old');
 const c=r.run('one',load);assert.notEqual(c,a);await Promise.resolve();r.invalidate();const d=r.run('one',async()=>{n++;return 'new';});done('old-stale');await c;assert.equal(await d,'new');
 let oldDone,newDone;const old=r.run('race',()=>new Promise(resolve=>oldDone=resolve));await Promise.resolve();r.invalidate();const next=r.run('race',()=>new Promise(resolve=>newDone=resolve));await Promise.resolve();oldDone('stale');await old;assert.equal(r.run('race',()=>assert.fail('old task erased a new pending request')),next);newDone('fresh');await next;
 let failures=0;for(let i=0;i<2;i++)await assert.rejects(r.run('bad',async()=>{failures++;throw Error('fail');}));assert.equal(failures,2);
});
test('critical Home selection never starts slow mail/challenge reads; default and validation remain compatible',async t=>{
 const h=fixture(t);const seen=[];const db={prepare:sql=>{seen.push(sql);assert.doesNotMatch(sql,/gmail_attention_messages|personal_os_day_items/);return h.binding.prepare(sql);}};
 const api=createHomeBootstrapApi({getUser:async()=>({userId:'u'}),getDb:()=>db,now:()=>Date.parse('2026-11-26T03:00:00Z')});
 const response=await api(new Request('https://app.local/api/home/bootstrap?sections=life'));assert.equal(response.status,200);const body=await response.json();assert.ok(body.life);assert.equal(body.attention,null);assert.equal(body.thirtyDays,null);assert.deepEqual(body.errors,{});assert.ok(seen.length>0);
 for(const s of ['','life,life','life,unknown','life&sections=tasks'])assert.equal((await api(new Request('https://app.local/api/home/bootstrap?sections='+s))).status,400);
 const anonymous=createHomeBootstrapApi({getUser:()=>null,getDb:()=>{throw Error('must not read');}});assert.equal((await anonymous(new Request('https://app.local/api/home/bootstrap?sections=life'))).status,401);
});
test('Home Lam metadata is identical without fetching long answer fields',async t=>{
 const h=fixture(t);for(let i=0;i<100;i++)h.sqlite.prepare("INSERT INTO lam_journal_entries(id,user_id,study_date,topic,answer,created_at) VALUES(?, 'u','2026-11-26','Topic',?,'now')").run('lam-'+i,'x'.repeat(5000));
 const store=createLamJournalStore(h.binding),full=await store.listByUser('u',100),summary=await store.listByUser('u',100,{summary:true});
 const metadata=({id,studyDate,dayNumber,topic,reviewDate,createdAt,provenance})=>({id,studyDate,dayNumber,topic,reviewDate,createdAt,provenance});assert.deepEqual(summary.map(metadata),full.map(metadata));assert.ok(summary.every(r=>!('answer'in r)));
 const before=Buffer.byteLength(JSON.stringify(full)),after=Buffer.byteLength(JSON.stringify(summary));assert.ok(after<before*.1);console.log(JSON.stringify({lamDbBytes:{before,after}}));
});
test('cached calendar filters before decoding payloads, preserving overlap/timezone/cancel/owner behavior',async t=>{
 const h=fixture(t),now=Date.parse('2026-11-26T03:00:00Z');h.sqlite.prepare("INSERT INTO calendar_connection(user_id,token_enc,scopes,state,generation,source,last_success_at) VALUES('u','unused','read','connected',1,'local_fixture',?)").run(now);
 const put=(id,start,end,owner='u',status='confirmed')=>h.sqlite.prepare("INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(?,?,?,1,1,'local_fixture')").run(owner,id,JSON.stringify({id,summary:id,status,description:'body'.repeat(100),start:{dateTime:start},end:{dateTime:end}}));
 for(let i=0;i<300;i++)put('later-'+i,'2027-01-01T00:00:00Z','2027-01-02T00:00:00Z');
 put('hit','2026-11-26T09:00:00+09:00','2026-11-26T10:00:00+09:00');put('overlap','2026-11-25T23:00:00+09:00','2026-11-26T01:00:00+09:00');put('boundary','2026-11-27T00:00:00+09:00','2026-11-27T01:00:00+09:00');put('gone','2026-11-26T09:00:00+09:00','2026-11-26T10:00:00+09:00','u','cancelled');put('private','2026-11-26T09:00:00+09:00','2026-11-26T10:00:00+09:00','v');
 let payloads=0;const db={prepare:sql=>{const s=h.binding.prepare(sql);if(!sql.startsWith('SELECT payload'))return s;return {bind:(...args)=>{const b=s.bind(...args);return {all:async()=>{const result=await b.all();payloads+=result.results.length;return result;}};}};}};
 const api=createCalendarApi({getUser:()=>({userId:'u'}),getDb:()=>db,getConfig:()=>({}),getTransport:()=>({kind:'local_mock'}),now:()=>now});const response=await api(new Request('https://app.local/api/calendar/events?from=2026-11-26&to=2026-11-27'));assert.equal(response.status,200);assert.deepEqual((await response.json()).events.map(e=>e.id).sort(),['hit','overlap']);assert.ok(payloads<=4);console.log(JSON.stringify({calendarPayloads:{before:304,after:payloads}}));
 put('legacy','Nov 26 2026 11:00:00 GMT+0900','Nov 26 2026 12:00:00 GMT+0900');assert.equal(h.sqlite.prepare("SELECT start_at FROM calendar_events WHERE event_id='legacy'").get().start_at,null);
 const legacy=await api(new Request('https://app.local/api/calendar/events?from=2026-11-26&to=2026-11-27'));assert.ok((await legacy.json()).events.some(e=>e.id==='legacy'),'missing projections retain the original JS overlap fallback');
});
test('Insights record is opt-in, owner scoped and matches day history for instant client period filters',async t=>{
 const h=fixture(t),now=()=>new Date('2026-11-26T03:00:00Z');h.sqlite.prepare("INSERT INTO life_projects(id,user_id,title,status,kind,period_start,period_end,created_at,updated_at) VALUES('p','u','Habit','active','habit','2026-11-01','2026-11-30','2026-11-01','now')").run();
 const call=(q,user='u')=>handlePersonalOsRequest(new Request('https://app.local/api/life/30days/projects/p/insights'+q),{getUser:()=>({userId:user}),db:h.binding,now});
 assert.equal('record' in await(await call('')).json(),false);const r=await(await call('?include=record')).json();assert.deepEqual(r.record,{items:[],weekly:{}});assert.equal((await call('?include=unknown')).status,422);assert.equal((await call('?include=record','other')).status,404);
});
