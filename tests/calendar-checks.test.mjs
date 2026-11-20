import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createCalendarChecksApi} from '../lib/calendar/checks-api.mjs';
import {privateApi} from '../worker/private-api.mjs';
function fixture(t){
 const {sqlite,binding}=createMigratedD1();t.after(()=>sqlite.close());
 for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>/^(?!0000)\d{4}.*\.sql$/.test(f)).sort())applySqlFile(sqlite,new URL('../drizzle/'+f,import.meta.url));
 let user={userId:'alice'},clock=1000;
 const api=createCalendarChecksApi({getUser:()=>user,getDb:()=>binding,now:()=>clock++});
 const call=async(method='GET',query='?from=2026-11-01&to=2026-11-30',body,headers={})=>{
  const r=await api(new Request('https://app.local/api/calendar/checks'+query,{method,headers:{...(body?{'content-type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})}));return {status:r.status,body:await r.json()};
 };
 return {sqlite,binding,call,setUser:v=>user=v};
}
const input=()=>({date:'2026-11-20',calendarId:'primary',eventId:'event-1',done:true,clientMutationId:crypto.randomUUID()});
test('idempotent check/uncheck and concurrent retries preserve exact response without replaying stale writes',async t=>{
 const f=fixture(t),body=input();const [a,b]=await Promise.all([f.call('PUT','',body),f.call('PUT','',body)]);assert.deepEqual(a,b);assert.equal(a.status,200);
 assert.equal((await f.call()).body.checks.length,1);
 const undo={...body,done:false,clientMutationId:crypto.randomUUID()};assert.equal((await f.call('PUT','',undo)).status,200);
 assert.deepEqual((await f.call()).body.checks,[]);
 assert.deepEqual(await f.call('PUT','',body),a,'old retry returns its original result');
 assert.deepEqual((await f.call()).body.checks,[],'old retry never resurrects an unchecked row');
 assert.equal((await f.call('PUT','',{...body,done:false})).status,409);
 assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM calendar_event_check_mutations').get().n,2);
});
test('range <=62 days, ids and owner/origin/auth contracts; no provider dependency',async t=>{
 const f=fixture(t);await f.call('PUT','',input());
 f.setUser({userId:'bob'});assert.deepEqual((await f.call()).body.checks,[]);await f.call('PUT','',input());
 assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM calendar_event_checks').get().n,2);
 for(const q of ['?from=2026-01-01&to=2026-03-04','?from=bad&to=2026-11-01','?from=2026-11-20&to=2026-11-01'])assert.equal((await f.call('GET',q)).status,400);
 assert.equal((await f.call('GET','?from=2026-01-01&to=2026-03-03')).status,200);
 assert.equal((await f.call('PUT','',input(),{origin:'https://evil.test'})).status,403);
 assert.equal((await f.call('PUT','',input(),{'sec-fetch-site':'cross-site'})).status,403);
 for(const bad of [{...input(),done:'yes'},{...input(),date:'2026-02-30'},{...input(),calendarId:''},{...input(),eventId:'x\n'},{...input(),title:'private event body'}])assert.equal((await f.call('PUT','',bad)).status,400);
 f.setUser(null);assert.equal((await f.call()).status,401);
 const routed=await privateApi(new Request('https://app.local/api/calendar/checks?from=2026-11-01&to=2026-11-30'),{DB:f.binding},{userId:'alice'});
 assert.equal(routed.status,200);assert.equal((await routed.json()).checks.length,1);
});
