import test from 'node:test';
import assert from 'node:assert/strict';
import { computeItemInsights } from '../lib/personal-os/item-insights.mjs';

// One habit's 현황 (2026-11-29): streaks, totals, this week, weekly rates, weekdays, bouncing back, the record grid.
const days = (start, statuses) => Object.fromEntries(statuses.map((s, i) => [new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10), s]));

test('totals and streaks skip off days and never score today', () => {
  // 11-01 … 11-10: done done na missed done done na done done | today 11-10 pending
  const byDate = days('2026-11-01', ['done', 'done', 'na', 'missed', 'done', 'done', 'na', 'done', 'done', 'pending']);
  const r = computeItemInsights({ byDate, startDate: '2026-11-01', endDate: '2026-11-30', today: '2026-11-10' });
  assert.equal(r.done, 6); assert.equal(r.missed, 1); assert.equal(r.eligible, 7); assert.equal(r.rate, 86);
  assert.equal(r.streak.current, 4, 'done 5, 6, (7 off), 8, 9');
  assert.equal(r.streak.best, 4);
  assert.equal(r.lastDone, '2026-11-09'); assert.equal(r.lastMissed, '2026-11-04');
  assert.equal(r.daysSince, 10);
  assert.deepEqual(r.recovery, { cases: 1, back: 1, rate: 100 });
  assert.equal(r.weekday, null, 'weekdays wait for two weeks');
});

test('today done adds to the streak; this week follows the week start', () => {
  const byDate = days('2026-11-23', ['missed', 'done', 'done', 'done', 'done', 'done', 'done', 'done']); // 11-23 Mon … 11-30 Mon
  const r = computeItemInsights({ byDate, startDate: '2026-11-23', endDate: '2026-12-22', today: '2026-11-30' });
  assert.equal(r.streak.current, 7);
  assert.equal(r.todayDone, true);
  const sunday = computeItemInsights({ byDate, startDate: '2026-11-23', endDate: '2026-12-22', today: '2026-11-30', weekStartsOn: 0 });
  assert.equal(sunday.week[0].date, '2026-11-29'); assert.equal(sunday.week[1].state, 'done'); assert.equal(sunday.week[2].state, 'future');
  const monday = computeItemInsights({ byDate, startDate: '2026-11-23', endDate: '2026-12-22', today: '2026-11-30', weekStartsOn: 1 });
  assert.equal(monday.week[0].date, '2026-11-30'); assert.equal(monday.weekDone, 1);
  assert.equal(r.grid.length, 30); assert.equal(r.grid[0].state, 'missed'); assert.equal(r.grid[7].state, 'done'); assert.equal(r.grid[8].state, 'future');
});

test('after two weeks: weekday rates, best and weakest day, and a two-week trend', () => {
  const statuses = Array.from({ length: 28 }, (_, i) => (i % 7 === 5 ? 'missed' : i < 14 && i % 3 === 0 ? 'missed' : 'done'));
  const r = computeItemInsights({ byDate: days('2026-11-02', [...statuses, 'pending']), startDate: '2026-11-02', endDate: '2026-12-01', today: '2026-11-30' });
  assert.equal(r.weekday.length, 7);
  assert.equal(r.worstDay.weekday, 5, 'Saturdays (2026-11-07 is a Saturday) are always missed');
  assert.ok(r.trend.delta > 0, 'the last two weeks are better');
  assert.ok(r.weeks.length >= 4 && r.weeks.every(w => w.eligible > 0));
});
