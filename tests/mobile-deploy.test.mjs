import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {prepareMobileDeploy} from '../scripts/prepare-mobile-deploy.mjs';
import {assertNoPendingD1Migrations,pendingD1Migrations,safeFailure,checkMobileD1Migrations} from '../scripts/assert-mobile-d1-migrations.mjs';

async function fixture(t) {
  const rootDir = await mkdtemp(path.join(tmpdir(), 'yj-mobile-deploy-'));
  t.after(() => rm(rootDir, {recursive:true, force:true}));
  for (const dir of ['scripts', 'drizzle', 'drizzle/meta', 'db', 'dist/server']) await mkdir(path.join(rootDir, dir), {recursive:true});
  const sql = '-- preserved migration';
  const schema = 'export const oldSchema = true;';
  await writeFile(path.join(rootDir, 'drizzle/0000.sql'), sql);
  await writeFile(path.join(rootDir,'db/schema.ts'),schema);
  await writeFile(path.join(rootDir, 'scripts/mobile-deploy-schema.json'), JSON.stringify({'drizzle/0000.sql':createHash('sha256').update(sql).digest('hex'),'db/schema.ts':createHash('sha256').update(schema).digest('hex')}));
  const config = {name:'yongju-os-private-trial',assets:{run_worker_first:true},preview_urls:false,triggers:{crons:['0 1 * * 1','0 15 * * *']},vars:{BE8_NOTION_ENABLED:'disabled'}, d1_databases:[{database_id:'placeholder'}]};
  await writeFile(path.join(rootDir, 'dist/server/wrangler.json'), JSON.stringify(config));
  return {rootDir, accountId:'a'.repeat(32), config};
}
test('deploy preserves remote vars and binds only the existing D1', async t => {
  const f = await fixture(t);
  const config = JSON.parse(await readFile(await prepareMobileDeploy(f), 'utf8'));
  assert.equal(config.keep_vars, true);
  assert.equal(Object.hasOwn(config,'vars'), false);
  assert.equal(config.d1_databases[0].database_id, 'e04c7fec-66e9-439c-8c06-4ffd786b3bf1');
  assert.equal(config.assets.run_worker_first, true);
});
test('changed schema and new migrations stop automatic deployment', async t => {
  const f = await fixture(t);
  await writeFile(path.join(f.rootDir,'drizzle/0000.sql'), '-- changed');
  await assert.rejects(prepareMobileDeploy(f), /separately reviewed/);
  await writeFile(path.join(f.rootDir,'drizzle/0000.sql'), '-- preserved migration');
  await writeFile(path.join(f.rootDir,'drizzle/0001.sql'), '-- new');
  await assert.rejects(prepareMobileDeploy(f), /New migrations/);
});
test('reviewed additive migrations and the exact private-trial schedules pass without disabling schema checks', async t => {
  const f=await fixture(t),newSql='CREATE TABLE approved_addition(id TEXT PRIMARY KEY);',newSchema='export const newSchema = true;',snapshot='{}',journal='{"entries":[]}';
  await writeFile(path.join(f.rootDir,'drizzle/0001_reviewed.sql'),newSql);
  await writeFile(path.join(f.rootDir,'drizzle/meta/0017_snapshot.json'),snapshot);
  await writeFile(path.join(f.rootDir,'drizzle/meta/_journal.json'),journal);
  await writeFile(path.join(f.rootDir,'db/schema.ts'),newSchema);
  const hash=value=>createHash('sha256').update(value).digest('hex');
  await writeFile(path.join(f.rootDir,'scripts/mobile-deploy-migrations.json'),JSON.stringify({baseSchemaSha256:hash('export const oldSchema = true;'),schemaSha256:hash(newSchema),files:{'db/schema.ts':hash(newSchema),'drizzle/0001_reviewed.sql':hash(newSql),'drizzle/meta/0017_snapshot.json':hash(snapshot),'drizzle/meta/_journal.json':hash(journal)}}));
  const out=JSON.parse(await readFile(await prepareMobileDeploy(f),'utf8'));
  assert.deepEqual(out.triggers.crons,['0 1 * * 1','0 15 * * *']);
  assert.equal(out.d1_databases[0].migrations_dir,path.join(f.rootDir,'drizzle'));
  await writeFile(path.join(f.rootDir,'drizzle/0001_reviewed.sql'),'changed');
  await assert.rejects(prepareMobileDeploy(f),/Reviewed migration/);
});
test('other Worker, public asset gate, routes and missing account are rejected', async t => {
  const f = await fixture(t);
  await assert.rejects(prepareMobileDeploy({...f,accountId:''}), /account ID/);
  for (const patch of [{name:'another-site'},{preview_urls:true},{assets:{run_worker_first:false}},{routes:['example.com/*']},{triggers:{crons:['*/5 * * * *']}}]) {
    await writeFile(path.join(f.rootDir,'dist/server/wrangler.json'),JSON.stringify({...f.config,...patch}));
    await assert.rejects(prepareMobileDeploy(f));
  }
});
test('deployment migration preflight rejects pending remote migrations and accepts an empty pending list', () => {
  const pending='Migrations to be applied:\n│ Name │\n│ 0021_future.sql │';
  assert.deepEqual(pendingD1Migrations(pending),['0021_future.sql']);
  assert.throws(()=>assertNoPendingD1Migrations(pending),/Unapplied D1 migrations/);
  assert.equal(assertNoPendingD1Migrations('No migrations to apply.'),true);
});
test('migration preflight diagnostics preserve provider reason while redacting credential material',()=>{
  const message=safeFailure({status:1,stderr:'Error: permission denied; credential-value Authorization: Bearer hidden-bearer'}, {CLOUDFLARE_API_TOKEN:'credential-value'});
  assert.match(message,/permission denied/);
  assert.doesNotMatch(message,/hidden-bearer|credential-value/);
  assert.match(message,/Bearer \[redacted\]/);
});
test('CI migration preflight requires and uses its separate D1-read-only credential',()=>{
  const saved={GITHUB_ACTIONS:process.env.GITHUB_ACTIONS,CLOUDFLARE_API_TOKEN:process.env.CLOUDFLARE_API_TOKEN,CLOUDFLARE_D1_READ_TOKEN:process.env.CLOUDFLARE_D1_READ_TOKEN};
  try{
    process.env.GITHUB_ACTIONS='true';process.env.CLOUDFLARE_API_TOKEN='deploy-only';delete process.env.CLOUDFLARE_D1_READ_TOKEN;
    assert.throws(()=>checkMobileD1Migrations({configPath:'config.json',run:()=>{throw Error('must not execute without read token');}}),/CLOUDFLARE_D1_READ_TOKEN is required/);
    process.env.CLOUDFLARE_D1_READ_TOKEN=' read-\nonly \r\n';let childEnv;
    assert.equal(checkMobileD1Migrations({configPath:'config.json',run:(_cmd,_args,options)=>{childEnv=options.env;return{status:0,stdout:'No migrations to apply.'};}}),true);
    assert.equal(childEnv.CLOUDFLARE_API_TOKEN,'read-only');
    assert.equal(childEnv.CLOUDFLARE_D1_READ_TOKEN,' read-\nonly \r\n');
  }finally{
    for(const [key,value] of Object.entries(saved)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
  }
});
