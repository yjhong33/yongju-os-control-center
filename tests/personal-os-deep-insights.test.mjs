import test from 'node:test';
import assert from 'node:assert/strict';
import { dropoffCurve, goldenTime, habitType, keystoneMap } from '../lib/personal-os/deep-insights.mjs';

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
  assert.equal(habitType(record, { ...experiment, today: day(10) }).ready, false);
});

test('golden time counts same-day checks by weekday and 2-hour block, and day results by first check', () => {
  const record = { items: [row('a', 'oooooooooo'), row('b', 'ooooxxxxxx')] };
  const dates = Array.from({ length: 10 }, (_, i) => day(i));
  const checks = dates.flatMap((date, i) => [{ itemId: 'a', date, minute: i < 4 ? 7 * 60 : 21 * 60 }, ...(i < 4 ? [{ itemId: 'b', date, minute: 7 * 60 + 30 }] : [])]);
  const g = goldenTime(record, checks, dates);
  assert.equal(g.days, 10);
  assert.equal(g.grid[0][0], 2); // Monday 06–08: a and b
  assert.equal(g.starts.find(s => s.id === 'early').rate, 100);
  assert.equal(g.starts.find(s => s.id === 'evening').rate, 50);
  assert.equal(goldenTime(record, undefined, dates), null);
  assert.equal(goldenTime(record, checks.slice(0, 3), dates), null);
});
