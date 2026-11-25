// Credential-free local Miniflare D1 only. Never uses Wrangler or an operational binding.
import {writeFileSync,readFileSync} from 'node:fs';
import {harness} from '../tests/notion-http-fixture.mjs';
import {seedMailbox,instant} from '../tests/fixtures/attention-budget-data.mjs';
import {measureD1} from '../lib/observability/d1-read-budget.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.argv[3] ? pathToFileURL(resolve(process.argv[3])+'/') : new URL('../',import.meta.url);
const {createHomeBootstrapApi}=await import(new URL('lib/home/bootstrap-api.mjs',root));
const {createGmailApi}=await import(new URL('lib/gmail/api.mjs',root));
const phase=process.argv[2]??'after';
if(phase==='before' && !process.argv[3])throw Error('before requires a c47d607 source worktree path');
const h=await harness();
try {
 // Seed the ledger before applying the projection, mirroring an existing installation.
 for(const trigger of ['head_add','head_remove','source_insert','source_delete','source_update'])await h.db().prepare('DROP TRIGGER gmail_attention_'+trigger).run();
 await h.db().prepare('DROP TABLE gmail_attention_heads').run();
 await h.db().prepare('DROP TABLE gmail_attention_counts').run();
 await h.db().prepare('DROP INDEX gmail_attention_owner_recheck_idx').run();
 await seedMailbox(h.db());
 const recheck='SELECT message_id FROM gmail_attention_messages WHERE user_id=? AND hidden_at IS NULL ORDER BY synced_at ASC,message_id ASC LIMIT 40';
 const recheckBefore=(await h.db().prepare(recheck).bind('u').all()).meta.rows_read;
 let migrationRead=0,migrationWrite=0;
 const migration=readFileSync(new URL('../drizzle/0036_gmail_attention_read_budget.sql',import.meta.url),'utf8');
 for(const sql of migration.split('--> statement-breakpoint').filter(s=>s.trim())) {const {meta}=await h.db().prepare(sql).run();migrationRead+=meta.rows_read;migrationWrite+=meta.rows_written;}
 const recheckAfter=(await h.db().prepare(recheck).bind('u').all()).meta.rows_read;
 writeFileSync('/tmp/d1-read-budget-backfill.json',JSON.stringify({migrationRead,migrationWrite,recheckBefore,recheckAfter}));
 const results=[];
 for(const path of ['/api/home/bootstrap','/api/gmail/attention/summary','/api/gmail/attention?range=all&status=open&limit=50','/api/gmail/attention?range=week&status=all&limit=50','/api/gmail/attention?range=all&scope=inbox&label=Label_2&limit=50','/api/gmail/attention?range=all&scope=inbox&limit=50']) {
  let rows=0;const db=measureD1(h.db(),n=>rows+=n);
  const deps={getUser:async()=>({userId:'u',email:'synthetic@example.test'}),getDb:()=>db,now:()=>instant};
  const api=path.includes('/home/')?createHomeBootstrapApi(deps):createGmailApi({...deps,getConfig:()=>({}),getTransport:()=>({})});
  const response=await api(new Request('https://app.local'+path));const body=await response.json();
  if(response.status!==200)throw Error(`Local fixture failed: ${response.status}`);
  results.push({path,rows_read:rows,body});
 }
 if(phase==='after') {
  const reference=JSON.parse(readFileSync('/tmp/d1-read-budget-before.json','utf8'));
  for(const [i,result] of results.entries()) {
   if(JSON.stringify(result.body)!==JSON.stringify(reference[i].body))throw Error('Response snapshot changed for '+result.path);
  }
  const previous=reference[0].rows_read+reference[1].rows_read,current=results[0].rows_read+results[1].rows_read;
  if(current>previous*0.1)throw Error('Home read budget reduction is below 90%');
 }
 writeFileSync(`/tmp/d1-read-budget-${phase}.json`,JSON.stringify(results));
 console.log(JSON.stringify(results.map(({path,rows_read})=>({path,rows_read})).sort((a,b)=>b.rows_read-a.rows_read),null,2));
} finally {await h.close();}
