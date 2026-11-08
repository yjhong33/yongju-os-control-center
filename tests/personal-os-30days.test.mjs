import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { applySqlFile, createMigratedD1 } from './d1-test-helper.mjs';
import { createPersonalOsStore } from '../lib/personal-os/store.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';
import { applySql, migrationCommand, selectSql } from '../scripts/migrate-30days-legacy.mjs';

const at = value => () => new Date(value);
const mutation = body => ({ ...body, clientMutationId: crypto.randomUUID() });
function fixture(t, now = at('2026-11-09T12:00:00.000Z')) {
  const { sqlite, binding } = createMigratedD1();
  for (const file of readdirSync(new URL('../drizzle/', import.meta.url)).filter(name => /^(?!0000)\d{4}.*\.sql$/.test(name)).sort()) applySqlFile(sqlite, new URL(`../drizzle/${file}`, import.meta.url));
  t.after(() => sqlite.close());
  const call = async (path, method = 'GET', body, userId = 'alice', clock = now) => {
    const response = await handlePersonalOsRequest(new Request(`https://example.test/api/life/${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), { db: binding, getUser: async () => userId ? { userId } : null, now: clock });
    return { status: response.status, data: await response.json() };
  };
  return { sqlite, binding, call, now };
}
async function seed(binding, now) { return createPersonalOsStore(binding, 'alice', { now }).bootstrap(mutation({})); }

test('30 Days endpoints use additive item rows and retain idempotent edits, archive and undo', async t => {
  const { call, binding, sqlite } = fixture(t); const { projectId } = await seed(binding, at('2026-11-09T12:00:00.000Z'));
  const initial = await call(`30days/projects/${projectId}/day`);
  assert.equal(initial.status, 200); assert.equal(initial.data.experiment.dayNumber, 4); assert.equal(initial.data.items.length, 5);
  const itemId = initial.data.items[0].id;
  const checkBody = mutation({ done: true });
  assert.deepEqual(await call(`30days/items/${itemId}/checks/2026-11-09`, 'PUT', checkBody), await call(`30days/items/${itemId}/checks/2026-11-09`, 'PUT', checkBody));
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_day_checks WHERE user_id = ? AND item_id = ? AND date = ?').get('alice', itemId, '2026-11-09').count, 1);
  const renamed = await call(`30days/items/${itemId}`, 'PATCH', mutation({ label: '수정된 항목' }));
  assert.equal(renamed.data.label, '수정된 항목'); assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_day_item_revisions WHERE user_id = ? AND item_id = ?').get('alice', itemId).count, 1);
  const archive = await call(`30days/items/${itemId}`, 'DELETE', mutation({})); assert.deepEqual(archive.data, { id: itemId, archived: true });
  const archivedView = await call(`30days/projects/${projectId}/day`); assert.equal(archivedView.data.items.some(item => item.id === itemId), false);
  assert.deepEqual((await call(`30days/items/${itemId}/restore`, 'POST', mutation({}))).data, { id: itemId, restored: true });
  assert.equal((await call(`30days/projects/${projectId}/day`)).data.items.some(item => item.id === itemId), true);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_habits WHERE user_id = ?').get('alice').count, 5);
});

test('30 Days reflection and weekly keep preserve raw text and round-trip', async t => {
  const { call, binding } = fixture(t); const { projectId } = await seed(binding, at('2026-11-09T12:00:00.000Z'));
  const raw = '  원문\n그대로 😀  ';
  const saved = await call(`30days/projects/${projectId}/reflections/2026-11-09`, 'PUT', mutation({ body: raw }));
  assert.equal(saved.status, 200); assert.equal(saved.data.body, raw);
  await call(`30days/projects/${projectId}/weekly/2026-11-09`, 'PUT', mutation({ kept: true }));
  const loaded = await call(`30days/projects/${projectId}/day`);
  assert.deepEqual(loaded.data.reflection, saved.data); assert.equal(loaded.data.weekly.kept, true);
});

test('30 Days boundary dates follow KST and edits reject dates older than yesterday', async t => {
  const clock = at('2026-11-08T15:30:00.000Z'); // Seoul 2026-11-09 00:30
  const { call, binding } = fixture(t, clock); const { projectId } = await seed(binding, clock);
  const view = await call(`30days/projects/${projectId}/day`); const itemId = view.data.items[0].id;
  assert.equal(view.data.date, '2026-11-09'); assert.equal(view.data.experiment.dayNumber, 4);
  assert.equal((await call(`30days/items/${itemId}/checks/2026-11-08`, 'PUT', mutation({ done: true }))).status, 200);
  assert.equal((await call(`30days/items/${itemId}/checks/2026-11-07`, 'PUT', mutation({ done: true }))).status, 403);
  assert.equal((await call(`30days/projects/${projectId}/reflections/2026-11-07`, 'PUT', mutation({ body: 'old' }))).status, 403);
  assert.equal((await call(`30days/items/${itemId}/checks/2026-11-10`, 'PUT', mutation({ done: true }))).status, 403);
  const morning = at('2026-11-09T23:59:00.000Z'); // Seoul 2026-11-10 08:59
  assert.equal((await call(`30days/projects/${projectId}/day`, 'GET', undefined, 'alice', morning)).data.date, '2026-11-10');
  assert.equal((await call(`30days/projects/${projectId}/day`, 'GET', undefined, 'alice', morning)).data.experiment.dayNumber, 5);
});

test('30 Days APIs are authenticated, owner-scoped and validate limits', async t => {
  const { call, binding } = fixture(t); const { projectId } = await seed(binding, at('2026-11-09T12:00:00.000Z'));
  const itemId = (await call(`30days/projects/${projectId}/day`)).data.items[0].id;
  assert.equal((await call(`30days/items/${itemId}`, 'PATCH', mutation({ label: 'foreign' }), 'bob')).status, 404);
  assert.equal((await call(`30days/projects/${projectId}/day`, 'GET', undefined, null)).status, 401);
  assert.equal((await call(`30days/projects/${projectId}/reflections/2026-11-09`, 'PUT', mutation({ body: 'x'.repeat(5001) }))).status, 422);
  assert.equal((await call(`30days/items/${itemId}/checks/2026-11-09`, 'PUT', mutation({ done: 'yes' }))).status, 422);
  for (let index = 0; index < 7; index += 1) assert.equal((await call(`30days/projects/${projectId}/items`, 'POST', mutation({ label: `Extra ${index}` }))).status, 200);
  assert.equal((await call(`30days/projects/${projectId}/items`, 'POST', mutation({ label: 'Too many' }))).status, 409);
  assert.equal((await call(`30days/items/${itemId}`, 'DELETE', mutation({}))).status, 200);
});

test('bootstrap copies only equivalent completed legacy habit checks and retains the source row', async t => {
  const { call, binding, sqlite } = fixture(t); const { projectId } = await seed(binding, at('2026-11-09T12:00:00.000Z'));
  sqlite.prepare(`INSERT INTO personal_os_habit_logs (user_id, habit_id, project_id, log_date, state, causes_json, note, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'success', '[]', NULL, ?, ?)`).run('alice', 'wake', projectId, '2026-11-08', '2026-11-08T12:00:00.000Z', '2026-11-08T12:00:00.000Z');
  const before = sqlite.prepare('SELECT count(*) AS count FROM personal_os_habit_logs WHERE user_id = ?').get('alice').count;
  await createPersonalOsStore(binding, 'alice', { now: at('2026-11-09T12:00:00.000Z') }).bootstrap(mutation({}));
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_habit_logs WHERE user_id = ?').get('alice').count, before);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_day_checks WHERE user_id = ? AND item_id = ? AND date = ?').get('alice', 'wake', '2026-11-08').count, 1);
  assert.equal((await call(`30days/projects/${projectId}/day?date=2026-11-08`)).data.items[0].done, true);
});

test('legacy migration dry-run is read-only, defaults local and apply is additive/idempotent', async t => {
  const { call, binding, sqlite } = fixture(t); const { projectId } = await seed(binding, at('2026-11-09T12:00:00.000Z'));
  sqlite.prepare(`INSERT INTO personal_os_habit_logs (user_id, habit_id, project_id, log_date, state, causes_json, note, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'success', '[]', NULL, ?, ?)`).run('alice', 'wake', projectId, '2026-11-08', '2026-11-08T12:00:00.000Z', '2026-11-08T12:00:00.000Z');
  const options = migrationCommand([]);
  assert.equal(options.apply, false); assert.match(options.database, /yongju-os-private-trial/); assert.throws(() => migrationCommand(['--remote']), /local/);
  assert.equal(migrationCommand(['--dry-run']).apply, false); assert.throws(() => migrationCommand(['--dry-run', '--apply']), /Choose either/);
  const before = sqlite.prepare('SELECT count(*) AS count FROM personal_os_day_checks WHERE user_id = ?').get('alice').count;
  const plan = sqlite.prepare(selectSql).all();
  assert.equal(plan.find(row => row.userId === 'alice')?.completedChecksToCopy, 1);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_day_checks WHERE user_id = ?').get('alice').count, before);
  sqlite.exec(applySql); sqlite.exec(applySql);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_day_checks WHERE user_id = ? AND item_id = ? AND date = ?').get('alice', 'wake', '2026-11-08').count, 1);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM personal_os_habit_logs WHERE user_id = ?').get('alice').count, 1);
  assert.equal((await call(`30days/projects/${projectId}/day?date=2026-11-08`)).data.items[0].done, true);
});
