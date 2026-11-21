// 30 Days item weekdays (2026-11-21, docs/contracts/thirty-days-item-schedule.md): an item can count only on chosen
// weekdays; a change applies from yesterday (still editable) on, so earlier days keep their rate; off days are not counted, can't be
// checked, show as `na`, and don't break the streak. Migrated SQLite D1, real HTTP handler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { applySqlFile, createMigratedD1 } from './d1-test-helper.mjs';
import { createPersonalOsStore } from '../lib/personal-os/store.mjs';
import { handlePersonalOsRequest } from '../lib/personal-os/http.mjs';

const at = value => () => new Date(value);
const mutation = body => ({ ...body, clientMutationId: crypto.randomUUID() });
// 2026-11-09 is a Monday. 12:00Z = 21:00 KST the same day.
const MON = '2026-11-09T12:00:00.000Z', THU = '2026-11-12T12:00:00.000Z', FRI = '2026-11-13T12:00:00.000Z', SAT = '2026-11-14T12:00:00.000Z', SUN = '2026-11-15T12:00:00.000Z';
const WEEKDAYS = 31, WEEKEND = 96;
function fixture(t) {
  const { sqlite, binding } = createMigratedD1();
  for (const file of readdirSync(new URL('../drizzle/', import.meta.url)).filter(name => /^(?!0000)\d{4}.*\.sql$/.test(name)).sort()) applySqlFile(sqlite, new URL(`../drizzle/${file}`, import.meta.url));
  t.after(() => sqlite.close());
  const call = async (clock, path, method = 'GET', body) => {
    const response = await handlePersonalOsRequest(new Request(`https://example.test/api/life/${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), { db: binding, getUser: async () => ({ userId: 'alice' }), now: at(clock) });
    return { status: response.status, data: await response.json() };
  };
  return { sqlite, binding, call };
}
const seed = binding => createPersonalOsStore(binding, 'alice', { now: at(MON) }).bootstrap(mutation({}));

test('existing items count every day and report weekdays 127; listItems lists everything on the list', async t => {
  const { call, binding } = fixture(t); const { projectId } = await seed(binding);
  const day = (await call(MON, `30days/projects/${projectId}/day`)).data;
  assert.ok(day.items.length > 0 && day.items.every(item => item.weekdays === 127));
  assert.deepEqual(day.listItems.map(item => item.id), day.items.map(item => item.id));
  assert.ok(day.listItems.every(item => item.scheduled === true));
});

test('weekday-only item: off days not listed for checking, not counted, na in history; past days unchanged', async t => {
  const { call, binding, sqlite } = fixture(t); const { projectId } = await seed(binding);
  const before = (await call(MON, `30days/projects/${projectId}/day?historyDays=7`)).data;
  const wake = before.items[0];
  const pastRates = before.calendar.filter(cell => cell.date < '2026-11-08').map(cell => cell.rate);
  const changed = await call(MON, `30days/items/${wake.id}`, 'PATCH', mutation({ weekdays: WEEKDAYS }));
  assert.equal(changed.status, 200); assert.equal(changed.data.weekdays, WEEKDAYS);
  // The change made on Monday 11-09 applies from Sunday 11-08 (yesterday, still editable); earlier days keep their rule.
  const after = (await call(MON, `30days/projects/${projectId}/day?historyDays=7`)).data;
  assert.deepEqual(after.calendar.filter(cell => cell.date < '2026-11-08').map(cell => cell.rate), pastRates);
  assert.equal(after.history.find(row => row.itemId === wake.id).days[5], 'na', 'Sunday 11-08 (yesterday) follows the new Mon–Fri rule');
  assert.equal(after.history.find(row => row.itemId === wake.id).days[4], 'missed', 'Saturday 11-07 keeps the old every-day rule');
  assert.ok(after.items.some(item => item.id === wake.id && item.weekdays === WEEKDAYS), 'still counted on Monday');
  // Saturday: not in items, in listItems (scheduled false), na in history, can't be checked, not in the rate.
  const sat = (await call(SAT, `30days/projects/${projectId}/day`)).data;
  assert.equal(sat.items.some(item => item.id === wake.id), false);
  assert.deepEqual(sat.listItems.find(item => item.id === wake.id), { id: wake.id, label: wake.label, sortOrder: wake.sortOrder, weekdays: WEEKDAYS, scheduled: false });
  assert.equal(sat.history.find(row => row.itemId === wake.id).days.at(-1), 'na');
  assert.equal((await call(SAT, `30days/items/${wake.id}/checks/2026-11-14`, 'PUT', mutation({ done: true }))).status, 404);
  for (const item of sat.items) await call(SAT, `30days/items/${item.id}/checks/2026-11-14`, 'PUT', mutation({ done: true }));
  const satDone = (await call(SAT, `30days/projects/${projectId}/day`)).data;
  assert.equal(satDone.calendar.find(cell => cell.date === '2026-11-14').rate, 100, 'all counted items done = 100% without the off-day item');
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_day_item_schedules WHERE user_id = ?').get('alice').n, 1);
});

test('same-day changes keep the last value in one row; new items take weekdays; invalid values are refused', async t => {
  const { call, binding, sqlite } = fixture(t); const { projectId } = await seed(binding);
  const id = (await call(MON, `30days/projects/${projectId}/day`)).data.items[1].id;
  await call(MON, `30days/items/${id}`, 'PATCH', mutation({ weekdays: WEEKDAYS }));
  await call(MON, `30days/items/${id}`, 'PATCH', mutation({ weekdays: WEEKEND }));
  assert.deepEqual(sqlite.prepare('SELECT effective_from AS f, weekdays AS w FROM personal_os_day_item_schedules WHERE user_id = ? AND item_id = ?').all('alice', id).map(r => ({ ...r })), [{ f: '2026-11-08', w: WEEKEND }]);
  // Back to every day later: a new row from that day; the weekend rule stays for the days it covered.
  await call(THU, `30days/items/${id}`, 'PATCH', mutation({ weekdays: 127 }));
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_day_item_schedules WHERE user_id = ? AND item_id = ?').get('alice', id).n, 2);
  // Unchanged weekdays write nothing.
  await call(THU, `30days/items/${id}`, 'PATCH', mutation({ weekdays: 127 }));
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM personal_os_day_item_schedules WHERE user_id = ? AND item_id = ?').get('alice', id).n, 2);
  const created = await call(MON, `30days/projects/${projectId}/items`, 'POST', mutation({ label: '주말 대청소', weekdays: WEEKEND }));
  assert.equal(created.status, 200); assert.equal(created.data.weekdays, WEEKEND);
  assert.equal((await call(MON, `30days/projects/${projectId}/day`)).data.items.some(item => item.id === created.data.id), false, 'not counted on Monday');
  assert.equal((await call(SAT, `30days/projects/${projectId}/day`)).data.items.some(item => item.id === created.data.id), true, 'counted on Saturday');
  for (const bad of [0, 128, 1.5, '31', null]) {
    assert.equal((await call(MON, `30days/items/${id}`, 'PATCH', mutation({ weekdays: bad }))).status, 422, `PATCH ${bad}`);
    assert.equal((await call(MON, `30days/projects/${projectId}/items`, 'POST', mutation({ label: `x${bad}`, weekdays: bad }))).status, 422, `POST ${bad}`);
  }
  // Idempotent replay: same mutation id → same result, still one row for the day.
  const body = mutation({ weekdays: 3 });
  assert.deepEqual((await call(FRI, `30days/items/${id}`, 'PATCH', body)).data, (await call(FRI, `30days/items/${id}`, 'PATCH', body)).data);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM personal_os_day_item_schedules WHERE user_id = ? AND item_id = ? AND effective_from = '2026-11-12'").get('alice', id).n, 1);
});

test('a weekend with nothing scheduled does not break the streak', async t => {
  const { call, binding } = fixture(t); const { projectId } = await seed(binding);
  const items = (await call(MON, `30days/projects/${projectId}/day`)).data.items;
  for (const item of items) await call(MON, `30days/items/${item.id}`, 'PATCH', mutation({ weekdays: WEEKDAYS }));
  for (const date of ['2026-11-12', '2026-11-13']) for (const item of items) assert.equal((await call(FRI, `30days/items/${item.id}/checks/${date}`, 'PUT', mutation({ done: true }))).status, 200);
  assert.equal((await call(FRI, `30days/projects/${projectId}/day`)).data.summary.longestStreak, 2);
  assert.equal((await call(SAT, `30days/projects/${projectId}/day`)).data.summary.longestStreak, 2, 'Saturday: nothing scheduled');
  assert.equal((await call(SUN, `30days/projects/${projectId}/day`)).data.summary.longestStreak, 2, 'Sunday: Saturday skipped, not a break');
  const sun = (await call(SUN, `30days/projects/${projectId}/day`)).data;
  assert.equal(sun.items.length, 0); assert.equal(sun.listItems.length, items.length);
  assert.equal(sun.calendar.find(cell => cell.date === '2026-11-14').rate, null, 'no rate for a day with nothing scheduled');
});

test('Weekend set up on Sunday also covers Saturday; a rule saved only from today is moved to yesterday on re-save', async t => {
  const { call, binding, sqlite } = fixture(t); const { projectId } = await seed(binding);
  const items = (await call(SUN, `30days/projects/${projectId}/day`)).data.items;
  await call(SUN, `30days/items/${items[0].id}`, 'PATCH', mutation({ weekdays: WEEKEND }));
  const sat = (await call(SUN, `30days/projects/${projectId}/day?date=2026-11-14`)).data;
  assert.equal(sat.listItems.find(item => item.id === items[0].id).weekdays, WEEKEND, 'Saturday (yesterday) follows Weekend');
  // Data written by the earlier rule (a row only from today): sending the same rule again moves it to yesterday.
  sqlite.prepare("INSERT INTO personal_os_day_item_schedules (user_id, item_id, effective_from, weekdays, created_at) VALUES ('alice', ?, '2026-11-15', ?, '2026-11-15T00:00:00Z')").run(items[1].id, WEEKEND);
  assert.equal((await call(SUN, `30days/projects/${projectId}/day?date=2026-11-14`)).data.listItems.find(item => item.id === items[1].id).weekdays, 127, 'before: Saturday still every day');
  const resaved = await call(SUN, `30days/items/${items[1].id}`, 'PATCH', mutation({ weekdays: WEEKEND }));
  assert.equal(resaved.status, 200);
  assert.equal((await call(SUN, `30days/projects/${projectId}/day?date=2026-11-14`)).data.listItems.find(item => item.id === items[1].id).weekdays, WEEKEND, 'after: Saturday follows Weekend');
  assert.deepEqual(sqlite.prepare('SELECT effective_from AS f FROM personal_os_day_item_schedules WHERE user_id = ? AND item_id = ?').all('alice', items[1].id).map(r => r.f), ['2026-11-14']);
});
