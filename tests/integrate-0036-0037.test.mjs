import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {drizzle} from 'drizzle-orm/d1';
import {migrate} from 'drizzle-orm/d1/migrator';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {todayKST,addDays} from '../lib/personal-os/model.mjs';
import {currentWeek} from '../lib/life/weekly-concept-api.mjs';
import {missingSchema} from '../lib/notion/schema-availability.mjs';
import {readMailbox,readMailboxSummary} from '../lib/gmail/attention-query.mjs';
import {accountMarker} from '../lib/records/personal-export.mjs';
const root=new URL('../drizzle/',import.meta.url).pathname;
function folderThrough(last) {
 const path=mkdtempSync(join(tmpdir(),'integrate-schema-'));mkdirSync(join(path,'meta'));
 const journal=JSON.parse(readFileSync(join(root,'meta/_journal.json'),'utf8'));journal.entries=journal.entries.filter(e=>e.idx<=last);
 writeFileSync(join(path,'meta/_journal.json'),JSON.stringify(journal));for(const e of journal.entries)copyFileSync(join(root,e.tag+'.sql'),join(path,e.tag+'.sql'));
 return path;
}
for(const stage of [35,36])test(`built new Worker reads safely through 00${stage}, then switches to both projections without restart`,async()=>{
 const h=await oidcWorkerFixture({migrationsFolder:folderThrough(stage)});
 try {
  assert.equal((await h.fetch('/api/life/30days/today')).status,401);
  assert.equal((await h.login()).status,303);
  const request=async(path,method='GET',body)=>{const r=await h.fetch('/api/'+path,{method,...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});return {status:r.status,body:await r.json()};};
  const goal=await request('life','POST',{type:'project',title:'Owner goal'});assert.equal(goal.status,201);const gid=goal.body.item.id;
  const owner=(await h.db().prepare('SELECT user_id FROM life_projects WHERE id=?').bind(gid).first()).user_id;
  const init=await request('life/personal-os/bootstrap','POST',{clientMutationId:crypto.randomUUID()});assert.equal(init.status,200);const legacy=init.body.projectId;
  const today=todayKST(new Date());assert.equal((await request('life/projects/'+legacy,'PATCH',{periodStart:today,periodEnd:addDays(today,29),clientMutationId:crypto.randomUUID()})).status,200);
  const now=Date.now();
  for(const user of [owner,'foreign'])await h.db().prepare("INSERT INTO gmail_connection(user_id,state,token_enc,scopes,generation) VALUES(?,'connected','synthetic','https://www.googleapis.com/auth/gmail.readonly',1)").bind(user).run();
  for(const [user,id,title,labels,category] of [[owner,'message0001','Owner action','["INBOX","Label_1"]','action_required'],[owner,'message0002','Owner promo','["INBOX","Label_1","CATEGORY_PROMOTIONS"]','promotions'],['foreign','message0001','FOREIGN DO NOT EXPOSE','["INBOX","Label_1"]','action_required']]) {
   await h.db().prepare('INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at) VALUES(?,?,?,\'Synthetic\',\'synthetic@example.test\',?,\'Synthetic\',?,?,?,50,80,\'fixture\',1,?)').bind(user,id,'thread-'+id,title,now,labels,category,now).run();
  }
  await h.db().prepare("INSERT INTO calendar_connection(user_id,token_enc,scopes,state,generation,source,last_success_at) VALUES(?,'synthetic','read','connected',1,'google_remote',?)").bind(owner,now).run();
  await h.db().prepare("INSERT INTO calendar_events(user_id,event_id,payload,fetched_at,generation,source) VALUES(?,?,?, ?,1,'google_remote')").bind(owner,'synthetic-event',JSON.stringify({id:'synthetic-event',summary:'[Owner goal] Fixture',start:{date:today},end:{date:addDays(today,1)}}),now).run();
  const before=await request('gmail/attention?range=all&status=open&limit=5');assert.equal(before.status,200);assert.equal(before.body.items.length,1);assert.ok(!JSON.stringify(before).includes('FOREIGN'));
  const summary=await request('gmail/attention/summary');assert.equal(summary.status,200);assert.equal(summary.body.badge,1);assert.equal(summary.body.labels[0].total,2);
  const weekPreview=await request('gmail/attention?range=week&status=open&category=all&limit=5');assert.equal(weekPreview.status,200);
  const home=await request('home/bootstrap');assert.equal(home.status,200);assert.deepEqual(home.body.attention,weekPreview.body);
  assert.equal((await request('projects/'+legacy)).body.item.kind,'habit');
  const oldGoal=(await request('projects/'+gid)).body.item;
  assert.equal((await request('projects/'+gid,'PATCH',{expectedVersion:oldGoal.version,targetDate:null,title:'Owner goal'})).status,200);
  const oldChallenge=(await request('projects/'+legacy)).body.item;
  assert.equal((await request('projects/'+legacy,'PATCH',{expectedVersion:oldChallenge.version,why:'Not yet'})).body.code,'migration_required');
  const read=await request('life/30days/today');assert.equal(read.status,200);assert.ok(read.body.items.length>0);
  assert.equal((await request(`life/30days/items/${read.body.items[0].id}/checks/${today}`,'PUT',{done:true,clientMutationId:crypto.randomUUID()})).status,200);
  assert.equal((await request('life/30days/today')).body.items[0].done,true);
  for(const [path,key] of [[`projects/${gid}/milestones`,'items'],[`projects/${gid}/calendar-color`,'item'],[`projects/${gid}/reviews/${currentWeek(Date.now())}`,'item']]) {
   const response=await request(path);assert.equal(response.status,200,JSON.stringify(response));assert.equal(response.body.schemaReady,false);assert.deepEqual(response.body[key],key==='items'?[]:null);
  }
  assert.equal((await request(`projects/${gid}/milestones`,'POST',{title:'Unavailable'})).body.code,'migration_required');
  const events=await request(`projects/${gid}/events?from=${today}&to=${addDays(today,1)}`);assert.equal(events.status,200);assert.equal(events.body.state,'migration_required');
  assert.equal((await request(`calendar/events?from=${today}&to=${addDays(today,1)}`)).body.events.length,1,'old cached Calendar GET remains readable');
  const receiptCount=(await h.db().prepare('SELECT count(*) AS n FROM personal_os_mutations WHERE user_id=?').bind(owner).first()).n;
  const create={title:'New habit',why:'After schema',start:today,end:addDays(today,29),items:[{label:'Water'}],clientMutationId:crypto.randomUUID()};
  assert.equal((await request('life/30days/projects','POST',create)).body.error.code,'migration_required');
  assert.equal((await h.db().prepare('SELECT count(*) AS n FROM personal_os_mutations WHERE user_id=?').bind(owner).first()).n,receiptCount);
  const archive={format:'yongju-os-personal-records/v2',account:await accountMarker(owner),records:{projects:[{id:'habit-import',kind:'habit',why:'Needs schema'}]}};
  assert.equal((await request('account/import','POST',archive)).body.code,'migration_required');
  await migrate(drizzle(h.db()),{migrationsFolder:root});
  assert.deepEqual((await request('gmail/attention?range=all&status=open&limit=5')).body,before.body);
  assert.deepEqual((await request('gmail/attention/summary')).body,summary.body);
  assert.equal((await request('life/30days/projects','POST',create)).status,200);
  assert.equal((await request('life/30days/today')).body.challenges.length,2);
  assert.equal((await request(`projects/${gid}/milestones`,'POST',{title:'Now available'})).status,200);
  assert.equal((await request(`projects/${gid}/events?from=${today}&to=${addDays(today,1)}`)).body.events.length,1);
 }finally {await h.close();}
});

test('schema fallback never retries quota/permission/storage errors as a full mailbox scan',async()=>{
 assert.equal(missingSchema(new Error('no such table: gmail_attention_heads'),['gmail_attention_heads']),true);
 assert.equal(missingSchema(new Error('wrapper',{cause:new Error('table life_projects has no column named kind')}),['kind']),true);
 for(const message of ['daily row read limit exceeded [code: 7500]','HTTP 403 permission denied','disk I/O error','no such table: unrelated']) {
  const queries=[];const fail=()=>{throw Error(message);};
  const db={prepare(sql){queries.push(sql);return {bind(){return {all:fail};}};},batch:fail};
  await assert.rejects(readMailbox(db,'u',Date.now(),new URLSearchParams('range=all&status=open')));
  await assert.rejects(readMailboxSummary(db,'u',Date.now()));
  assert.ok(!queries.some(sql=>sql.includes('row_number()')));
 }
});
