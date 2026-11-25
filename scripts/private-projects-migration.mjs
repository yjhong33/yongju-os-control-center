import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const MIGRATION = '0036_projects_v2.sql';
export const CONFIRMATION = 'APPLY 0036_projects_v2 TO yongju-os-private-trial';
const TARGET = 'yongju-os-private-trial';
// Reviewed custom SQL includes the kind CHECK and legacy/calendar triggers.
const REVIEWED_SQL_HASH = '1af6452592e7e163eb011ad2c6e99682519fc223bda4f282dec4ea05e9fcc8f1';
const hash = value => createHash('sha256').update(value).digest('hex');
const quote = name => '"' + name.replaceAll('"','""') + '"';
const fail = code => { throw new Error(code); };

export function validateInputs(input) {
  if (!/^[a-f0-9]{40}$/.test(input.reviewedSha ?? '') || input.reviewedSha !== input.headSha) fail('reviewed_sha_mismatch');
  if (input.expectedPending !== MIGRATION) fail('unexpected_pending_input');
  if (input.confirmation !== CONFIRMATION) fail('confirmation_mismatch');
  if (!['dry-run','apply'].includes(input.mode)) fail('invalid_mode');
  if (!Number.isSafeInteger(input.availableWrites) || input.availableWrites < 0 || input.availableWrites > 100000) fail('invalid_write_budget');
}

function openExport(sql) {
  const db = new DatabaseSync(':memory:');
  try { db.exec(sql); check(db); return db; } catch { db.close(); fail('export_integrity_failed'); }
}
function check(db) {
  if (db.prepare('PRAGMA integrity_check').all().some(row => Object.values(row)[0] !== 'ok')) fail('integrity_failed');
  if (db.prepare('PRAGMA foreign_key_check').all().length) fail('foreign_key_failed');
}
function capture(db, definitions) {
  const tables = definitions ?? db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations' ORDER BY name").all().map(({name}) => ({ name, columns:db.prepare(`PRAGMA table_info(${quote(name)})`).all().map(x=>x.name) }));
  return tables.map(({name,columns}) => {
    const digest = createHash('sha256'); let count = 0;
    const fields = columns.map(quote).join(',');
    for (const row of db.prepare(`SELECT ${fields} FROM ${quote(name)} ORDER BY ${fields}`).iterate()) {
      digest.update(JSON.stringify(row, (_,v)=>typeof v === 'bigint'?`${v}n`:v)); digest.update('\n'); count++;
    }
    return {name,columns,count,sha256:digest.digest('hex')};
  });
}
function schema(db) {
  return db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type,name").all();
}
export function profileMigration(exportSql, migrationSql) {
  if (hash(migrationSql) !== REVIEWED_SQL_HASH) fail('unreviewed_migration_sql');
  const db = openExport(exportSql);
  try {
    const before = capture(db);
    const count = table => Number(db.prepare(`SELECT count(*) n FROM ${quote(table)}`).get().n);
    const projects = count('life_projects'), calendarEvents = count('calendar_events');
    const legacyHabits = Number(db.prepare("SELECT count(*) n FROM life_projects WHERE id LIKE 'experiment-%'").get().n);
    db.exec(migrationSql); check(db);
    if (JSON.stringify(capture(db,before)) !== JSON.stringify(before)) fail('source_rows_changed_in_dry_run');
    const indices = table => db.prepare(`PRAGMA index_list(${quote(table)})`).all().length;
    // Deliberately conservative: count index inserts and both removal/insertion for every update index.
    // D1 billing is authoritative; SQLite total_changes does not count index writes.
    const ddlReserve = 1024;
    const estimatedWritesUpper = 2*projects + calendarEvents + legacyHabits*(1+2*indices('life_projects')) + calendarEvents*(1+2*indices('calendar_events')) + ddlReserve;
    return { before, afterSchema:schema(db), estimate:{projects,legacyHabits,calendarEvents,estimatedWritesUpper,ddlReserve,writePermissionVerified:false} };
  } finally { db.close(); }
}
export function verifyAfter(exportSql, profile) {
  const db = openExport(exportSql);
  try {
    if (JSON.stringify(capture(db,profile.before)) !== JSON.stringify(profile.before)) fail('source_rows_changed');
    if (JSON.stringify(schema(db)) !== JSON.stringify(profile.afterSchema)) fail('post_schema_mismatch');
    return {tables:profile.before.length,rows:profile.before.reduce((n,t)=>n+t.count,0),integrity:'ok',foreignKeyViolations:0};
  } finally {db.close();}
}
export function checkHistory(actual, expected) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) fail('migration_history_mismatch');
}
export async function runMigration({input,adapter,migrationSql,expectedHistory,log=()=>{}}) {
  validateInputs(input);
  checkHistory(await adapter.history(), expectedHistory);
  const before = await adapter.export('before');
  const profile = profileMigration(before,migrationSql);
  log({stage:'dry-run',...profile.estimate});
  if (input.mode === 'dry-run') return {applied:false,...profile.estimate};
  if (input.availableWrites < profile.estimate.estimatedWritesUpper + 5000) fail('insufficient_remaining_write_budget');
  const bookmark = await adapter.bookmark();
  if (!/^[a-f0-9]{8}-[a-f0-9]{8}-[a-f0-9]{8}-[a-f0-9]{32}$/i.test(bookmark ?? '')) fail('invalid_time_travel_bookmark');
  log({stage:'recovery-point',bookmark,recordedAt:new Date().toISOString()});
  checkHistory(await adapter.history(),expectedHistory);
  // Concurrent writes invalidate preservation evidence. Stop rather than retry or restore.
  const fresh = profileMigration(await adapter.export('pre-apply'),migrationSql);
  if (JSON.stringify(fresh) !== JSON.stringify(profile)) fail('database_changed_before_apply');
  log({stage:'applying'});
  await adapter.apply(); // Exactly once. No Worker upload/deploy or automatic retry.
  log({stage:'applied-validating'});
  checkHistory(await adapter.history(),[...expectedHistory,MIGRATION]);
  const verified = verifyAfter(await adapter.export('after'),profile);
  log({stage:'verified',...verified});
  return {applied:true,bookmark,...verified};
}

function command(args) {
  const result = spawnSync('pnpm',['exec','wrangler',...args],{encoding:'utf8',timeout:300000,maxBuffer:32*1024*1024,env:{...process.env,WRANGLER_SEND_METRICS:'false',WRANGLER_WRITE_LOGS:'false'}});
  if (result.status !== 0) {
    // Raw Wrangler output (including export download URLs) never reaches logs.
    const text = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
    const denied = /(?:HTTP[ /:]*(?:401|403)|code:\s*(?:10000|10001|9109)|Authentication error|Authorization error|not authorized|permission denied)/i.test(text);
    fail(denied?'existing_token_permission_denied':'wrangler_operation_failed');
  }
  return result.stdout;
}
function jsonResult(raw) {
  try {return JSON.parse(raw);} catch {fail('invalid_wrangler_json');}
}
function main() {
  const env = process.env;
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || env.GITHUB_REPOSITORY !== 'yjhong33/yongju-os-control-center') fail('workflow_dispatch_only');
  const head = spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'});
  const input = {reviewedSha:env.REVIEWED_SHA,headSha:head.stdout?.trim(),expectedPending:env.EXPECTED_PENDING,confirmation:env.CONFIRMATION,mode:env.MIGRATION_MODE,availableWrites:Number(env.AVAILABLE_WRITES)};
  validateInputs(input);
  if (input.headSha !== env.GITHUB_SHA) fail('workflow_sha_mismatch');
  if (!/^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID ?? '') || !env.CLOUDFLARE_API_TOKEN) fail('existing_cloudflare_credentials_missing');
  const migrationSql = readFileSync(resolve('drizzle',MIGRATION),'utf8');
  if (hash(migrationSql) !== REVIEWED_SQL_HASH) fail('unreviewed_migration_sql');
  const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json','utf8'));
  if (journal.entries.length !== 37 || journal.entries.at(-1).idx !== 36 || `${journal.entries.at(-1).tag}.sql` !== MIGRATION) fail('unexpected_local_journal');
  const expectedHistory = journal.entries.slice(0,-1).map(x=>`${x.tag}.sql`);
  const dir = mkdtempSync(join(tmpdir(),'private-projects-migration-')); chmodSync(dir,0o700);
  try {
    mkdirSync(join(dir,'migrations'),{mode:0o700});
    writeFileSync(join(dir,'migrations',MIGRATION),migrationSql,{mode:0o600});
    const config = join(dir,'wrangler.json');
    writeFileSync(config,JSON.stringify({name:TARGET,account_id:env.CLOUDFLARE_ACCOUNT_ID,compatibility_date:'2026-11-25',d1_databases:[{binding:'DB',database_name:TARGET,database_id:'e04c7fec-66e9-439c-8c06-4ffd786b3bf1',migrations_dir:join(dir,'migrations')}]}),{mode:0o600});
    const base = ['--remote','--config',config];
    const adapter = {
      history(){const rows=jsonResult(command(['d1','execute',TARGET,...base,'--json','--command','SELECT name FROM d1_migrations ORDER BY id'])); if(!Array.isArray(rows)||rows.length!==1||!Array.isArray(rows[0].results)||rows[0].success!==true) fail('invalid_history_result'); return rows[0].results.map(x=>x.name);},
      export(stage){const path=join(dir,`${stage}.sql`);command(['d1','export',TARGET,...base,'--output',path]);chmodSync(path,0o600);return readFileSync(path,'utf8');},
      bookmark(){const data=jsonResult(command(['d1','time-travel','info',TARGET,'--config',config,'--json']));return data.bookmark;},
      apply(){command(['d1','migrations','apply',TARGET,...base]);},
    };
    return runMigration({input,adapter,migrationSql,expectedHistory,log:value=>console.log(JSON.stringify(value))}).finally(()=>rmSync(dir,{recursive:true,force:true}));
  } catch(error){rmSync(dir,{recursive:true,force:true});throw error;}
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  Promise.resolve().then(main).catch(error=>{const allowed=/^[a-z_]+$/.test(error.message)?error.message:'migration_validation_failed';console.error(JSON.stringify({error:allowed,action:'stop_no_retry_no_restore_no_worker_deploy'}));process.exitCode=1;});
}
