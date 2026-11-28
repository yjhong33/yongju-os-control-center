import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createLocalEventsApi} from '../lib/calendar/local-events-api.mjs';
import {privateApi} from '../worker/private-api.mjs';

// Calendar without Google (2026-11-28): events kept in the app, in the Google event shape (docs/contracts/calendar-local-events.md).
function fixture(t){
 const {sqlite,binding}=createMigratedD1();t.after(()=>sqlite.close());
 for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>/^(?!0000)\d{4}.*\.sql$/.test(f)).sort())applySqlFile(sqlite,new URL('../drizzle/'+f,import.meta.url));
 let user={userId:'alice'},clock=1000;
 const api=createLocalEventsApi({getUser:()=>user,getDb:()=>binding,now:()=>clock++});
 const call=async(method,path,body,headers={})=>{
  const r=await api(new Request('https://app.local/api/calendar/local/events'+path,{method,headers:{...(body?{'content-type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}));
  return {status:r.status,body:await r.json()};
 };
 const list=(from='2026-11-01',to='2026-12-01')=>call('GET',`?from=${from}&to=${to}`);
 return {sqlite,binding,call,list,setUser:v=>user=v};
}
const op=()=>crypto.randomUUID();
const timed=(eventId='abc12345',over={})=>({opId:op(),eventId,title:'치과',allDay:false,start:'2026-11-20T09:00:00+09:00',end:'2026-11-20T10:00:00+09:00',timeZone:'Asia/Seoul',...over});

test('create, read in range, edit with etag, delete — the Google event shape with calendarId local',async t=>{
 const f=fixture(t);
 const made=await f.call('POST','',timed());
 assert.equal(made.status,200);
 assert.deepEqual(made.body.event,{calendarId:'local',eventId:'abc12345',etag:'1',title:'치과',description:'',location:'',allDay:false,start:'2026-11-20T09:00:00+09:00',end:'2026-11-20T10:00:00+09:00',organizerSelf:true,recurring:false,otherAttendeeCount:0,htmlLink:null,source:'local'});
 assert.equal((await f.call('POST','',timed('trip0001',{title:'여행',allDay:true,start:'2026-11-29',end:'2026-12-02'}))).status,200);
 assert.deepEqual((await f.list()).body.events.map(e=>e.title),['치과','여행']);
 assert.deepEqual((await f.list('2026-12-01','2026-12-31')).body.events.map(e=>e.title),['여행'],'a trip into December shows there too');
 assert.deepEqual((await f.list('2026-12-02','2026-12-31')).body.events,[],'all-day end is exclusive');
 const edited=await f.call('PATCH','/abc12345',{opId:op(),etag:'1',changes:{title:'치과 검진'}});
 assert.equal(edited.status,200);assert.equal(edited.body.event.etag,'2');assert.equal(edited.body.event.start,'2026-11-20T09:00:00+09:00');
 assert.equal((await f.call('PATCH','/abc12345',{opId:op(),etag:'1',changes:{title:'old tab'}})).status,409,'a stale etag never overwrites');
 const moved=await f.call('PATCH','/abc12345',{opId:op(),etag:'2',changes:{allDay:true,start:'2026-11-21',end:'2026-11-22',timeZone:'Asia/Seoul'}});
 assert.equal(moved.status,200);assert.equal(moved.body.event.allDay,true);
 assert.deepEqual((await f.list('2026-11-20','2026-11-21')).body.events,[],'moved off the 20th');
 assert.equal((await f.call('DELETE','/abc12345',{opId:op(),etag:'2'})).status,409);
 assert.equal((await f.call('DELETE','/abc12345',{opId:op(),etag:'3'})).status,200);
 assert.deepEqual((await f.list()).body.events.map(e=>e.title),['여행']);
 assert.equal((await f.call('PATCH','/abc12345',{opId:op(),etag:'3',changes:{title:'x'}})).status,404);
});

test('a retried operation replays its first response and never writes twice',async t=>{
 const f=fixture(t),body=timed();
 const [a,b]=await Promise.all([f.call('POST','',body),f.call('POST','',body)]);
 assert.deepEqual(a,b);assert.equal(a.status,200);
 assert.deepEqual(await f.call('POST','',body),a);
 assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM calendar_local_events').get().n,1);
 assert.equal((await f.call('POST','',{...body,title:'other'})).status,409,'the same opId with other input conflicts');
 assert.equal((await f.call('POST','',{...body,opId:op()})).status,409,'the same eventId twice conflicts');
 const edit={opId:op(),etag:'1',changes:{title:'A'}};
 assert.deepEqual(await f.call('PATCH','/abc12345',edit),await f.call('PATCH','/abc12345',edit));
 assert.equal((await f.list()).body.events[0].etag,'2');
});

test('input, range, owner, origin and auth are checked',async t=>{
 const f=fixture(t);
 for(const bad of [timed('abc12345',{title:''}),timed('abc12345',{title:'x'.repeat(301)}),timed('ABC12345'),timed('abc12345',{end:'2026-11-20T08:00:00+09:00'}),
  timed('abc12345',{start:'2026-11-20T09:00:00Z'}),timed('abc12345',{allDay:true,start:'2026-11-20',end:'2026-11-20'}),timed('abc12345',{allDay:true,start:'2026-11-20',end:'2028-01-01'}),
  timed('abc12345',{allDay:'yes'}),timed('abc12345',{timeZone:'UTC'}),{...timed(),description:'not in the contract'},{...timed(),opId:'x'}])
  assert.equal((await f.call('POST','',bad)).status,400,JSON.stringify(bad));
 for(const q of ['?from=2026-01-01&to=2026-05-01','?from=bad&to=2026-11-01','?from=2026-11-20&to=2026-11-20','?from=2026-11-01&to=2026-11-30&x=1'])assert.equal((await f.call('GET',q)).status,400,q);
 assert.equal((await f.call('POST','',timed(),{origin:'https://evil.test'})).status,403);
 assert.equal((await f.call('POST','',timed(),{'sec-fetch-site':'cross-site'})).status,403);
 assert.equal((await f.call('PUT','',timed())).status,405);
 assert.equal((await f.call('POST','',timed())).status,200);
 assert.equal((await f.call('PATCH','/abc12345',{opId:op(),etag:'1',changes:{start:'2026-11-20T11:00:00+09:00'}})).status,400,'times move together');
 f.setUser({userId:'bob'});
 assert.deepEqual((await f.list()).body.events,[],'another person never sees it');
 assert.equal((await f.call('PATCH','/abc12345',{opId:op(),etag:'1',changes:{title:'x'}})).status,404);
 f.setUser(null);assert.equal((await f.list()).status,401);
 const routed=await privateApi(new Request('https://app.local/api/calendar/local/events?from=2026-11-01&to=2026-12-01'),{DB:f.binding},{userId:'alice'});
 assert.equal(routed.status,200);assert.equal((await routed.json()).events.length,1);
});

test('a timed event ending at midnight belongs to its start day only',async t=>{
 const f=fixture(t);
 await f.call('POST','',timed('late0001',{start:'2026-11-20T23:00:00+09:00',end:'2026-11-21T00:00:00+09:00'}));
 assert.equal((await f.list('2026-11-20','2026-11-21')).body.events.length,1);
 assert.equal((await f.list('2026-11-21','2026-11-22')).body.events.length,0);
});
