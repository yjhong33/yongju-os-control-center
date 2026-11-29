// One habit's 현황 (2026-11-29, user: "각 루틴에 대한 통계치·인사이트 상세"). A pure calculation over that item's row of the
// insights record (`byDate`: done | missed | pending | na per date), so it needs no new API: GET …/insights?include=record.
// Today is never scored (it is still open); days the item doesn't count on ('na') neither count nor break a streak.
import { addDays, diffDays } from './model.mjs';

const pct = (done, total) => (total ? Math.round((done / total) * 100) : null);
const scored = status => status === 'done' || status === 'missed';
const range = (from, to) => (from > to ? [] : Array.from({ length: diffDays(to, from) + 1 }, (_, index) => addDays(from, index)));
export const ITEM_WEEKDAY_MIN = 14; // the same two weeks the whole-challenge weekday chart waits for

/**
 * @param {{ byDate: Record<string, string>, startDate: string, endDate: string, today: string, weekStartsOn?: 0 | 1 }} input
 */
export function computeItemInsights({ byDate, startDate, endDate, today, weekStartsOn = 0 }) {
  const lastClosed = addDays(today, -1) < endDate ? addDays(today, -1) : endDate;
  const closed = range(startDate, lastClosed).filter(date => scored(byDate[date]));
  const done = closed.filter(date => byDate[date] === 'done').length;
  const missed = closed.length - done;

  // Streaks over the days it counts on: today adds to the current run once it is done, and never breaks it while open.
  let current = 0;
  for (let date = lastClosed; date >= startDate; date = addDays(date, -1)) {
    const status = byDate[date];
    if (status === 'na' || status === undefined) continue;
    if (status !== 'done') break;
    current += 1;
  }
  const todayDone = today <= endDate && byDate[today] === 'done';
  if (todayDone) current += 1;
  let best = 0, run = 0;
  for (const date of range(startDate, today < endDate ? today : endDate)) {
    const status = byDate[date];
    if (status === 'na' || status === undefined || (date === today && status !== 'done')) continue;
    run = status === 'done' ? run + 1 : 0;
    best = Math.max(best, run);
  }

  const lastDone = [...range(startDate, today < endDate ? today : endDate)].reverse().find(date => byDate[date] === 'done') ?? null;
  const lastMissed = [...closed].reverse().find(date => byDate[date] === 'missed') ?? null;
  const firstCounted = range(startDate, endDate).find(date => byDate[date] && byDate[date] !== 'na') ?? startDate;
  const daysSince = today < firstCounted ? 0 : diffDays(today < endDate ? today : endDate, firstCounted) + 1;

  // This week (Sunday or Monday first, as the calendar shows), each day's state.
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const weekStart = addDays(today, -((dow - weekStartsOn + 7) % 7));
  const week = range(weekStart, addDays(weekStart, 6)).map(date => ({
    date,
    state: date < startDate || date > endDate ? 'out' : byDate[date] === 'na' ? 'off' : date > today ? 'future' : date === today ? (byDate[date] === 'done' ? 'done' : 'today') : byDate[date] === 'done' ? 'done' : 'missed',
  }));
  const weekDone = week.filter(day => day.state === 'done').length;

  // Weekly rates (same week start), oldest first, up to the last 8 weeks that have a scored day.
  const weeks = [];
  for (let start = addDays(startDate, -((new Date(`${startDate}T00:00:00Z`).getUTCDay() - weekStartsOn + 7) % 7)); start <= lastClosed; start = addDays(start, 7)) {
    const days = range(start, addDays(start, 6)).filter(date => date >= startDate && date <= lastClosed && scored(byDate[date]));
    if (!days.length) continue;
    const kept = days.filter(date => byDate[date] === 'done').length;
    weeks.push({ weekStart: start, done: kept, eligible: days.length, rate: pct(kept, days.length) });
  }

  // Weekdays (Mon=0 … Sun=6), only after two weeks of scored days.
  const weekday = closed.length >= ITEM_WEEKDAY_MIN ? Array.from({ length: 7 }, (_, index) => {
    const days = closed.filter(date => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 === index);
    const kept = days.filter(date => byDate[date] === 'done').length;
    return { weekday: index, days: days.length, rate: pct(kept, days.length) };
  }) : null;
  const ranked = weekday?.filter(w => w.days > 0 && w.rate !== null) ?? [];
  const bestDay = ranked.length > 1 ? ranked.reduce((a, b) => (b.rate > a.rate ? b : a)) : null;
  const worstDay = ranked.length > 1 ? ranked.reduce((a, b) => (b.rate < a.rate ? b : a)) : null;

  // Bouncing back: after a missed day, how often the next counted day was kept.
  let cases = 0, back = 0;
  closed.forEach(date => {
    if (byDate[date] !== 'missed') return;
    let next = addDays(date, 1);
    while (next <= lastClosed && byDate[next] === 'na') next = addDays(next, 1);
    if (next > lastClosed || !scored(byDate[next])) return;
    cases += 1; if (byDate[next] === 'done') back += 1;
  });

  // Last 14 scored days against the 14 before them.
  const recent = closed.slice(-14), before = closed.slice(-28, -14);
  const rateOf = days => pct(days.filter(date => byDate[date] === 'done').length, days.length);
  const trend = recent.length >= 7 && before.length >= 7 ? { recent: rateOf(recent), before: rateOf(before), delta: rateOf(recent) - rateOf(before) } : null;

  // The whole period, one cell a day, for the record grid.
  const grid = range(startDate, endDate).map(date => ({
    date, state: byDate[date] === 'na' ? 'off' : date > today ? 'future' : date === today ? (byDate[date] === 'done' ? 'done' : 'today') : byDate[date] === 'done' ? 'done' : 'missed',
  }));

  return {
    daysSince, done, missed, eligible: closed.length, rate: pct(done, closed.length), todayDone,
    streak: { current, best }, lastDone, lastMissed,
    week, weekDone, weeks: weeks.slice(-8), weekday, bestDay, worstDay,
    recovery: { cases, back, rate: pct(back, cases) }, trend, grid,
  };
}
