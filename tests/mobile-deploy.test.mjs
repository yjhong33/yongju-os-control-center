import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {prepareMobileDeploy} from '../scripts/prepare-mobile-deploy.mjs';

async function fixture(t) {
  const rootDir = await mkdtemp(path.join(tmpdir(), 'yj-mobile-deploy-'));
  t.after(() => rm(rootDir, {recursive:true, force:true}));
  for (const dir of ['scripts', 'drizzle', 'db', 'dist/server']) await mkdir(path.join(rootDir, dir), {recursive:true});
  const sql = '-- preserved migration';
  await writeFile(path.join(rootDir, 'drizzle/0000.sql'), sql);
  await writeFile(path.join(rootDir, 'scripts/mobile-deploy-schema.json'), JSON.stringify({'drizzle/0000.sql':createHash('sha256').update(sql).digest('hex')}));
  const config = {name:'yongju-os-private-trial',assets:{run_worker_first:true},preview_urls:false,vars:{BE8_NOTION_ENABLED:'disabled'}, d1_databases:[{database_id:'placeholder'}]};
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
test('other Worker, public asset gate, routes and missing account are rejected', async t => {
  const f = await fixture(t);
  await assert.rejects(prepareMobileDeploy({...f,accountId:''}), /account ID/);
  for (const patch of [{name:'another-site'},{preview_urls:true},{assets:{run_worker_first:false}},{routes:['example.com/*']}]) {
    await writeFile(path.join(f.rootDir,'dist/server/wrangler.json'),JSON.stringify({...f.config,...patch}));
    await assert.rejects(prepareMobileDeploy(f));
  }
});
