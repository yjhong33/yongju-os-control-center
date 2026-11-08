// Personal OS adapters without a server: the live HTTP adapter against a fake fetch shaped like
// docs/contracts/personal-os.md, the demo adapter's habit additions, and the error → recovery mapping the UI uses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createHttpAdapter, describeApiError, parseFaultSpec } from '../lib/personal-os/http-adapter.mjs';
import { createDemoAdapter } from '../lib/personal-os/demo-adapter.mjs';
import { HABITS } from '../lib/personal-os/model.mjs';

const TODAY = '2026-11-09';
const habits = HABITS.map((h, order) => ({ ...h, order }));
function fakeApi() {
  const calls = []; const list = [...habits];
  const fetchImpl = async (url, init = {}) => {
    const method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method, url, body });
    if (url.endsWith('personal-os/bootstrap')) return Response.json({ projectId: 'p 1', decisionId: 'd1', period: {}, habits, today: TODAY });
    if (url.endsWith('/experiment')) return Response.json({ projectId:'p 1',decisionId:'d1',period:{},habits:list,today:TODAY });
    if (url.endsWith('/occurrences')) return Response.json({date:body.date});
    if (url.endsWith('/habits') && method==='GET') return Response.json(list);
    if (url.includes('/day')) return Response.json({ tasks: [], habitLogs: {}, reflections: {}, decision: {}, decisionSavedAt: null });
    if (url.endsWith('/habits') && method === 'POST') { const added={ id: 'h-new', name: body.name, short: body.name, slot: body.slot, order: body.order };list.push(added);return Response.json(added); }
    if (url.includes('/logs/')) return Response.json({ state: body.state, causes: body.causes ?? [] });
    return Response.json({ error: { code: 'not_found', message: 'x' } }, { status: 404 });
  };
  return { calls, fetchImpl };
}

test('live adapter: one bootstrap, encoded paths, habits kept in sync, every write carries a UUID', async () => {
  const { calls, fetchImpl } = fakeApi();
  const live = createHttpAdapter({ fetchImpl, baseUrl: '/api/life' });
  await Promise.all([live.load(TODAY), live.getHabits()]);
  assert.equal(calls.filter(c => c.url.endsWith('bootstrap')).length, 1);
  assert.ok(calls.some(c => c.url === `/api/life/projects/p%201/day?date=${TODAY}`));
  const added = await live.createHabit({ name: '읽기', slot: 'evening' });
  assert.equal(calls.at(-1).body.order, 5);
  assert.deepEqual((await live.getHabits()).map(h => h.id), [...habits.map(h => h.id), added.id]);
  await live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'success' });
  assert.equal(calls.at(-1).body.causes, undefined, 'causes are sent only for failure');
  for (const c of calls.filter(c => c.method !== 'GET')) assert.match(c.body.clientMutationId, /^[0-9a-f-]{36}$/);
});

test('live adapter: errors become typed ApiError (status 0 for network, JSON-less bodies too)', async () => {
  await assert.rejects(createHttpAdapter({ fetchImpl: async () => { throw new TypeError('offline'); } }).load(TODAY), e => e instanceof ApiError && e.status === 0);
  await assert.rejects(createHttpAdapter({ fetchImpl: async () => new Response('<html>', { status: 502 }) }).load(TODAY), e => e.status === 502 && e.code === 'http_error');
  const { fetchImpl } = fakeApi();
  await assert.rejects(createHttpAdapter({ fetchImpl }).updateTask('nope', { title: 'x' }), e => e.status === 404 && e.code === 'not_found');
});

test('live adapter: a failed bootstrap is not cached', async () => {
  let fail = true; const { fetchImpl } = fakeApi();
  const live = createHttpAdapter({ fetchImpl: async (u, i) => (fail ? Response.json({ error: { code: 'unauthorized' } }, { status: 401 }) : fetchImpl(u, i)) });
  await assert.rejects(live.load(TODAY), e => e.status === 401);
  fail = false;
  assert.deepEqual((await live.load(TODAY)).tasks, []);
});

test('describeApiError → one recovery action per status', () => {
  const d = s => describeApiError(new ApiError(s, 'x', 'x'));
  assert.deepEqual([0, 409, 500].map(s => d(s).retryable), [true, true, true]);
  assert.deepEqual([400, 401, 404].map(s => d(s).retryable), [false, false, false]);
  assert.equal(d(401).signIn, true);
  assert.equal(describeApiError({ status: 500 }).retryable, true, 'plain objects with a status (demo fault) map too');
});

test('fault spec: listed statuses only, writes-only scope, bootstrap counts as a read', async () => {
  assert.equal(parseFaultSpec('418'), null);
  assert.equal(parseFaultSpec('writes:500')('GET'), null);
  assert.deepEqual(parseFaultSpec('writes:500')('PUT'), { status: 500 });
  const { fetchImpl } = fakeApi();
  const live = createHttpAdapter({ fetchImpl, fault: parseFaultSpec('writes:500') });
  assert.deepEqual((await live.load(TODAY)).tasks, []);
  await assert.rejects(live.setHabitLog({ habitId: 'wake', date: TODAY, state: 'success' }), e => e.status === 500);
});

test('demo adapter: habit list and creation (validated, idempotent by clientMutationId)', async () => {
  const demo = createDemoAdapter({ today: TODAY, latencyMs: 0, seed: false });
  assert.equal((await demo.getHabits()).length, 5);
  await assert.rejects(demo.createHabit({ name: ' ', slot: 'evening' }));
  await assert.rejects(demo.createHabit({ name: '읽기', slot: 'night' }));
  const a = await demo.createHabit({ name: ' 읽기 ', slot: 'evening', clientMutationId: 'm1' });
  const b = await demo.createHabit({ name: ' 읽기 ', slot: 'evening', clientMutationId: 'm1' });
  assert.deepEqual(a, b); assert.equal(a.name, '읽기'); assert.equal(a.order, 5);
  assert.equal((await demo.getHabits()).length, 6);
});
