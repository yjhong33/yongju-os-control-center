// Live HTTP adapter ↔ real Codex request handler (lib/personal-os/http.mjs) over in-memory SQLite.
// Proves the adapter keeps the demo adapter's interface/response shapes, persists across a
// "refresh" (new adapter instance), and surfaces 400/401/404/409/500/network as typed errors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { createMigratedD1, applySqlFile } from './d1-test-helper.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';
import { createDemoAdapter } from '../lib/personal-os/demo-adapter.mjs';
import { ApiError, createHttpAdapter, describeApiError, parseFaultSpec } from '../lib/personal-os/http-adapter.mjs';
import { emptyDecision, emptyReflection } from '../lib/personal-os/model.mjs';

const TODAY = '2026-11-09';
const now = () => new Date('2026-11-09T12:00:00Z');

function setup(t, { user = 'alice' } = {}) {
  const { sqlite, binding } = createMigratedD1();
  for (const file of readdirSync(new URL('../drizzle/', import.meta.url)).filter(f => /^(?!0000)\d{4}.*\.sql$/.test(f)).sort()) applySqlFile(sqlite, new URL('../drizzle/' + file, import.meta.url));
  t.after(() => sqlite.close());
  const state = { user, db: binding, requests: [] };
  const fetchImpl = async (url, init = {}) => {
    state.requests.push({ url, method: init.method ?? 'GET' });
    const request = new Request(new URL(url, 'https://example.test'), init);
    return handlePersonalOsRequest(request, { db: state.db, getUser: async () => (state.user ? { userId: state.user } : null), now });
  };
  const adapter = (options = {}) => createHttpAdapter({ fetchImpl, ...options });
  return { sqlite, state, adapter };
}

test('load bootstraps once and returns the demo load() shape with explicit user seed', async t => {
  const { adapter, state } = setup(t);
  const live = adapter();
  const [a, b] = await Promise.all([live.load(TODAY), live.load(TODAY)]);
  assert.deepEqual(a, b);
  assert.equal(a.tasks.length >= 8, true);
  assert.deepEqual({ ...a, tasks: [] }, await createDemoAdapter({ today: TODAY, seed: false, latencyMs: 0 }).load());
  assert.equal(state.requests.filter(r => r.url.endsWith('personal-os/bootstrap')).length, 1);
  assert.ok(live.getSession().projectId);
});

test('record → refresh (new adapter) → the same values come back from the API', async t => {
  const { adapter } = setup(t);
  const first = adapter();
  await first.load(TODAY);
  const task = await first.createTask({ title: '  내일 행동 ', dueDate: TODAY, priority: true, clientMutationId: crypto.randomUUID() });
  const done = await first.updateTask(task.id, { status: 'completed', completedOn: TODAY }, crypto.randomUUID());
  await first.setHabitLog({ habitId: 'wake', date: TODAY, state: 'failure', causes: ['피곤', '피곤'], clientMutationId: crypto.randomUUID() });
  await first.setHabitLog({ habitId: 'water', date: '2026-11-08', state: 'not_applicable', causes: ['환경'], clientMutationId: crypto.randomUUID() });
  const reflection = { answers: [' a\n', '', '', ' 회피 원문 ', '', '산책'], freeText: '  일기\n원문  ' };
  await first.saveReflection(TODAY, reflection, crypto.randomUUID());
  const decision = await first.saveDecision({ ...emptyDecision(), options: '삼성디스플레이 / Lam Research' }, crypto.randomUUID());

  const refreshed = await adapter().load(TODAY);
  assert.deepEqual(refreshed.tasks.find(t => t.id === done.id), done);
  assert.equal(done.title, '내일 행동');
  assert.deepEqual(refreshed.habitLogs, { 'wake:2026-11-09': { state: 'failure', causes: ['피곤'] }, 'water:2026-11-08': { state: 'not_applicable', causes: [] } });
  assert.deepEqual(refreshed.reflections[TODAY], reflection);
  assert.deepEqual(refreshed.decision, decision.decision);
  assert.equal(refreshed.decisionSavedAt, decision.savedAt);
});

test('mutation responses match the demo adapter for the same inputs', async t => {
  const { adapter } = setup(t);
  const live = adapter(); await live.load(TODAY);
  const demo = createDemoAdapter({ today: TODAY, seed: false, latencyMs: 0 });
  const input = { title: 'task', dueDate: null, priority: false };
  const [l, d] = [await live.createTask({ ...input }), await demo.createTask({ ...input })];
  assert.deepEqual({ ...l, id: d.id }, d);
  for (const state of ['success', 'failure', 'not_applicable', 'unknown']) {
    const args = { habitId: 'nails', date: TODAY, state, causes: state === 'failure' ? ['지루함'] : [] };
    assert.deepEqual(await live.setHabitLog(args), await demo.setHabitLog(args));
  }
  const r = { answers: emptyReflection().answers, freeText: 'x' };
  assert.deepEqual(await live.saveReflection(TODAY, r), await demo.saveReflection(TODAY, r));
  assert.deepEqual((await live.deleteTask(l.id)), { id: l.id, deleted: true });
  assert.equal((await adapter().load(TODAY)).tasks.some(t => t.id === l.id), false);
});

test('undo path: unknown deletes the row; a retry with the same UUID replays and never double-writes', async t => {
  const { adapter } = setup(t);
  const live = adapter(); await live.load(TODAY);
  const id = crypto.randomUUID();
  await live.setHabitLog({ habitId: 'exercise', date: TODAY, state: 'success', clientMutationId: id });
  await live.setHabitLog({ habitId: 'exercise', date: TODAY, state: 'unknown', clientMutationId: crypto.randomUUID() });
  assert.deepEqual((await adapter().load(TODAY)).habitLogs, {});
  // Late retry of the first request (same UUID) returns its original response without re-writing.
  assert.deepEqual(await live.setHabitLog({ habitId: 'exercise', date: TODAY, state: 'success', clientMutationId: id }), { state: 'success', causes: [] });
  assert.deepEqual((await adapter().load(TODAY)).habitLogs, {});
});

test('past-date edits persist; future record dates are rejected as 400', async t => {
  const { adapter } = setup(t);
  const live = adapter(); await live.load(TODAY);
  await live.setHabitLog({ habitId: 'wake', date: '2026-11-06', state: 'success' });
  assert.deepEqual((await adapter().load('2026-11-06')).habitLogs['wake:2026-11-06'], { state: 'success', causes: [] });
  await assert.rejects(live.setHabitLog({ habitId: 'wake', date: '2026-11-10', state: 'success' }), e => e instanceof ApiError && e.status === 400);
});

test('server errors become typed ApiError with status and contract code', async t => {
  const { adapter, state } = setup(t);
  const live = adapter(); await live.load(TODAY);
  await assert.rejects(live.updateTask('00000000-0000-4000-8000-000000000000', { title: 'x' }), e => e.status === 404 && e.code === 'not_found');
  await assert.rejects(live.createTask({ title: '   ' }), e => e.status === 400 && e.code === 'invalid_input');
  await assert.rejects(live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'failure', causes: ['없는 원인'] }), e => e.status === 400);
  state.user = null;
  await assert.rejects(live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'success' }), e => e.status === 401 && e.code === 'unauthorized');
  await assert.rejects(adapter().load(TODAY), e => e.status === 401);
  state.user = 'alice'; state.db = undefined;
  await assert.rejects(live.saveReflection(TODAY, emptyReflection()), e => e.status === 500 && e.code === 'internal_error');
});

test('network failure → status 0; a failed request does not consume its UUID so the retry succeeds', async t => {
  const { adapter, state } = setup(t);
  let offline = false;
  const base = adapter(); await base.load(TODAY);
  const projectSession = base.getSession();
  const live = createHttpAdapter({
    fetchImpl: async (url, init) => {
      if (offline) throw new TypeError('Failed to fetch');
      return handlePersonalOsRequest(new Request(new URL(url, 'https://example.test'), init), { db: state.db, getUser: async () => ({ userId: 'alice' }), now });
    },
  });
  await live.load(TODAY);
  assert.equal(live.getSession().projectId, projectSession.projectId);
  const id = crypto.randomUUID();
  offline = true;
  await assert.rejects(live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'success', clientMutationId: id }), e => e instanceof ApiError && e.status === 0);
  offline = false;
  assert.deepEqual(await live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'success', clientMutationId: id }), { state: 'success', causes: [] });
  assert.deepEqual((await adapter().load(TODAY)).habitLogs['wake:2026-11-09'], { state: 'success', causes: [] });
});

test('a failed bootstrap is retried on the next load instead of being cached', async t => {
  const { adapter, state } = setup(t);
  state.user = null;
  const live = adapter();
  await assert.rejects(live.load(TODAY), e => e.status === 401);
  state.user = 'alice';
  assert.ok((await live.load(TODAY)).tasks.length >= 8);
});

test('non-JSON error bodies (proxy pages) still produce a typed error', async () => {
  const live = createHttpAdapter({ fetchImpl: async () => new Response('<html>bad gateway</html>', { status: 502 }) });
  await assert.rejects(live.load(TODAY), e => e instanceof ApiError && e.status === 502 && e.code === 'http_error');
});

test('describeApiError maps each status to the restore/retry UX', () => {
  const d = s => describeApiError(new ApiError(s, 'x', 'x'));
  assert.deepEqual([d(0).retryable, d(0).signIn], [true, false]);
  assert.deepEqual([d(401).retryable, d(401).signIn], [false, true]);
  assert.equal(d(404).retryable, false);
  assert.equal(d(400).retryable, false);
  assert.equal(d(409).retryable, true);
  assert.equal(d(500).retryable, true);
  assert.equal(describeApiError(new Error('boom')).retryable, true);
  for (const s of [0, 400, 401, 404, 409, 500]) assert.match(d(s).message, /·/);
});

test('local fault injection: only listed statuses, optional writes-only scope', async () => {
  assert.equal(parseFaultSpec(null), null);
  assert.equal(parseFaultSpec('418'), null);
  assert.equal(parseFaultSpec('reads:500'), null);
  assert.deepEqual(parseFaultSpec('network')('GET'), { status: 0 });
  assert.equal(parseFaultSpec('writes:500')('GET'), null);
  assert.deepEqual(parseFaultSpec('writes:500')('PUT'), { status: 500 });
  let calls = 0;
  const live = createHttpAdapter({ fetchImpl: async () => { calls += 1; return Response.json({}); }, fault: parseFaultSpec('401') });
  await assert.rejects(live.load(TODAY), e => e.status === 401 && e.code === 'unauthorized');
  assert.equal(calls, 0, 'an injected fault never reaches the server');
});

test('writes-only fault keeps loading (incl. bootstrap POST) working and fails saves only', async t => {
  const { state } = setup(t);
  const fetchImpl = async (url, init) => handlePersonalOsRequest(new Request(new URL(url, 'https://example.test'), init), { db: state.db, getUser: async () => ({ userId: 'alice' }), now });
  const live = createHttpAdapter({ fetchImpl, fault: parseFaultSpec('writes:500') });
  assert.ok((await live.load(TODAY)).tasks.length >= 8);
  await assert.rejects(live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'success' }), e => e.status === 500);
});
