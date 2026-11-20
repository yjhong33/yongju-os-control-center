import test from 'node:test';
import assert from 'node:assert/strict';
import { computeThirtyDayInsights, coverageDates, mergeDayViews, periodDates } from '../lib/personal-os/thirty-days-insights.mjs';

const experiment = { startDate: '2026-11-06', endDate: '2026-12-05', today: '2026-11-09' };
// Three closed days (11.06–11.08) and today in progress, matching the design's sample: 6/7, 3/7, 6/7.
const rows = {
  wake: ['done', 'missed', 'done', 'pending'],
  water: ['done', 'done', 'done', 'done'],
  move: ['done', 'missed', 'missed', 'pending'],
  nail: ['done', 'done', 'done', 'pending'],
  rest: ['missed', 'done', 'done', 'pending'],
  mit: ['done', 'missed', 'done', 'pending'],
  reflect: ['done', 'missed', 'done', 'pending'],
};
const dates = ['2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09'];
const record = { items: Object.entries(rows).map(([itemId, days]) => ({ itemId, label: itemId, byDate: Object.fromEntries(days.map((s, i) => [dates[i], s])) })), weekly: { '2026-11-09': true } };

test('coverage dates make each 4-day history window cover the experiment through today', () => {
  assert.deepEqual(coverageDates(experiment), ['2026-11-09']);
  assert.deepEqual(coverageDates({ ...experiment, today: '2026-11-20' }), ['2026-11-09', '2026-11-13', '2026-11-17', '2026-11-20']);
  assert.deepEqual(coverageDates({ ...experiment, today: '2026-12-30' }).at(-1), '2026-12-05');
  assert.deepEqual(coverageDates({ ...experiment, today: '2026-11-01' }), ['2026-11-06']);
});

test('merge maps each history column to its date and keeps the latest label and weekly keep', () => {
  const view = (date, label, days, weekly) => ({ date, history: [{ itemId: 'a', label, days }], weekly });
  const merged = mergeDayViews([
    view('2026-11-09', 'old', ['done', 'missed', 'done', 'pending'], { weekStart: '2026-11-09', kept: null }),
    view('2026-11-10', 'new', ['missed', 'done', 'done', 'pending'], { weekStart: '2026-11-09', kept: true }),
  ]);
  assert.equal(merged.items[0].label, 'new');
  assert.deepEqual(merged.items[0].byDate, { '2026-11-06': 'done', '2026-11-07': 'missed', '2026-11-08': 'done', '2026-11-09': 'done', '2026-11-10': 'pending' });
  assert.deepEqual(merged.weekly, { '2026-11-09': true });
});

test('summary, daily rates and per-item rates exclude today', () => {
  const result = computeThirtyDayInsights(experiment, record);
  assert.deepEqual(result.dates, ['2026-11-06', '2026-11-07', '2026-11-08']);
  assert.deepEqual({ ...result.summary, lowest: undefined }, { rate: 71, done: 15, eligible: 21, recordedDays: 3, lowest: undefined });
  assert.equal(result.summary.lowest.date, '2026-11-07');
  assert.equal(result.summary.lowest.rate, 43);
  assert.deepEqual(result.summary.lowest.missed, ['wake', 'move', 'mit', 'reflect']);
  assert.equal(result.daily.length, 30);
  assert.deepEqual(result.daily.slice(0, 4).map(d => [d.rate, d.state]), [[86, 'past'], [43, 'past'], [86, 'past'], [null, 'today']]);
  assert.equal(result.items[0].rate, 100);
  assert.equal(result.items.at(-1).itemId, 'move');
  assert.equal(result.lowestItem, 'move');
  assert.deepEqual(result.suggestion, { itemId: 'move', label: 'move', rate: 33 });
});

test('ripple effect compares the other items and flags small samples', () => {
  const { keystone } = computeThirtyDayInsights(experiment, record, { baseItemId: 'wake' });
  assert.deepEqual(keystone.kept, { days: 2, rate: 83 });
  assert.deepEqual(keystone.missed, { days: 1, rate: 50 });
  assert.equal(keystone.lowConfidence, true);
});

test('streaks run to yesterday plus today when done; misses of two or more days are listed', () => {
  const result = computeThirtyDayInsights(experiment, record);
  assert.deepEqual(result.streaks.map(s => [s.itemId, s.days]), [['water', 4], ['nail', 3], ['rest', 2]]);
  assert.deepEqual(result.slipping.map(s => [s.itemId, s.days]), [['move', 2]]);
  const onlyActive = computeThirtyDayInsights(experiment, record, { activeItemIds: ['water'] });
  assert.deepEqual(onlyActive.streaks.map(s => s.itemId), ['water']);
  assert.deepEqual(onlyActive.slipping, []);
});

test('weekday pattern waits for 14 closed days; weeks carry the stored keep', () => {
  const result = computeThirtyDayInsights(experiment, record);
  assert.equal(result.weekday, null);
  assert.equal(result.weekdayDays, 3);
  assert.deepEqual(result.weeks.slice(0, 3).map(w => [w.weekStart, w.kept, w.state]), [['2026-11-02', null, 'past'], ['2026-11-09', true, 'current'], ['2026-11-16', null, 'future']]);
});

test('period filters stay inside the experiment and before today', () => {
  assert.deepEqual(periodDates(experiment, 'week'), []);
  assert.deepEqual(periodDates({ ...experiment, today: '2026-11-12' }, 'week'), ['2026-11-09', '2026-11-10', '2026-11-11']);
  assert.deepEqual(periodDates(experiment, 'd7'), ['2026-11-06', '2026-11-07', '2026-11-08']);
  const week = computeThirtyDayInsights(experiment, record, { period: 'week' });
  assert.equal(week.summary.rate, null);
  assert.equal(week.summary.recordedDays, 0);
  assert.equal(week.suggestion, null);
});

test('recovery counts a missed day followed by a closed, recorded day; the lowest recovery comes first', () => {
  const { recovery } = computeThirtyDayInsights(experiment, record);
  // wake/rest/mit/reflect came back the next day; move missed 11.07 and 11.08 (11.08 → today is not counted).
  assert.equal(recovery.cases, 5);
  assert.equal(recovery.recovered, 4);
  assert.equal(recovery.rate, 80);
  assert.equal(recovery.items[0].itemId, 'move');
  assert.equal(recovery.items[0].rate, 0);
  assert.equal(recovery.lowConfidence, true);
});

test('trend: a 3-day moving average over recorded days, and the last 3 recorded days against the 3 before', () => {
  const longer = { ...experiment, today: '2026-11-13' };
  const days = { '2026-11-06': 'missed', '2026-11-07': 'missed', '2026-11-08': 'done', '2026-11-09': 'done', '2026-11-10': 'done', '2026-11-11': 'done', '2026-11-12': 'done' };
  const rec = { items: [{ itemId: 'a', label: 'a', byDate: days }, { itemId: 'b', label: 'b', byDate: { ...days, '2026-11-06': 'done' } }], weekly: {} };
  const { trend, daily } = computeThirtyDayInsights(longer, rec, { period: 'd7' });
  assert.deepEqual(daily.slice(0, 7).map(d => d.rate), [50, 0, 100, 100, 100, 100, 100]);
  assert.deepEqual(trend.movingAvg.slice(0, 4).map(d => d.avg), [50, 25, 50, 67]);
  assert.equal(trend.recent, 100);
  assert.equal(trend.previous, 67);
  assert.equal(trend.delta, 33);
  const short = computeThirtyDayInsights(experiment, record).trend;
  assert.equal(short.delta, null);
});
