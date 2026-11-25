import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './notion-http-fixture.mjs';
import {seedMailbox,instant} from './fixtures/attention-budget-data.mjs';
import * as before from './fixtures/attention-query-before.mjs';
import * as after from '../lib/gmail/attention-query.mjs';
import {measureD1,budgetPath} from '../lib/observability/d1-read-budget.mjs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {readFileSync} from 'node:fs';

async function equivalent(db, owner, now, exhaustive=false) {
 assert.deepEqual(await after.readMailboxSummary(db,owner,now),await before.readMailboxSummary(db,owner,now));
 const queries=exhaustive ? ['','Label_2','INBOX'].flatMap(label=>['attention','inbox'].flatMap(scope=>['week','all'].flatMap(range=>['all','open','confirmed'].flatMap(status=>['all',...after.categories].map(category=>new URLSearchParams({scope,range,status,category,...(label?{label}:{}),limit:'7'})))))) : [new URLSearchParams('range=all&status=open&limit=5'),new URLSearchParams('range=week'),new URLSearchParams('range=all&scope=inbox&label=Label_2'),new URLSearchParams('limit=3&offset=1')];
 for(const params of queries) {
  const expected=await before.readMailbox(db,owner,now,params);
  assert.deepEqual(await after.readMailbox(db,owner,now,params),expected,params.toString());
  if(expected.page.nextCursor) {
   const page=new URLSearchParams(params);page.set('cursor',expected.page.nextCursor);
   assert.deepEqual(await after.readMailbox(db,owner,now,page),await before.readMailbox(db,owner,now,page),'cursor '+page);
  }
 }
}

test('snapshot oracle: categories/statuses/ranges/labels/pins/cursors and user_id boundaries stay identical',async t=>{
 const h=await harness();t.after(()=>h.close());const db=h.db();await seedMailbox(db,400);
 await db.prepare("INSERT INTO gmail_connection(user_id,state,token_enc,scopes,generation) VALUES('other','connected','synthetic','https://www.googleapis.com/auth/gmail.readonly',1)").run();
 // Same message/thread IDs across users; their projections and counters must never merge.
 await db.prepare("INSERT INTO gmail_attention_messages SELECT 'other',message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,acknowledged_at,snoozed_until,hidden_at,pinned_at,synced_at FROM gmail_attention_messages WHERE user_id='u' AND message_id='message00000001'").run();
 await equivalent(db,'u',instant,true);await equivalent(db,'other',instant);await equivalent(db,'absent',instant);
 const other=await after.readMailboxSummary(db,'other',instant);
 for(const mutation of ["acknowledged_at=123", "hidden_at=123", "hidden_at=NULL,pinned_at=123", "snoozed_until="+(instant+5000), "labels_json='[\"Label_2\",\"SPAM\"]'", "labels_json='[\"Label_2\",\"INBOX\"]',snoozed_until=NULL", "labels_json='[\"Label_2\",\"Label_2\",\"INBOX\"]'", "category='low_priority',is_attention=0", "category='general',is_attention=1", "received_at=received_at+864000000", "thread_id='movedthread0001'"]) {
  await db.prepare(`UPDATE gmail_attention_messages SET ${mutation} WHERE user_id='u' AND message_id='message00000001'`).run();
  await equivalent(db,'u',instant);await equivalent(db,'u',instant+10000);
  assert.deepEqual(await after.readMailboxSummary(db,'other',instant),other);
 }
 await db.prepare("DELETE FROM gmail_attention_messages WHERE user_id='u' AND message_id='message00000001'").run();await equivalent(db,'u',instant);
 // Repeated synchronization of identical metadata (including synced_at-only writes) is idempotent.
 const snapshot=await after.readMailboxSummary(db,'u',instant);
 for(let i=0;i<2;i++)await db.prepare("UPDATE gmail_attention_messages SET labels_json=labels_json,category=category,synced_at=synced_at+1 WHERE user_id='u'").run();
 assert.deepEqual(await after.readMailboxSummary(db,'u',instant),snapshot);await equivalent(db,'u',instant);
 await db.prepare("DELETE FROM gmail_attention_messages WHERE user_id='u'").run();
 await equivalent(db,'u',instant);assert.deepEqual(await after.readMailboxSummary(db,'other',instant),other);
});

test('migration backfill and transaction rollback preserve the ledger, ties and latest within a KST week',async t=>{
 const {sqlite}=createMigratedD1();t.after(()=>sqlite.close());
 const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url)));
 for(const {tag} of journal.entries.filter(({idx})=>idx>0 && idx<36))applySqlFile(sqlite,new URL('../drizzle/'+tag+'.sql',import.meta.url));
 sqlite.exec("INSERT INTO gmail_connection(user_id,state,token_enc,scopes,generation) VALUES('u','connected','synthetic','https://www.googleapis.com/auth/gmail.readonly',1)");
 const add=sqlite.prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at) VALUES('u',?,'thread0001','s','s@example.test','fixture','fixture',?,'["INBOX","Label_2"]','general',50,80,'fixture',1,1)`);
 for(const [id,at] of [['message0001',instant-7*86400000],['message0002',instant],['message0003',instant],['message0004',instant+7*86400000]])add.run(id,at);
 const rows=sqlite.prepare('SELECT * FROM gmail_attention_messages ORDER BY message_id').all();
 applySqlFile(sqlite,new URL('../drizzle/0036_gmail_attention_read_budget.sql',import.meta.url));
 const db={prepare(sql){let values=[];return {bind(...v){values=v;return this;},async all(){return {results:sqlite.prepare(sql).all(...values)};}};},async batch(statements){return Promise.all(statements.map(s=>s.all()));}};
 assert.deepEqual(sqlite.prepare('SELECT * FROM gmail_attention_messages ORDER BY message_id').all(),rows);
 await equivalent(db,'u',instant);await equivalent(db,'u',instant+7*86400000);
 const projection=sqlite.prepare('SELECT * FROM gmail_attention_counts').all();
 sqlite.exec("BEGIN; UPDATE gmail_attention_messages SET hidden_at=1 WHERE user_id='u'; ROLLBACK;");
 assert.deepEqual(sqlite.prepare('SELECT * FROM gmail_attention_counts').all(),projection);
 assert.equal(sqlite.prepare("SELECT message_id FROM gmail_attention_heads WHERE user_id='u' AND window_start=0").get().message_id,'message0004');
 assert.ok(sqlite.prepare("SELECT message_id FROM gmail_attention_heads WHERE user_id='u' AND window_start<>0").all().some(r=>r.message_id==='message0003'));
});

test('D1 accounting includes first/all/run/batch/session meta; emitted paths contain no input identifiers',async t=>{
 const h=await harness();t.after(()=>h.close());let total=0;const db=measureD1(h.db(),n=>total+=n);
 assert.equal(await db.prepare('SELECT 3 AS value FROM life_projects').first('value'),3);
 await db.prepare('SELECT 4 FROM life_projects').all();await db.prepare("UPDATE life_projects SET title=title WHERE user_id='u'").run();
 await db.batch([db.prepare('SELECT 5 FROM life_projects'),db.prepare('SELECT 6 FROM life_projects')]);
 if(db.withSession)await db.withSession('first-primary').prepare('SELECT 7 FROM life_projects').all();
 assert.ok(total>=5);
 assert.equal(budgetPath('/api/gmail/attention/private@example.test/trash'),'/api/gmail/attention/:operation');
 assert.equal(budgetPath('/api/home/bootstrap'),'/api/home/bootstrap');assert.equal(budgetPath('/arbitrary/private'),'/api/other');
});
