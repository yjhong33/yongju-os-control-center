// Local synthetic Miniflare only. Does not accept credentials, remote DBs or Wrangler arguments.
import {readFileSync} from 'node:fs';
import {harness} from '../tests/notion-http-fixture.mjs';
import {seedMailbox} from '../tests/fixtures/attention-budget-data.mjs';
const N=Number(process.argv[2]??20000);
if(!Number.isInteger(N)||N<1||N>100000)throw Error('Synthetic rows must be 1..100000');
const h=await harness();
try {
 const db=h.db();
 for(const name of ['head_add','head_remove','source_insert','source_update','source_delete'])await db.prepare('DROP TRIGGER gmail_attention_'+name).run();
 await db.prepare('DROP TABLE gmail_attention_heads').run();await db.prepare('DROP TABLE gmail_attention_counts').run();await db.prepare('DROP INDEX gmail_attention_owner_recheck_idx').run();
 await seedMailbox(db,N);
 let observedRowsWritten=0,rowsRead=0;
 const sql=readFileSync(new URL('../drizzle/0036_gmail_attention_read_budget.sql',import.meta.url),'utf8');
 for(const statement of sql.split('--> statement-breakpoint').filter(s=>s.trim())) {const {meta}=await db.prepare(statement).run();observedRowsWritten+=meta.rows_written;rowsRead+=meta.rows_read;}
 const heads=(await db.prepare('SELECT sum(window_start=0) AS allHeads,sum(window_start<>0) AS weekHeads FROM gmail_attention_heads').first());
 const C=(await db.prepare('SELECT count(*) AS n FROM gmail_attention_counts').first()).n;
 const modelRowsWritten=N+2*(heads.allHeads+heads.weekHeads)+C+11;
 if(modelRowsWritten!==observedRowsWritten)throw Error('Write cost model differs from emulator metadata; recalibrate before rollout');
 console.log(JSON.stringify({N,H_all:heads.allHeads,H_week:heads.weekHeads,C,DDL:11,modelRowsWritten,observedRowsWritten,rowsRead}));
}finally{await h.close();}
