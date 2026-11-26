import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATION, CONFIRMATION, validateInputs, profileMigration, verifyAfter, runMigration } from '../scripts/private-project-delete-migration.mjs';
const migrationSql=readFileSync(new URL('../drizzle/0037_project_delete.sql',import.meta.url),'utf8');
const before=`CREATE TABLE life_projects(user_id TEXT NOT NULL,id TEXT NOT NULL,title TEXT NOT NULL,status TEXT NOT NULL,archived_at TEXT,period_start TEXT,period_end TEXT,PRIMARY KEY(user_id,id));
CREATE TABLE notes(user_id TEXT,id TEXT,project_id TEXT,body TEXT);
INSERT INTO life_projects VALUES('u','experiment-u','Private title','active',NULL,'2026-11-01','2026-11-30');
INSERT INTO life_projects VALUES('other','goal-other','Other private title','active',NULL,NULL,NULL);
INSERT INTO notes VALUES('u','n','experiment-u','Record retained');`;
const input={reviewedSha:'a'.repeat(40),headSha:'a'.repeat(40),expectedPending:MIGRATION,confirmation:CONFIRMATION,mode:'apply',availableWrites:100000};
// Export the actual migrated SQLite schema and rows, including trigger side effects.
function migratedExport() {
 const db=new DatabaseSync(':memory:');db.exec(before);db.exec(migrationSql);
 const definitions=db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END,name").all();
 const q=x=>'"'+x.replaceAll('"','""')+'"';
 const value=v=>v===null?'NULL':typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
 const sql=[...definitions.filter(x=>x.type==='table').map(x=>x.sql+';')];
 for(const {name,type} of definitions)if(type==='table')for(const row of db.prepare(`SELECT * FROM ${q(name)}`).all())sql.push(`INSERT INTO ${q(name)} VALUES(${Object.values(row).map(value).join(',')});`);
 sql.push(...definitions.filter(x=>x.type!=='table').map(x=>x.sql+';'));db.close();return sql.join('\n');
}
function fixture(overrides={}) {
 const calls=[],logs=[]; let applied=false;
 const adapter={history:async()=>{calls.push('history');return applied?['old.sql',MIGRATION]:['old.sql'];},export:async stage=>{calls.push(stage);return applied?migratedExport():before;},bookmark:async()=>{calls.push('bookmark');return '000000ab-00000000-00000001-abcdef0123456789abcdef0123456789';},apply:async()=>{calls.push('apply');applied=true;},...overrides};
 return {calls,logs,run:values=>runMigration({input:{...input,...values},adapter,migrationSql,expectedHistory:['old.sql'],log:x=>logs.push(x)})};
}
test('only exact reviewed SHA, single pending name, confirmation and modes accepted',()=>{
 for(const changes of [{reviewedSha:'b'.repeat(40)},{expectedPending:'0036_gmail_attention_read_budget.sql'},{confirmation:'yes'},{mode:'retry'},{availableWrites:-1}])assert.throws(()=>validateInputs({...input,...changes}));
 assert.doesNotThrow(()=>validateInputs(input));
});
test('dry-run estimates before writes and does not request bookmark/apply',async()=>{
 const f=fixture();const result=await f.run({mode:'dry-run'});assert.equal(result.applied,false);assert.deepEqual(f.calls,['history','before']);assert.ok(result.estimatedWritesUpper>1024);assert.equal(result.writePermissionVerified,false);
 assert.equal(result.projects,2);
});
test('bookmark then single apply, source counts/hashes integrity and FK validated',async()=>{
 const f=fixture();const result=await f.run();assert.equal(result.applied,true);assert.deepEqual(f.calls,['history','before','bookmark','history','pre-apply','apply','history','after']);assert.equal(result.rows,3);assert.equal(result.foreignKeyViolations,0);
 const serialized=JSON.stringify(f.logs);for(const secret of ['Private title','Other private title','colorId','token'])assert.ok(!serialized.includes(secret));
});
test('wrong history, insufficient budget and changed data stop before apply',async()=>{
 const mismatch=fixture({history:async()=>['unexpected.sql']});await assert.rejects(mismatch.run(),/migration_history_mismatch/);assert.ok(!mismatch.calls.includes('apply'));
 const budget=fixture();await assert.rejects(budget.run({availableWrites:0}),/insufficient_remaining_write_budget/);assert.ok(!budget.calls.includes('bookmark'));
 const changed=fixture({export:async stage=>stage==='pre-apply'?before.replace('Private title','Changed title'):before});await assert.rejects(changed.run(),/database_changed_before_apply/);assert.ok(!changed.calls.includes('apply'));
});
test('permission failure has one attempt and no post-apply processing or retry',async()=>{
 let attempts=0;const f=fixture({apply:async()=>{attempts++;throw new Error('existing_token_permission_denied');}});await assert.rejects(f.run(),/existing_token_permission_denied/);assert.equal(attempts,1);assert.ok(!f.calls.includes('after'));
});
test('post-apply preservation fails closed and no restore is attempted',async()=>{
 const profile=profileMigration(before,migrationSql);assert.throws(()=>verifyAfter(migratedExport().replace('Private title','Lost title'),profile),/source_rows_changed/);
 assert.throws(()=>profileMigration(before,migrationSql+'\n-- unreviewed'),/unreviewed_migration_sql/);
 const bad="INSERT INTO missing_table VALUES('bad');";
 assert.throws(()=>verifyAfter(migratedExport()+bad,profile),/export_integrity_failed/);
});
test('workflow only dispatches, uses existing token, never deploys or creates resources',()=>{
 const workflow=readFileSync(new URL('../.github/workflows/private-project-delete-migration.yml',import.meta.url),'utf8');
 assert.match(workflow,/workflow_dispatch:/);assert.match(workflow,/default: dry-run/);assert.match(workflow,/existing-private-trial-deployment/);assert.doesNotMatch(workflow,/^\s+(?:push|pull_request):/m);
 const script=readFileSync(new URL('../scripts/private-project-delete-migration.mjs',import.meta.url),'utf8');assert.doesNotMatch(script,/'(?:versions|secret|create|restore)'/);assert.match(script,/e04c7fec-66e9-439c-8c06-4ffd786b3bf1/);
});

test('write ceiling stops before bookmark, and pending extras or already applied migration stop before export',async()=>{
 const large=before+"WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<55000) INSERT INTO life_projects(user_id,id,title,status) SELECT 'bulk',CAST(x AS TEXT),'x','active' FROM n;";
 const f=fixture({export:async()=>large});await assert.rejects(f.run(),/write_ceiling_exceeded/);assert.ok(!f.calls.includes('bookmark'));
 for(const history of [['old.sql',MIGRATION],['old.sql','0038_future.sql']]){const f=fixture({history:async()=>history});await assert.rejects(f.run(),/migration_history_mismatch/);assert.ok(!f.calls.includes('before'));}
});
