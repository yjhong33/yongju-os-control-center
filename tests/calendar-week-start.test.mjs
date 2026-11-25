// Settings › Calendar › 주 시작 (2026-11-25): Sunday-first weeks and month grids; Monday-first stays the default.
import test from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, startOfWeek, weekDates, weekdayIndex } from '../lib/integrations/calendar.mjs';

test('week start: Monday by default, Sunday on request', () => {
  assert.equal(weekdayIndex('2026-11-29'), 6); // Sunday last
  assert.equal(weekdayIndex('2026-11-29', true), 0); // Sunday first
  assert.equal(startOfWeek('2026-11-25'), '2026-11-23');
  assert.equal(startOfWeek('2026-11-25', true), '2026-11-22');
  assert.deepEqual(weekDates('2026-11-25', true), ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
  const mon = monthGrid('2026-11-10'), sun = monthGrid('2026-11-10', true);
  assert.equal(mon[0][0], '2026-10-26');
  assert.equal(sun[0][0], '2026-11-01');
  assert.ok(sun.every(week => week.length === 7 && new Date(`${week[0]}T00:00:00Z`).getUTCDay() === 0));
  assert.ok(sun.flat().includes('2026-11-30'));
});
