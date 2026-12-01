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

import { habitStrength, habitLinks, weatherEffect, finishLine, tomorrowOutlook, milestones, nextPlans } from '../lib/personal-os/item-insights.mjs';

test('habit strength rises with kept days, dips on a miss and ignores off days', () => {
  const all = days('2026-11-01', Array(20).fill('done'));
  const s = habitStrength({ byDate: all, startDate: '2026-11-01', endDate: '2026-11-30', today: '2026-11-21' });
  assert.equal(s.series.length, 20); assert.ok(s.value > 60 && s.value < 70, `20 kept days ≈ 66, got ${s.value}`); assert.equal(s.stage, 'fruit');
  const dipped = habitStrength({ byDate: { ...all, '2026-11-20': 'missed' }, startDate: '2026-11-01', endDate: '2026-11-30', today: '2026-11-21' });
  assert.ok(dipped.value < s.value && dipped.value > 50, 'one miss dents it, not erases it');
  const off = habitStrength({ byDate: { ...all, '2026-11-10': 'na' }, startDate: '2026-11-01', endDate: '2026-11-30', today: '2026-11-21' });
  assert.equal(off.series.length, 19);
});

test('links: a keystone lifts the others; the partner moves the same way; the domino falls with it', () => {
  const self = { itemId: 'a', label: '운동', byDate: days('2026-11-01', ['done', 'missed', 'done', 'missed', 'done', 'missed', 'done', 'missed', 'done', 'done']) };
  const twin = { itemId: 'b', label: '물', byDate: self.byDate };
  const other = { itemId: 'c', label: '독서', byDate: days('2026-11-01', ['done', 'done', 'done', 'done', 'done', 'done', 'done', 'done', 'done', 'done']) };
  const r = habitLinks({ itemId: 'a', items: [self, twin, other], startDate: '2026-11-01', endDate: '2026-11-30', today: '2026-11-11' });
  assert.equal(r.kept.rate, 100); assert.equal(r.missed.rate, 50); assert.equal(r.lift, 50); assert.equal(r.keystone, true);
  assert.equal(r.partner.label, '물'); assert.equal(r.partner.agree, 100);
  assert.equal(r.domino.label, '물'); assert.equal(r.domino.missedTogether, 100);
});

test('weather effect, finish line, tomorrow, milestones and plans', () => {
  const byDate = days('2026-11-01', ['done', 'missed', 'done', 'missed', 'done', 'done', 'done', 'missed', 'done', 'done', 'pending', 'pending']);
  const weather = { '2026-11-01': { g: 'clear' }, '2026-11-02': { g: 'wet' }, '2026-11-03': { g: 'clear' }, '2026-11-04': { g: 'wet', tempMax: 2 } };
  const w = weatherEffect({ byDate, startDate: '2026-11-01', endDate: '2026-11-12', today: '2026-11-11', weather, group: d => d.g });
  assert.deepEqual([w.clear.rate, w.wet.rate, w.cold.days], [100, 0, 1]);
  const f = finishLine({ byDate, startDate: '2026-11-01', endDate: '2026-11-12', today: '2026-11-11' });
  assert.equal(f.done, 7); assert.equal(f.remaining, 2); assert.equal(f.total, 12); assert.equal(f.needed, 3); assert.equal(f.reachable, false);
  const ins = computeItemInsights({ byDate, startDate: '2026-11-01', endDate: '2026-11-12', today: '2026-11-11' });
  const t = tomorrowOutlook({ insights: ins, today: '2026-11-11' });
  assert.ok(t.chance > 0 && t.chance <= 100 && ['high', 'mid', 'low'].includes(t.level));
  const m = milestones({ insights: ins, strength: habitStrength({ byDate, startDate: '2026-11-01', endDate: '2026-11-12', today: '2026-11-11' }) });
  assert.deepEqual(m.map(x => x.kind), ['streak', 'total', 'stage']); assert.ok(m.every(x => x.left > 0));
  const plans = nextPlans({ label: '운동', insights: ins, links: null, weatherRates: { wet: { days: 3, rate: 20 }, clear: { days: 3, rate: 90 } }, causes: [{ cause: 'forgot', count: 3 }], finish: f });
  assert.deepEqual(plans.map(p => p.id), ['anchor', 'rain']);
  assert.ok(plans.every(p => p.evidence));
});

test('habitLine picks a line that fits the situation and stays put for the day', async () => {
  const { habitLine } = await import('../lib/personal-os/item-insights.mjs');
  const base = { daysSince: 20, todayDone: false, lastMissed: null, streak: { current: 3, best: 5 } };
  const sprout = { stage: 'sprout' };
  assert.equal(habitLine({ insights: { ...base, lastMissed: '2026-11-29' }, strength: sprout, today: '2026-11-30' }).situation, 'missed');
  assert.equal(habitLine({ insights: { ...base, streak: { current: 0, best: 6 } }, strength: sprout, today: '2026-11-30' }).situation, 'broken');
  assert.equal(habitLine({ insights: { ...base, daysSince: 4 }, strength: sprout, today: '2026-11-30' }).situation, 'early');
  assert.equal(habitLine({ insights: { ...base, streak: { current: 9, best: 9 } }, strength: sprout, today: '2026-11-30' }).situation, 'streak');
  assert.equal(habitLine({ insights: base, strength: { stage: 'rooted' }, today: '2026-11-30' }).situation, 'settled');
  const a = habitLine({ insights: base, strength: sprout, today: '2026-11-30', itemId: 'x' });
  assert.deepEqual(habitLine({ insights: base, strength: sprout, today: '2026-11-30', itemId: 'x' }), a, 'same day, same line');
  assert.ok(a.text.length <= 16, 'fits one line after "N일째 ·"');
});
