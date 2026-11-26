import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createPersonalOsStore} from '../lib/personal-os/store.mjs';
import {handlePersonalOsRequest} from '../lib/personal-os/http.mjs';
async function fixture(t) {
 const {sqlite,binding}=createMigratedD1();t.after(()=>sqlite.close());
 for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>/^(?!0000)\d{4}.*\.sql$/.test(f)).sort())applySqlFile(sqlite,new URL('../drizzle/'+f,import.meta.url));
 const now=()=>new Date('2026-11-09T12:00:00Z');
 const {projectId}=await createPersonalOsStore(binding,'alice',{now}).bootstrap({clientMutationId:crypto.randomUUID()});
 const call=(path,user='alice')=>handlePersonalOsRequest(new Request('https://app.local/api/life/30days/projects/'+projectId+'/'+path),{db:binding,getUser:()=>user?{userId:user}:null,now});
 return {sqlite,projectId,call};
}
test('legacy day fields remain byte-identical; additive observations and history counts validate',async t=>{
 const f=await fixture(t),body=await(await f.call('day?date=2026-11-09')).text();
 // 2026-11-21: the response gained additive weekday fields (items[].weekdays, listItems). Without them it is still
 // byte-identical to the golden response; with every existing item on every day they read 127 / scheduled.
 const parsed=JSON.parse(body),{listItems,...rest}=parsed;
 assert.ok(parsed.items.every(item=>item.checkedAt===null&&item.miss===null),"missing observations are explicit null, never inferred");
 assert.ok(parsed.items.every(item=>item.weekdays===127)&&listItems.length===parsed.items.length&&listItems.every(item=>item.weekdays===127&&item.scheduled===true));
 assert.equal(JSON.stringify({...rest,items:rest.items.map(item=>{const copy={...item};delete copy.weekdays;delete copy.checkedAt;delete copy.miss;return copy;})}),readFileSync(new URL('./fixtures/thirty-days-default-response.json',import.meta.url),'utf8'));
 assert.equal(body,await(await f.call('day?date=2026-11-09&historyDays=4')).text());
 const large=await(await f.call('day?date=2026-11-09&historyDays=14')).json();
 assert.ok(large.history.every(row=>row.days.length===14));
 for(const value of ['3','15','4.5','bad','']) assert.equal((await f.call('day?historyDays='+value)).status,422);
});
test('reflections are empty, owner-scoped, non-blank, newest first and clamped to period/today',async t=>{
 const f=await fixture(t);assert.deepEqual(await(await f.call('reflections')).json(),{reflections:[]});
 const put=f.sqlite.prepare('INSERT INTO personal_os_day_reflections(user_id,project_id,date,body,updated_at) VALUES(?,?,?,?,?)');
 for(const [date,body] of [['2026-11-05','before period'],['2026-11-06','first'],['2026-11-07','  \n '],['2026-11-09','  today raw  '],['2026-11-10','future']])put.run('alice',f.projectId,date,body,'2026-11-09T12:00:00Z');
 const r=await(await f.call('reflections?from=2026-01-01&to=2026-12-31')).json();
 assert.deepEqual(r.reflections.map(x=>[x.date,x.dayNumber,x.body]),[['2026-11-09',4,'  today raw  '],['2026-11-06',1,'first']]);
 assert.equal(r.reflections[0].updatedAt,Date.parse('2026-11-09T12:00:00Z'));
 assert.deepEqual(await(await f.call('reflections?from=2026-11-10&to=2026-12-05')).json(),{reflections:[]});
 assert.equal((await f.call('reflections','bob')).status,404);assert.equal((await f.call('reflections',null)).status,401);
 for(const query of ['from=bad','from=2026-11-10&to=2026-11-09','to=2026-02-30','from=2026-11-06&from=2026-11-07'])assert.equal((await f.call('reflections?'+query)).status,422);
});
