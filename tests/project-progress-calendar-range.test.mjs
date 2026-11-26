import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createProjectExecutionApi} from '../lib/life/project-execution-api.mjs';
import {createCalendarApi} from '../lib/calendar/api.mjs';
function fixture(t){const h=createMigratedD1();t.after(()=>h.sqlite.close());for(const e of JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries.slice(1))applySqlFile(h.sqlite,new URL('../drizzle/'+e.tag+'.sql',import.meta.url));return h;}
test('goal list progress counts live owned steps once for all cards, preserving periods and excluding tombstones',async t=>{
 const h=fixture(t);for(const [id,owner,kind,archived,deleted] of [['p','u','goal',null,null],['empty','u','goal',null,null],['habit','u','habit',null,null],['foreign','v','goal',null,null],['archived','u','goal','now',null],['deleted','u','goal',null,'now']])h.sqlite.prepare('INSERT INTO life_projects(id,user_id,title,status,kind,created_at,updated_at,period_start,target_date,archived_at,deleted_at) VALUES(?,?,?,\'active\',?,\'2026-11-01\',\'1\',\'2026-11-01\',\'2026-11-30\',?,?)').run(id,owner,id,kind,archived,deleted);
 for(const [id,pid,owner,status,archived] of [['a','p','u','done',null],['b','p','u','todo',null],['c','p','u','blocked',null],['gone','p','u','done','now'],['foreign-step','foreign','v','done',null]])h.sqlite.prepare('INSERT INTO project_steps(id,user_id,project_id,title,status,position,created_at,updated_at,archived_at) VALUES(?,?,?,?,?,0,\'now\',\'now\',?)').run(id,owner,pid,id,status,archived);
 let queries=[];const db={prepare:sql=>{queries.push(sql);return h.binding.prepare(sql);}};
 const api=createProjectExecutionApi({getUser:async()=>({userId:'u'}),getDb:()=>db});const read=async()=>{queries=[];return await(await api(new Request('https://app.local/api/projects'))).json();};
 let r=await read();assert.deepEqual(r.items.find(p=>p.id==='p').progress,{done:1,total:3});assert.deepEqual(r.items.find(p=>p.id==='empty').progress,{done:0,total:0});assert.equal(r.items.find(p=>p.id==='p').periodStart,'2026-11-01');assert.equal(r.items.find(p=>p.id==='p').targetDate,'2026-11-30');assert.equal('progress' in r.items.find(p=>p.id==='habit'),false);assert.ok(!r.items.some(p=>['foreign','archived','deleted'].includes(p.id)));assert.equal(queries.filter(q=>q.includes('GROUP BY s.project_id')).length,1);assert.equal(queries.length,2);
 for(let i=0;i<100;i++)h.sqlite.prepare('INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES(?,\'u\',\'more\',\'active\',\'now\',\'now\')').run('extra-'+i);
 await read();assert.equal(queries.length,2,'no per-card detail/COUNT requests');
});
test('existing calendar read returns 30 cached days in one request, to exclusive, without provider calls',async t=>{
 const h=fixture(t),now=Date.parse('2026-11-26T03:00:00Z');let external=0;
 for(const owner of ['u','v'])h.sqlite.prepare('INSERT INTO calendar_connection(user_id,token_enc,scopes,state,generation,source,last_success_at) VALUES(?,\'unused\',\'read\',\'connected\',1,\'local_fixture\',?)').run(owner,now);
 for(let d=1;d<=30;d++){const date='2026-11-'+String(d).padStart(2,'0');for(const owner of ['u','v'])h.sqlite.prepare('INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(?,?,?,1,1,\'local_fixture\')').run(owner,'e'+d,JSON.stringify({id:'e'+d,summary:owner,start:{dateTime:date+'T09:00:00+09:00'},end:{dateTime:date+'T10:00:00+09:00'}}));}
 h.sqlite.prepare('INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(\'u\',\'boundary\',?,1,1,\'local_fixture\')').run(JSON.stringify({id:'boundary',start:{dateTime:'2026-12-01T00:00:00+09:00'},end:{dateTime:'2026-12-01T01:00:00+09:00'}}));
 const api=createCalendarApi({getUser:async()=>({userId:'u'}),getDb:()=>h.binding,getConfig:()=>({}),getTransport:()=>({kind:'local_mock',list:()=>{external++;throw Error('unexpected provider');}}),now:()=>now});
 const response=await api(new Request('https://app.local/api/calendar/events?from=2026-11-01&to=2026-12-01'));assert.equal(response.status,200);const r=await response.json();assert.equal(r.events.length,30);assert.ok(r.events.every(e=>e.title==='u'&&!e.allDay));assert.equal(external,0);
 assert.equal((await api(new Request('https://app.local/api/calendar/events?from=2026-11-01&to=2027-03-01'))).status,400);
});
