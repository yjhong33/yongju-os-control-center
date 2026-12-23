import test from 'node:test';
import assert from 'node:assert/strict';
import { dropoffCurve, habitType, keystoneMap, returnGaps } from '../lib/personal-os/deep-insights.mjs';

const start = '2026-11-02'; // Monday
const day = n => new Date(Date.parse(`${start}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const row = (itemId, pattern) => ({ itemId, label: itemId, byDate: Object.fromEntries([...pattern].map((c, i) => [day(i), c === 'o' ? 'done' : c === 'x' ? 'missed' : c === '-' ? 'na' : 'pending'])) });

test('keystone: the habit whose kept days lift the others most, with each link', () => {
  // water kept on days 0-4, missed 5-9; walk follows water exactly, read half-follows, sleep ignores it.
  const record = { items: [row('water', 'oooooxxxxx'), row('walk', 'oooooxxxxx'), row('read', 'oooxxooxxx'), row('sleep', 'oxoxooxoxo')] };
  const dates = Array.from({ length: 10 }, (_, i) => day(i));
  const map = keystoneMap(record, dates);
  assert.equal(map.itemId, 'water');
  assert.equal(map.clear, true);
  assert.deepEqual(map.links.map(l => [l.itemId, l.lift]), [['walk', 100], ['read', 20], ['sleep', 0]]);
  assert.equal(map.kept, 73); assert.equal(map.missed, 33); assert.equal(map.lift, 40); assert.equal(map.ratio, 2.2);
});

test('keystone stays closed until a habit has 3 kept and 3 missed days, and needs two habits', () => {
  const dates = Array.from({ length: 5 }, (_, i) => day(i));
  assert.equal(keystoneMap({ items: [row('a', 'oooox'), row('b', 'oxoxo')] }, dates), null);
  assert.equal(keystoneMap({ items: [row('a', 'oooxxx')] }, dates), null);
});

test('keystone is not called clear when the gap is under 10%p', () => {
  const dates = Array.from({ length: 6 }, (_, i) => day(i));
  const map = keystoneMap({ items: [row('a', 'oooxxx'), row('b', 'oxooxo')] }, dates);
  assert.equal(map.clear, false);
});

test('dropoff: share of tries kept on each streak day, the hard day, and who meets it next', () => {
  const experiment = { startDate: start, endDate: day(29), today: day(12) };
  // Each habit: streaks that mostly break on their 3rd day; rest days (-) do not break a streak.
  const record = { items: [
    row('a', 'ooxooxooxoo-x'), // tries: d2 ×4 kept 4; d3 ×3 kept 0 (then 'oo' before rest, today x)
    row('b', 'ooxooxoooxoo.'), // today pending, run 2 → today is day 3
    row('c', 'oxoxooxooxoo'),
  ] };
  record.items[0].byDate[day(12)] = 'missed';
  const curve = dropoffCurve(record, experiment);
  const d2 = curve.points.find(p => p.day === 2), d3 = curve.points.find(p => p.day === 3);
  assert.ok(d2.rate > d3.rate);
  assert.equal(curve.risk.day, 3);
  assert.equal(curve.risk.breaks, curve.risk.tries - d3.kept);
  assert.deepEqual(curve.alerts.map(a => [a.itemId, a.when]).sort(), [['a', 'today'], ['b', 'today'], ['c', 'today']]);
  assert.deepEqual([...curve.today].sort(), ['a', 'b', 'c']);
  assert.ok(curve.risk.usual - curve.risk.rate >= 10);
});

test('dropoff: a habit done today meets the hard day on its next try; no hard day without enough tries', () => {
  const experiment = { startDate: start, endDate: day(29), today: day(9) };
  const record = { items: [row('a', 'ooxooxoxo.'), row('b', 'oxoxoxoox.')] };
  record.items[0].byDate[day(9)] = 'done'; record.items[1].byDate[day(9)] = 'pending';
  const curve = dropoffCurve(record, experiment);
  assert.equal(curve.risk.day, 3);
  assert.deepEqual(curve.alerts, [{ itemId: 'a', label: 'a', when: 'next' }]);
  assert.equal(dropoffCurve({ items: [row('a', 'oox')] }, { ...experiment, today: day(3) }).risk, null);
});

test('habit type opens after 14 recorded days and names the two highest scores', () => {
  const experiment = { startDate: start, endDate: day(29), today: day(20) };
  // Misses always followed by a return; weekends kept.
  const record = { items: [row('a', 'oxooxooxoooxooxooxoo'), row('b', 'ooxooooxoooooxoooxoo')] };
  const type = habitType(record, experiment);
  assert.equal(type.ready, true);
  assert.equal(type.top, 'bounce');
  assert.equal(type.axes.find(a => a.id === 'bounce').value, 100);
  assert.ok(type.longest >= 4);
  // Each score carries what it counted; the longest run names its habit.
  const bounce = type.axes.find(a => a.id === 'bounce');
  assert.ok(bounce.tries >= 3 && bounce.kept === bounce.tries);
  const steady = type.axes.find(a => a.id === 'steady');
  assert.equal(steady.value, Math.round((steady.kept / steady.tries) * 100));
  assert.equal(type.longestLabel, 'b');
  assert.equal(habitType(record, { ...experiment, today: day(10) }).ready, false);
});

test('dropoff: no hard day when the lowest streak day is within 10%p of the usual keep rate', () => {
  const experiment = { startDate: start, endDate: day(29), today: day(16) };
  // Streaks break evenly: every streak day keeps about the same share.
  const record = { items: [row('a', 'oooxoooxoooxoooxo'), row('b', 'oooxoooxoooxoooxo'), row('c', 'ooooxooooxooooxoo')] };
  const curve = dropoffCurve(record, experiment);
  assert.ok(curve.points.length >= 2);
  const usual = Math.round(100 * curve.points.reduce((s, p) => s + p.kept, 0) / curve.points.reduce((s, p) => s + p.tries, 0));
  const low = Math.min(...curve.points.map(p => p.rate));
  assert.equal(curve.risk === null, usual - low < 10);
  if (curve.risk === null) { assert.deepEqual(curve.alerts, []); assert.deepEqual(curve.today, []); }
});

test('dropoff: a habit already done today still counts as meeting the hard day today', () => {
  const experiment = { startDate: start, endDate: day(29), today: day(11) };
  // Closed days 0–10 end on a 2-day run, so today is each habit's 3rd day, the day runs keep breaking on.
  const record = { items: [row('a', 'ooxooxooxoo'), row('b', 'ooxooxooxoo')] };
  record.items[0].byDate[day(11)] = 'done'; record.items[1].byDate[day(11)] = 'pending';
  const curve = dropoffCurve(record, experiment);
  assert.equal(curve.risk.day, 3);
  assert.deepEqual([...curve.today].sort(), ['a', 'b']);
  assert.deepEqual(curve.alerts.map(a => [a.itemId, a.when]), [['b', 'today']]);
});

test('return gaps: missed runs that ended with a kept day, rest days ignored, open pause per habit', () => {
  // read: pauses of 1, 2 (rest day inside does not lengthen it) and 4; then 2 missed days still open.
  // walk: pauses of 1 and 1. sleep: never missed.
  const record = { items: [row('read', 'oxoxx-oxxxxoxx'), row('walk', 'oxoxoooooooooo'), row('sleep', 'oooooooooooooo')] };
  const span = { startDate: start, endDate: day(29), today: day(14) };
  const gaps = returnGaps(record, span);
  const read = gaps.items.find(i => i.itemId === 'read');
  assert.deepEqual([read.pauses, read.typical, read.buckets, read.open], [3, 2, [1, 1, 0, 1], 2]);
  const walk = gaps.items.find(i => i.itemId === 'walk');
  assert.deepEqual([walk.pauses, walk.typical, walk.open], [2, 1, 0]);
  assert.equal(gaps.items.find(i => i.itemId === 'sleep').typical, null);
  // all pauses: 1,2,4,1,1 → lower median 1
  assert.deepEqual([gaps.pauses, gaps.typical, gaps.buckets], [5, 1, [3, 1, 0, 1]]);
});

test('return gaps: today is never a miss, and inactive habits are left out', () => {
  const record = { items: [row('read', 'oxx'), row('old', 'oxo')] };
  const span = { startDate: start, endDate: day(29), today: day(2) };
  const gaps = returnGaps(record, span, ['read']);
  assert.deepEqual(gaps.items.map(i => [i.itemId, i.open, i.pauses]), [['read', 1, 0]]);
  assert.equal(gaps.typical, null);
});
