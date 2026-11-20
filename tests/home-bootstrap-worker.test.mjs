import test from 'node:test';
import assert from 'node:assert/strict';
import { oidcWorkerFixture } from './oidc-worker-fixture.mjs';

test('built Worker requires verified OIDC and serves owner-scoped bootstrap without provider calls', async () => {
  let providerCalls = 0;
  const h = await oidcWorkerFixture({ outbound: async url => {
    if (/gmail|calendar|weather/.test(url)) { providerCalls++; throw Error('external provider forbidden'); }
    return null;
  } });
  try {
    const anonymous = await h.fetch('/api/home/bootstrap', { headers: { 'x-user-id': 'forged' } });
    assert.equal(anonymous.status, 401);
    assert.equal((await h.login()).status, 303);
    await h.db().prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('other-project','other','PRIVATE FOREIGN DATA','active','1','1')").run();
    const r = await h.fetch('/api/home/bootstrap?date=2026-11-09');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('cache-control'), /no-store/);
    const body = await r.json();
    assert.deepEqual(body.errors, {});
    assert.equal(body.thirtyDays, null);
    assert.equal(body.week.weekStart, '2026-11-09');
    assert.deepEqual(body.life, await (await h.fetch('/api/life?view=home')).json());
    assert.deepEqual(body.tasks, await (await h.fetch('/api/tasks?status=open')).json());
    assert.ok(!JSON.stringify(body).includes('PRIVATE FOREIGN DATA'));
    assert.equal(providerCalls, 0);
    assert.equal((await h.fetch('/api/home/bootstrap?date=2026-02-30')).status, 400);
  } finally { await h.close(); }
});
