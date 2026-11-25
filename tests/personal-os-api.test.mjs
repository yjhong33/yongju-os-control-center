import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createMigratedD1, applySqlFile } from './d1-test-helper.mjs';
import { createPersonalOsStore } from '../lib/personal-os/store.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';
import { createDemoAdapter } from '../lib/personal-os/demo-adapter.mjs';
import { computeInsights, emptyDecision, EXPERIMENT } from '../lib/personal-os/model.mjs';
const now = () => new Date('2026-11-09T12:00:00Z');
const mutation = (body = {}) => ({ ...body, clientMutationId: crypto.randomUUID() });
function setup(t) {
  const { sqlite, binding } = createMigratedD1();
  for (const file of readdirSync(new URL('../drizzle/', import.meta.url)).filter(f => /^(?!0000)\d{4}.*\.sql$/.test(f)).sort()) applySqlFile(sqlite, new URL('../drizzle/' + file, import.meta.url));
  t.after(() => sqlite.close());
  const store = createPersonalOsStore(binding, 'alice', { now });
  const call = async (path, method = 'GET', body, user = 'alice', database = binding, clock = now) => {
    const response = await handlePersonalOsRequest(new Request('https://example.test/api/life/' + path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), { db: database, getUser: async () => user ? { userId: user } : null, now: clock });
    return { status: response.status, data: await response.json(), headers: response.headers };
  };
  return { sqlite, binding, store, call };
}

test('bootstrap is concurrent-safe, user-isolated and seeds only the eight user-supplied tasks', async t => {
  const { store, sqlite, binding } = setup(t);
  const seeds = await Promise.all([store.bootstrap(mutation()), store.bootstrap(mutation())]);
  assert.deepEqual(seeds[0], seeds[1]);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM life_projects').get().n, 1);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_habits').get().n, 5);
  const data = await store.load(seeds[0].projectId);
  assert.equal(data.tasks.length, 8);
  assert.deepEqual({ ...data, tasks: [] }, await createDemoAdapter({ today: '2026-11-09', seed: false, latencyMs: 0 }).load());
  const bob = await createPersonalOsStore(binding, 'bob', { now }).bootstrap(mutation());
  assert.notEqual(bob.projectId, seeds[0].projectId);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_habits').get().n, 10);
});

test('API persists adapter-compatible task, habit, reflection and decision after store recreation', async t => {
  const { store, call, binding } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const demo = createDemoAdapter({ today: '2026-11-09', seed: false, latencyMs: 0 });
  const input = mutation({ title: '  task  ', dueDate: '2026-11-06', priority: true });
  const task = await call(`projects/${id}/tasks`, 'POST', input); assert.equal(task.status, 200);
  const expected = await demo.createTask(input); assert.deepEqual({ ...task.data, id: expected.id }, expected);
  const completed = await call(`tasks/${task.data.id}`, 'PATCH', mutation({ status: 'completed' })); assert.equal(completed.data.completedOn, '2026-11-09');
  await call('habits/wake/logs/2026-11-08', 'PUT', mutation({ state: 'failure', causes: ['피곤', '피곤'] }));
  await call('habits/wake/logs/2026-11-09', 'PUT', mutation({ state: 'success' }));
  const reflection = { answers: [' a\n', '', '', ' 원문\n회피 ', '', ''], freeText: '  \n원문😀\n ' };
  assert.deepEqual((await call(`projects/${id}/reflections/2026-11-09`, 'PUT', mutation(reflection))).data, reflection);
  const yesterday = { answers: Array(6).fill(' yesterday '), freeText: '어제' };
  await call(`projects/${id}/reflections/2026-11-08`, 'PUT', mutation(yesterday));
  const decision = { ...emptyDecision(), options: '  A\nB  ' };
  const saved = await call(`decisions/${id}`, 'PUT', mutation(decision)); assert.deepEqual(saved.data.decision, decision);
  const loaded = await createPersonalOsStore(binding, 'alice', { now }).load(id);
  assert.deepEqual(loaded.tasks.find(t => t.id === completed.data.id), completed.data); assert.deepEqual(loaded.reflections['2026-11-09'], reflection);
  assert.deepEqual(loaded.reflections['2026-11-08'], yesterday);
  assert.deepEqual(loaded.habitLogs['wake:2026-11-08'], { state: 'failure', causes: ['피곤'] });
  assert.deepEqual(loaded.habitLogs['wake:2026-11-09'], { state: 'success', causes: [] });
  assert.equal(loaded.decisionSavedAt, saved.data.savedAt); assert.deepEqual(loaded.decision, decision);
});

test('all resource routes enforce session ownership and authentication before DB', async t => {
  const { store, call } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const task = await store.createTask(id, mutation({ title: 'private' }));
  const requests = [
    [`projects/${id}/day`], [`projects/${id}/experiment`], [`projects/${id}/tasks`], [`projects/${id}/tasks`, 'POST', mutation({ title: 'x' })],
    [`projects/${id}/habits`], [`projects/${id}/habits`, 'POST', mutation({ name: 'x', slot: 'morning', order: 0 })],
    [`projects/${id}/habit-logs?from=2026-11-06&to=2026-11-09`], [`projects/${id}/insights`],
    [`projects/${id}`, 'PATCH', mutation({ periodStart: '2026-11-06', periodEnd: '2026-12-05' })],
    [`projects/${id}/reflections/2026-11-09`, 'PUT', mutation({ answers: Array(6).fill(''), freeText: 'x' })],
    [`tasks/${task.id}`, 'PATCH', mutation({ status: 'completed' })], [`tasks/${task.id}`, 'DELETE', mutation()],
    ['habits/wake/logs/2026-11-09', 'PUT', mutation({ state: 'success' })], [`decisions/${id}`], [`decisions/${id}`, 'PUT', mutation(emptyDecision())],
  ];
  for (const [path, method, body] of requests) {
    assert.equal((await call(path, method, body, 'bob')).status, 404, path);
    assert.equal((await call(path, method, body, null, null)).status, 401, path);
  }
  assert.equal((await call('personal-os/bootstrap', 'GET', undefined, null, null)).status, 401);
});

test('same mutation UUID replays first result across retries, races, endpoints and users', async t => {
  const { store, call, binding, sqlite } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const input = mutation({ title: 'once' });
  const results = await Promise.all([store.createTask(id, input), store.createTask(id, input)]); assert.deepEqual(results[0], results[1]);
  assert.deepEqual(await store.createTask(id, { ...input, title: 'changed' }), results[0]);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_tasks').get().n, 9);
  const del = mutation(); const [a, b] = await Promise.all([call(`tasks/${results[0].id}`, 'DELETE', del), call(`tasks/${results[0].id}`, 'DELETE', del)]); assert.deepEqual(a, b); assert.equal(a.status, 200);
  assert.deepEqual(await store.saveDecision(id, { ...input }), results[0]);
  const bob = createPersonalOsStore(binding, 'bob', { now }); const seed = await bob.bootstrap(mutation());
  assert.notEqual((await bob.createTask(seed.projectId, input)).id, results[0].id);
});

test('habit upsert unique, unknown deletes without becoming failure and undo replay is stable', async t => {
  const { store, sqlite } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const input = mutation({ state: 'success' });
  await store.setHabitLog('wake', '2026-11-09', input);
  await store.setHabitLog('wake', '2026-11-09', mutation({ state: 'failure', causes: ['환경'] }));
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_habit_logs').get().n, 1);
  assert.deepEqual(await store.setHabitLog('wake', '2026-11-09', mutation({ state: 'unknown' })), { state: 'unknown', causes: [] });
  assert.deepEqual((await store.load(id)).habitLogs, {});
  assert.deepEqual(await store.setHabitLog('wake', '2026-11-09', input), { state: 'success', causes: [] });
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_habit_logs').get().n, 0);
});

test('validation rejects enums, dates, causes, missing UUID and malformed source without persisting', async t => {
  const { store, call, sqlite } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const cases = [
    ['habits/wake/logs/2026-11-10', 'PUT', mutation({ state: 'success' })],
    ['habits/wake/logs/2026-11-02', 'PUT', mutation({ state: 'success' })],
    ['habits/wake/logs/2026-02-30', 'PUT', mutation({ state: 'success' })],
    ['habits/wake/logs/2026-11-09', 'PUT', mutation({ state: 'other' })],
    ['habits/wake/logs/2026-11-09', 'PUT', mutation({ state: 'failure', causes: ['invalid'] })],
    [`projects/${id}/tasks`, 'POST', mutation({ title: 'x', status: 'overdue' })],
    [`projects/${id}/tasks`, 'POST', mutation({ title: 'x', priority: 'yes' })],
    [`projects/${id}/tasks`, 'POST', { title: 'x' }],
    [`projects/${id}/tasks`, 'POST', mutation({ title: 'x', userId: 'bob' })],
    [`projects/${id}/tasks`, 'POST', mutation({ title: 'x', recurrence: 'weekly' })],
    [`projects/${id}/reflections/2026-11-09`, 'PUT', mutation({ answers: ['one'], freeText: 'x' })],
    [`projects/${id}/insights?range=8`, 'GET'],
    [`projects/${id}/habit-logs?from=2026-11-09&to=2026-11-08`, 'GET'],
  ];
  for (const [path, method, body] of cases) assert.equal((await call(path, method, body)).status, 400, path);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_mutations').get().n, 1);
});

test('KST midnight controls today, completedOn, Day N and future rejection', async t => {
  const { binding, store, call } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  for (const [instant, today, dayN, permitted] of [['2026-11-06T14:59:59Z', '2026-11-06', 1, 400], ['2026-11-06T15:00:00Z', '2026-11-07', 2, 200]]) {
    const clock = () => new Date(instant);
    const metadata = (await call(`projects/${id}/experiment`, 'GET', undefined, 'alice', binding, clock)).data;
    assert.equal(metadata.today, today); assert.equal(metadata.day.dayN, dayN);
    assert.equal((await call('habits/wake/logs/2026-11-07', 'PUT', mutation({ state: 'success' }), 'alice', binding, clock)).status, permitted);
    const task = await createPersonalOsStore(binding, 'alice', { now: clock }).createTask(id, mutation({ title: 'done', status: 'completed' })); assert.equal(task.completedOn, today);
  }
});

test('insights exactly reuse model metrics and verbatim avoidance evidence', async t => {
  const { store } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  for (const [d, state] of [['2026-11-06', 'success'], ['2026-11-07', 'failure'], ['2026-11-08', 'failure'], ['2026-11-09', 'not_applicable']]) {
    await store.setHabitLog('wake', d, mutation({ state, causes: state === 'failure' ? ['피곤'] : [] }));
  }
  await store.saveReflection(id, '2026-11-09', mutation({ answers: ['', '', '', ' 회피 원문 ', '', ''], freeText: '' }));
  const data = await store.load(id);
  for (const range of [7, 30]) assert.deepEqual(await store.insights(id, String(range)), computeInsights({ habits: await store.habits(id), logs: data.habitLogs, tasks: data.tasks, reflections: data.reflections, endDate: '2026-11-09', range, experiment: EXPERIMENT }));
});

test('failed D1 batch rolls back mutation receipt and source edits; generic 500 keeps internals private', async t => {
  const { store, binding, sqlite, call } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const original = { answers: Array(6).fill(' original '), freeText: '원문' };
  await store.saveReflection(id, '2026-11-09', mutation(original));
  const failing = { prepare: (...args) => binding.prepare(...args), batch: statements => binding.batch([...statements, binding.prepare('INSERT INTO nonexistent_table VALUES (1)')]) };
  const body = mutation({ answers: Array(6).fill('changed'), freeText: 'changed' });
  const response = await call(`projects/${id}/reflections/2026-11-09`, 'PUT', body, 'alice', failing);
  assert.equal(response.status, 500); assert.equal(JSON.stringify(response.data).includes('nonexistent'), false);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_mutations WHERE client_mutation_id = ?').get(body.clientMutationId).n, 0);
  assert.deepEqual((await store.load(id)).reflections['2026-11-09'], original);
  assert.equal((await call(`projects/${id}/day`, 'GET', undefined, 'alice', null)).status, 500);
});

test('period edits, habit creation, task filters and state transitions persist; overdue remains derived', async t => {
  const { store, call } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const period = await call(`projects/${id}`, 'PATCH', mutation({ periodStart: '2026-11-05', periodEnd: '2026-12-04' })); assert.equal(period.status, 200);
  assert.equal((await store.metadata(id)).day.dayN, 5);
  const habit = await call(`projects/${id}/habits`, 'POST', mutation({ name: 'new', slot: 'allday', order: 6 })); assert.equal(habit.status, 200);
  assert.equal((await store.habits(id)).length, 6);
  const task = await store.createTask(id, mutation({ title: 'late', dueDate: '2026-11-06' }));
  assert.equal((await store.tasks(id, { overdue: 'true' }))[0].status, 'open');
  await store.updateTask(task.id, mutation({ status: 'completed' }));
  const reopened = await store.updateTask(task.id, mutation({ status: 'open' })); assert.equal(reopened.completedOn, null);
  const held = await store.updateTask(task.id, mutation({ status: 'on_hold' })); assert.equal(held.completedOn, null);
  assert.equal((await store.tasks(id, { overdue: 'true' })).some(t => t.id === task.id), false);
});

test('migration is additive and preserves pre-migration legacy data and old queries', async t => {
  const { sqlite, binding } = createMigratedD1(); t.after(() => sqlite.close());
  const files = readdirSync(new URL('../drizzle/', import.meta.url)).filter(f => /^(?!0000|0026|0036)\d{4}.*\.sql$/.test(f)).sort();
  for (const file of files) applySqlFile(sqlite, new URL('../drizzle/' + file, import.meta.url));
  sqlite.exec("INSERT INTO life_projects (id,user_id,title,status,created_at,updated_at) VALUES ('legacy','alice','legacy','active','old','old')");
  sqlite.exec("INSERT INTO life_goals (id,user_id,title,status,created_at,updated_at) VALUES ('old-goal','alice','10년 계획','active','old','old')");
  const before = sqlite.prepare("SELECT * FROM life_projects WHERE id = 'legacy'").get();
  const file = readdirSync(new URL('../drizzle/', import.meta.url)).find(f => /^0026.*sql$/.test(f));
  const sql = readFileSync(new URL('../drizzle/' + file, import.meta.url), 'utf8');
  assert.doesNotMatch(sql.replace(/ON UPDATE no action ON DELETE no action/gi, ''), /\b(DROP|DELETE|UPDATE|RENAME)\b/i);
  applySqlFile(sqlite, new URL('../drizzle/' + file, import.meta.url));
  const { period_start, period_end, ...after } = sqlite.prepare("SELECT * FROM life_projects WHERE id = 'legacy'").get();
  assert.deepEqual(after, { ...before }); assert.equal(period_start, null); assert.equal(period_end, null);
  applySqlFile(sqlite,new URL('../drizzle/0036_projects_v2.sql',import.meta.url));
  const store = createPersonalOsStore(binding, 'alice', { now }); const seed = await store.bootstrap(mutation());
  assert.equal(sqlite.prepare('SELECT goal_id FROM life_projects WHERE user_id = ? AND id = ?').get('alice', seed.projectId).goal_id, 'old-goal');
  assert.equal(sqlite.prepare('SELECT updated_at FROM life_goals WHERE id = ?').get('old-goal').updated_at, 'old');
  const { createLifeDataStore } = await import('../lib/life/life-data-store.mjs');
  const oldClient = await createLifeDataStore(binding).listByUser('alice');
  assert.equal(oldClient.projects.find(p => p.id === 'legacy').title, 'legacy');
});

// Pause immediately before the transactional batch to exercise real read/write interleavings.
function pauseBatch(binding) {
  let release, entered;
  const gate = new Promise(resolve => { release = resolve; });
  const reached = new Promise(resolve => { entered = resolve; });
  return {
    db: { prepare: (...args) => binding.prepare(...args), async batch(statements) { entered(); await gate; return binding.batch(statements); } },
    reached, release: () => release(),
  };
}

test('bootstrap is a UUID-idempotent POST; GET and invalid/anonymous writes never seed', async t => {
  const { call, store, sqlite } = setup(t);
  const get = await call('personal-os/bootstrap');
  assert.equal(get.status, 405); assert.equal(get.headers.get('Allow'), 'POST');
  assert.equal((await call('personal-os/bootstrap', 'POST', {})).status, 400);
  assert.equal((await call('personal-os/bootstrap', 'POST', mutation(), null)).status, 401);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM life_projects').get().n, 0);
  const input = mutation();
  const [first, duplicate] = await Promise.all([call('personal-os/bootstrap', 'POST', input), call('personal-os/bootstrap', 'POST', input)]);
  assert.equal(first.status, 200); assert.deepEqual(first, duplicate);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_mutations').get().n, 1);
  await store.updatePeriod(first.data.projectId, mutation({ periodStart: '2026-11-05', periodEnd: '2026-12-04' }));
  assert.deepEqual((await call('personal-os/bootstrap', 'POST', input)).data, first.data);
  const fresh = await call('personal-os/bootstrap', 'POST', mutation());
  assert.equal(fresh.data.period.start, '2026-11-05');
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM life_projects').get().n, 1);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_habits').get().n, 5);
});

test('failed bootstrap batch rolls back all seeds and UUID; retry succeeds', async t => {
  const { call, binding, sqlite } = setup(t); const input = mutation();
  const failing = { prepare: (...args) => binding.prepare(...args), batch: statements => binding.batch([...statements, binding.prepare('INSERT INTO absent_table VALUES (1)')]) };
  assert.equal((await call('personal-os/bootstrap', 'POST', input, 'alice', failing)).status, 500);
  for (const table of ['life_goals', 'life_projects', 'personal_os_habits', 'personal_os_decisions', 'personal_os_mutations']) assert.equal(sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0, table);
  assert.equal((await call('personal-os/bootstrap', 'POST', input)).status, 200);
});

test('UUID upper/lowercase are one mutation; no duplicate creation', async t => {
  const { call, store, sqlite } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const input = mutation({ title: 'only once' });
  const a = await call(`projects/${id}/tasks`, 'POST', input);
  const b = await call(`projects/${id}/tasks`, 'POST', { ...input, clientMutationId: input.clientMutationId.toUpperCase() });
  assert.deepEqual(a.data, b.data); assert.equal(b.status, 200);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_tasks').get().n, 9);
});

test('a delayed task edit cannot resurrect a concurrently deleted task or consume its UUID', async t => {
  const { store, call, binding, sqlite } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const task = await store.createTask(id, mutation({ title: 'delete wins' }));
  const pause = pauseBatch(binding); t.after(pause.release);
  const input = mutation({ title: 'stale edit' });
  const edit = call(`tasks/${task.id}`, 'PATCH', input, 'alice', pause.db);
  await pause.reached;
  assert.equal((await call(`tasks/${task.id}`, 'DELETE', mutation())).status, 200);
  pause.release();
  assert.equal((await edit).status, 404);
  assert.equal((await store.tasks(id)).length, 8);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?').get('alice', input.clientMutationId).n, 0);
});

test('concurrent task edits reject stale snapshots with 409; first successful edit remains stored', async t => {
  const { store, call, binding, sqlite } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  const task = await store.createTask(id, mutation({ title: 'original' }));
  const pause = pauseBatch(binding); t.after(pause.release);
  const input = mutation({ priority: true });
  const delayed = call(`tasks/${task.id}`, 'PATCH', input, 'alice', pause.db);
  await pause.reached;
  const winner = await call(`tasks/${task.id}`, 'PATCH', mutation({ title: 'concurrent title' }));
  pause.release();
  const stale = await delayed;
  assert.equal(stale.status, 409); assert.equal(stale.data.error.code, 'conflict');
  assert.deepEqual((await store.tasks(id))[0], winner.data);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?').get('alice', input.clientMutationId).n, 0);
  const retry = await call(`tasks/${task.id}`, 'PATCH', input);
  assert.equal(retry.status, 200); assert.equal(retry.data.title, 'concurrent title'); assert.equal(retry.data.priority, true);
});

test('one request uses one KST instant when wall clock crosses midnight during validation', async t => {
  const { store, call, binding } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  let calls = 0;
  const clock = () => { calls += 1; return new Date(calls === 1 ? '2026-11-06T14:59:59.999Z' : '2026-11-06T15:00:00Z'); };
  const result = await call(`projects/${id}/experiment`, 'GET', undefined, 'alice', binding, clock);
  assert.equal(result.data.today, '2026-11-06'); assert.equal(result.data.day.dayN, 1); assert.equal(calls, 1);
});


test('task creation accepts only explicit enum strings; null cannot bypass validation', async t => {
  const { store, call } = setup(t); const { projectId: id } = await store.bootstrap(mutation());
  for (const status of [null, false, 0, '', 'overdue', 'success']) {
    assert.equal((await call(`projects/${id}/tasks`, 'POST', mutation({ title: 'invalid status', status }))).status, 400);
  }
  assert.equal((await store.tasks(id)).length, 8);
});
