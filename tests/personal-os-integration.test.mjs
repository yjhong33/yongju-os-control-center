import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createMigratedD1, applySqlFile } from './d1-test-helper.mjs';
import { createPersonalOsStore } from '../lib/personal-os/store.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';
import { recurrenceMatches, computeInsights, EXPERIMENT } from '../lib/personal-os/model.mjs';
const m = (body = {}) => ({ ...body, clientMutationId: crypto.randomUUID() });
const now = () => new Date('2026-11-20T12:00:00Z');
function setup(t) {
  const { sqlite, binding } = createMigratedD1();
  for (const file of readdirSync(new URL('../drizzle/', import.meta.url)).filter(f => /^000[1-6].*sql$/.test(f)).sort()) applySqlFile(sqlite, new URL('../drizzle/' + file, import.meta.url));
  t.after(() => sqlite.close());
  const store = createPersonalOsStore(binding, 'a', { now });
  const call = async (path, method, body, user = 'a', db = binding) => {
    const r = await handlePersonalOsRequest(new Request('https://test/api/life/' + path, { method, ...(body ? { body: JSON.stringify(body) } : {}) }), { db, getUser: async () => user ? { userId: user } : null, now });
    return { status: r.status, data: await r.json() };
  };
  return { store, sqlite, binding, call };
}

test('user seed contains eight real tasks, Critical stays open, deletion never reseeds', async t => {
  const { store, sqlite } = setup(t); const { projectId } = await store.bootstrap(m());
  let tasks = await store.tasks(projectId); assert.equal(tasks.length, 8);
  const critical = tasks.find(t => t.title === '자동 말림 포장재 사업계획서 최종 완성');
  assert.equal(critical.priorityLevel, 'critical'); assert.equal(critical.priority, true); assert.equal(critical.status, 'open'); assert.equal(critical.dueDate, '2026-11-06');
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_recurrences').get().n, 2);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_reflection_analysis').get().n, 0);
  await store.deleteTask(critical.id, m()); await store.bootstrap(m());
  tasks = await store.tasks(projectId); assert.equal(tasks.length, 7); assert.equal(tasks.some(t => t.id === critical.id), false);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_habits').get().n, 5);
});

test('daily and weekly rules generate isolated occurrences without changing past completion', async t => {
  const { store, sqlite } = setup(t); const { projectId } = await store.bootstrap(m());
  const rule = await store.createRecurrence(projectId, m({ title: 'interval', frequency: 'daily', interval: 2, startDate: '2026-11-06' }));
  await Promise.all([store.materialize(projectId, m({ date: '2026-11-08' })), store.materialize(projectId, m({ date: '2026-11-08' }))]);
  let tasks = await store.tasks(projectId); const occurrence = tasks.find(t => t.recurrenceId === rule.id && t.dueDate === '2026-11-08'); assert.ok(occurrence);
  await store.updateTask(occurrence.id, m({ status: 'completed', completedOn: '2026-11-08' }));
  await store.materialize(projectId, m({ date: '2026-11-09' })); await store.materialize(projectId, m({ date: '2026-11-10' }));
  tasks = await store.tasks(projectId);
  assert.equal(tasks.filter(t => t.recurrenceId === rule.id).length, 2);
  assert.equal(tasks.find(t => t.id === occurrence.id).status, 'completed');
  const next = tasks.find(t => t.recurrenceId === rule.id && t.dueDate === '2026-11-10'); assert.equal(next.status, 'open');
  await store.deleteTask(next.id, m()); await store.materialize(projectId, m({ date: '2026-11-10' }));
  assert.equal((await store.tasks(projectId)).some(t => t.id === next.id), false);
  await store.updateRecurrence(rule.id, m({ active: false })); await store.materialize(projectId, m({ date: '2026-11-12' }));
  assert.equal((await store.tasks(projectId)).some(t => t.recurrenceId === rule.id && t.dueDate === '2026-11-12'), false);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_occurrences WHERE user_id = ? AND rule_id = ? AND occurrence_date = ?').get('a', rule.id, '2026-11-08').n, 1);
  const weekly = { active: true, startDate: '2026-11-06', frequency: 'weekly', interval: 2, weekdays: [1, 5] };
  assert.equal(recurrenceMatches(weekly, '2026-11-06'), true); assert.equal(recurrenceMatches(weekly, '2026-11-09'), false); assert.equal(recurrenceMatches(weekly, '2026-11-16'), true);
});

test('rule and habit API validation, foreign ownership and anonymous requests are enforced', async t => {
  const { store, call } = setup(t); const { projectId } = await store.bootstrap(m());
  const rule = await store.createRecurrence(projectId, m({ title: 'rule', frequency: 'daily', startDate: '2026-11-06' }));
  for (const [path, method, body] of [
    [`projects/${projectId}/recurrences`, 'GET'], [`projects/${projectId}/recurrences`, 'POST', m({ title: 'x', frequency: 'daily', startDate: '2026-11-06' })],
    [`projects/${projectId}/occurrences`, 'POST', m({ date: '2026-11-20' })], [`recurrences/${rule.id}`, 'PATCH', m({ active: false })],
    ['habits/wake', 'PATCH', m({ name: 'edited' })], [`projects/${projectId}/habit-records?from=2026-11-06&to=2026-11-20`, 'GET'],
  ]) { assert.equal((await call(path, method, body, 'b')).status, 404, path); assert.equal((await call(path, method, body, null)).status, 401, path); }
  for (const patch of [{ interval: 0 }, { frequency: 'monthly' }, { startDate: '2026-02-30' }, { active: 'yes' }, { frequency: 'weekly', weekdays: [7] }]) assert.equal((await call(`recurrences/${rule.id}`, 'PATCH', m(patch))).status, 400);
  assert.equal((await call(`projects/${projectId}/occurrences`, 'POST', m({ date: '2026-11-21' }))).status, 400);
  assert.equal((await call('habits/wake', 'PATCH', m({ slot: 'invalid' }))).status, 400);
});

test('habit edit preserves dated logs, accepts product states, records timestamps and UUID identity', async t => {
  const { store, sqlite } = setup(t); const { projectId } = await store.bootstrap(m());
  const h = await store.createHabit(projectId, m({ name: 'reading', slot: 'evening', order: 7 }));
  const input = m({ state: 'completed' }); await store.setHabitLog(h.id, '2026-11-19', input);
  const first = { ...sqlite.prepare('SELECT * FROM personal_os_habit_logs WHERE user_id = ? AND habit_id = ?').get('a', h.id) };
  assert.ok(first.id); assert.ok(first.created_at); assert.ok(first.updated_at);
  await store.updateHabit(h.id, m({ name: 'read slowly', slot: 'morning' }));
  await store.setHabitLog(h.id, '2026-11-19', m({ state: 'failed', causes: ['환경'] }));
  const records = await store.habitRecords(projectId, '2026-11-19', '2026-11-20');
  assert.equal(records[0].state, 'failed'); assert.equal(records[0].id, first.id); assert.equal(records[0].createdAt, first.created_at);
  assert.equal((await store.habits(projectId)).find(x => x.id === h.id).name, 'read slowly');
  await store.setHabitLog(h.id, '2026-11-20', m({ state: 'not_applicable' }));
  await store.setHabitLog(h.id, '2026-11-19', m({ state: 'unconfirmed' }));
  assert.deepEqual((await store.load(projectId)).habitLogs[`${h.id}:2026-11-20`], { state: 'not_applicable', causes: [] });
  assert.equal((await store.load(projectId)).habitLogs[`${h.id}:2026-11-19`], undefined);
});

test('recurrence transaction failure rolls back occurrence, task and receipt then retry recovers', async t => {
  const { store, call, binding, sqlite } = setup(t); const { projectId } = await store.bootstrap(m());
  const input = m({ date: '2026-11-20' });
  const failing = { prepare: (...args) => binding.prepare(...args), batch: statements => binding.batch([...statements, binding.prepare('INSERT INTO absent VALUES (1)')]) };
  const before = (await store.tasks(projectId)).length;
  assert.equal((await call(`projects/${projectId}/occurrences`, 'POST', input, 'a', failing)).status, 500);
  assert.equal((await store.tasks(projectId)).length, before);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?').get('a', input.clientMutationId).n, 0);
  assert.equal((await call(`projects/${projectId}/occurrences`, 'POST', input)).status, 200);
  assert.equal((await store.tasks(projectId)).length, before + 2); // Friday: daily + weekly.
});

test('metrics retain original formula and expose date checks, streaks and saved reflection coverage', () => {
  const logs = { 'wake:2026-11-06': { state: 'success' }, 'wake:2026-11-07': { state: 'success' }, 'wake:2026-11-08': { state: 'failure', causes: ['환경'] }, 'wake:2026-11-09': { state: 'not_applicable' } };
  const insights = computeInsights({ logs, endDate: '2026-11-09', reflections: { '2026-11-09': { answers: ['', '', '', 'raw', '', ''], freeText: '' } }, tasks: [{ status: 'completed', dueDate: '2026-11-06' }, { status: 'open', dueDate: '2026-11-07' }], experiment: EXPERIMENT });
  assert.equal(insights.habits[0].rate, 2 / 3); assert.equal(insights.habits[0].coverage, 1); assert.equal(insights.taskRate, 0.5);
  assert.equal(insights.checks.length, 4); assert.deepEqual(insights.reflections, { recorded: 1, days: 4 }); assert.equal(insights.ready, true);
  assert.equal(computeInsights({ endDate: '2026-11-09' }).ready, false);
});

test('0006 is additive and preserves old personal records without manufactured audit values', async t => {
  const { sqlite } = createMigratedD1(); t.after(() => sqlite.close());
  for (const f of readdirSync(new URL('../drizzle/', import.meta.url)).filter(f => /^000[1-5].*sql$/.test(f)).sort()) applySqlFile(sqlite, new URL('../drizzle/' + f, import.meta.url));
  const original = '{"answers":[" raw ","","","","",""],"freeText":" untouched "}';
  sqlite.prepare('INSERT INTO personal_os_reflections (user_id, project_id, entry_date, data_json) VALUES (?, ?, ?, ?)').run('legacy', 'p', '2026-11-06', original);
  const file = new URL('../drizzle/0006_next_master_chief.sql', import.meta.url);
  assert.doesNotMatch(readFileSync(file, 'utf8'), /\b(DROP|DELETE|UPDATE|RENAME)\b/i); applySqlFile(sqlite, file);
  const row = sqlite.prepare('SELECT * FROM personal_os_reflections').get(); assert.equal(row.data_json, original); assert.equal(row.created_at, null); assert.equal(row.updated_at, null);
});


test('ended experiments do not spawn new recurring work or auto-complete overdue tasks', async t => {
  const { store, binding } = setup(t); const { projectId } = await store.bootstrap(m());
  const after = createPersonalOsStore(binding, 'a', { now: () => new Date('2026-12-07T00:00:00Z') });
  await after.materialize(projectId, m({ date: '2026-12-06' }));
  const tasks = await after.tasks(projectId); assert.equal(tasks.length, 8); assert.equal(tasks.find(t => t.priorityLevel === 'critical').status, 'open');
});
