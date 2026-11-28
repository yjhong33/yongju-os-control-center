import test from 'node:test';
import assert from 'node:assert/strict';
import { periodAt, sunTimes } from '../app/components/v2/home/sun.ts';

// Home's sky follows the real sun (2026-11-28, user at 19:56: "it's night, but Home looks only half night").
const at = (h, m = 0) => h * 60 + m;
const hhmm = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.round(minutes % 60)).padStart(2, '0')}`;

test('Seoul sunrise and sunset match the almanac within a few minutes', () => {
  // KASI: 2026-11-28 07:22 / 17:15, 2026-06-21 05:11 / 19:57.
  const winter = sunTimes('2026-11-28'), summer = sunTimes('2026-06-21');
  for (const [got, want] of [[winter.sunrise, at(7, 22)], [winter.sunset, at(17, 15)], [summer.sunrise, at(5, 11)], [summer.sunset, at(19, 57)]])
    assert.ok(Math.abs(got - want) <= 5, `${hhmm(got)} vs ${hhmm(want)}`);
});

test('a late-November evening is night once it is dark; a June evening is still dusk', () => {
  assert.equal(periodAt('2026-11-28', at(19, 56)), 'night');
  assert.equal(periodAt('2026-11-28', at(17, 0)), 'evening');
  assert.equal(periodAt('2026-11-28', at(6, 30)), 'night');
  assert.equal(periodAt('2026-11-28', at(7, 30)), 'morning');
  assert.equal(periodAt('2026-11-28', at(13, 0)), 'day');
  assert.equal(periodAt('2026-06-21', at(20, 0)), 'evening');
  assert.equal(periodAt('2026-06-21', at(20, 40)), 'night');
  assert.equal(periodAt('2026-06-21', at(5, 0)), 'morning');
});
