import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createMigratedD1, applySqlFile } from './d1-test-helper.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';

const mutation = body => ({ ...body, clientMutationId: crypto.randomUUID() });
const fixedNow = () => new Date('2026-11-20T12:00:00Z');

function setup(t) {
  const { sqlite, binding } = createMigratedD1();
  for (const file of readdirSync(new URL('../drizzle/', import.meta.url)).filter(name => /^(?!0000)\d{4}.*sql$/.test(name)).sort()) applySqlFile(sqlite, new URL(`../drizzle/${file}`, import.meta.url));
  t.after(() => sqlite.close());
  const call = async (path, method = 'GET', body, user = 'alice') => {
    const response = await handlePersonalOsRequest(new Request(`https://test/api/life/${path}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) }), {
      db: binding, getUser: async () => user ? { userId: user } : null, now: fixedNow,
    });
    return { status: response.status, data: await response.json() };
  };
  return { sqlite, call };
}

test('weekly reflection is owner-scoped, idempotent and persistent through the project API', async t => {
  const { sqlite, call } = setup(t);
  const bootstrap = await call('personal-os/bootstrap', 'POST', mutation({}));
  const id = bootstrap.data.projectId;
  const path = `projects/${id}/insights?view=weekly-reflection&weekStart=2026-11-16`;
  assert.equal((await call(path)).data, null);
  const draft = { weekStart: '2026-11-16', goal: '정리', achievements: '원문 성취', failures: '원문 실패', nextActions: '다음 행동', freeText: '자유 기록\n그대로' };
  const request = mutation(draft);
  assert.deepEqual((await call(`projects/${id}/insights?view=weekly-reflection`, 'PUT', request)).data, draft);
  assert.deepEqual((await call(path)).data, draft);
  assert.deepEqual((await call(`projects/${id}/insights?view=weekly-reflection`, 'PUT', { ...request, freeText: '다른 값' })).data, draft);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_weekly_reflections WHERE user_id=? AND project_id=?').get('alice', id).n, 1);
  assert.equal((await call(path, 'GET', undefined, 'bob')).status, 404);
  assert.equal((await call(path, 'GET', undefined, null)).status, 401);
});

test('weekly reflection validates Monday week keys and preserves project ownership', async t => {
  const { call } = setup(t);
  const { data: { projectId } } = await call('personal-os/bootstrap', 'POST', mutation({}));
  assert.equal((await call(`projects/${projectId}/insights?view=weekly-reflection&weekStart=2026-11-15`)).status, 400);
  assert.equal((await call(`projects/${projectId}/insights?view=weekly-reflection`, 'PUT', mutation({ weekStart: '2026-11-16', goal: 2, achievements: '', failures: '', nextActions: '', freeText: '' }))).status, 400);
  assert.equal((await call('projects/not-owned/insights?view=weekly-reflection&weekStart=2026-11-16')).status, 404);
});
