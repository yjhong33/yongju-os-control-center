import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { oidcWorkerFixture } from './oidc-worker-fixture.mjs';

test('current OIDC Worker applies all migrations once and synthetic project data survives restart', async () => {
  const h = await oidcWorkerFixture();
  try {
    assert.equal((await h.login()).status, 303);
    const before = (await h.db().prepare('SELECT * FROM __drizzle_migrations ORDER BY id').all()).results;
    assert.equal(before.length, JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries.length);
    await h.migrate();
    assert.deepEqual((await h.db().prepare('SELECT * FROM __drizzle_migrations ORDER BY id').all()).results, before);

    const created = await h.fetch('/api/life', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'project', title: '[합성 테스트] migration 보존', status: 'active' }) });
    assert.equal(created.status, 201, await created.clone().text());
    const id = (await created.json()).item.id;
    const project = (await (await h.fetch(`/api/projects/${id}`)).json()).item;
    const saved = await h.fetch(`/api/projects/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedVersion: project.version, nextAction: '[합성 테스트] 재시작 후 유지' }) });
    assert.equal(saved.status, 200, await saved.clone().text());

    await h.reopen();
    assert.equal((await (await h.fetch(`/api/projects/${id}`)).json()).item.nextAction, '[합성 테스트] 재시작 후 유지');
    await h.migrate();
    assert.deepEqual((await h.db().prepare('SELECT * FROM __drizzle_migrations ORDER BY id').all()).results, before);
  } finally {
    await h.close();
  }
});

test('test-data route stays private and serves its owner-scoped read-only APIs', async () => {
  const h = await oidcWorkerFixture();
  try {
    for (const path of ['/test-data', '/api/account/test-data', '/api/account/export']) {
      const denied = await h.fetch(path);
      assert.equal(denied.status, path.startsWith('/api/') ? 401 : 303);
      if (!path.startsWith('/api/')) assert.match(denied.headers.get('location') ?? '', /auth\/login/);
    }

    assert.equal((await h.login()).status, 303);
    const page = await h.fetch('/test-data');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type') ?? '', /text\/html/);
    assert.match(await page.text(), /<h1 class="v2-h1">Test data<\/h1>/);

    const testData = await h.fetch('/api/account/test-data');
    assert.equal(testData.status, 200);
    assert.match(testData.headers.get('cache-control') ?? '', /private, no-store/);
    assert.equal((await testData.json()).count, 0);

    const exportResponse = await h.fetch('/api/account/export');
    assert.equal(exportResponse.status, 200);
    assert.match(exportResponse.headers.get('content-disposition') ?? '', /attachment/);
    assert.match(exportResponse.headers.get('cache-control') ?? '', /private, no-store/);
    const archive = await exportResponse.json();
    assert.equal(archive.format, 'yongju-os-personal-records/v2'); // v2 (2026-11-24): adds 30 Days, profile and an account marker
    assert.deepEqual(archive.records.projects, []);
    assert.ok(!JSON.stringify(archive).includes('OIDC_SESSION_KEY'));
  } finally {
    await h.close();
  }
});
