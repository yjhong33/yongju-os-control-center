// 30 Days Project insights: one pure, deterministic calculation over the per-item daily record.
// It runs in the browser today (fed by the existing `/api/life/30days/projects/:id/day` responses) and is written so the
// server can reuse it unchanged for `GET /api/life/30days/projects/:id/insights` (docs/contracts/thirty-days-insights.md).
// No generated text and no model call: every number is a count over stored checks; every sentence is a fixed template.
import { addDays, diffDays } from './model.mjs';

export const INSIGHT_PERIODS = ['all', 'week', 'd7'];
export const LOW_CONFIDENCE_DAYS = 7;
export const WEEKDAY_MIN_DAYS = 14;
export const TARGET_RATE = 80;

const mondayOf = date => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
const range = (from, to) => (from > to ? [] : Array.from({ length: diffDays(to, from) + 1 }, (_, index) => addDays(from, index)));
const pct = (done, total) => (total ? Math.round((done / total) * 100) : null);

/**
 * Days whose `day` response (history = selected date and the 3 days before it) together cover start..min(today, end).
 * Each date is a valid `?date=` for the existing day endpoint.
 */
export function coverageDates({ startDate, endDate, today }) {
  const last = today < endDate ? today : endDate;
  if (last < startDate) return [startDate]; // before the start nothing is recorded; the start is always a valid date
  const dates = [];
  for (let date = addDays(startDate, 3); date < last; date = addDays(date, 4)) dates.push(date);
  dates.push(last);
  return dates;
}

/**
 * Merge `day` responses into one record: item rows keyed by id with a status per date, and the weekly keep of each week.
 * Later responses win for the same item/date, so pass them oldest first (the newest knows today's state best).
 * @param {{ date: string, history?: { itemId: string, label: string, days: string[] }[], weekly?: { weekStart: string, kept: boolean | null } }[]} views
 * @returns {{ items: { itemId: string, label: string, byDate: Record<string, string> }[], weekly: Record<string, boolean | null> }}
 */
export function mergeDayViews(views) {
  /** @type {Map<string, { itemId: string, label: string, byDate: Record<string, string> }>} */
  const items = new Map();
  /** @type {Record<string, boolean | null>} */
  const weekly = {};
  for (const view of views) {
    const dates = range(addDays(view.date, -3), view.date);
    for (const row of view.history ?? []) {
      const entry = items.get(row.itemId) ?? { itemId: row.itemId, label: row.label, byDate: {} };
      entry.label = row.label;
      row.days.forEach((status, index) => { if (dates[index]) entry.byDate[dates[index]] = status; });
      items.set(row.itemId, entry);
    }
    if (view.weekly?.weekStart) weekly[view.weekly.weekStart] = view.weekly.kept;
  }
  return { items: [...items.values()], weekly };
}

/** Dates of the chosen period that are already over (today is never scored, matching the server's cumulative rate). */
export function periodDates({ startDate, endDate, today }, period = 'all') {
  const lastClosed = addDays(today, -1) < endDate ? addDays(today, -1) : endDate;
  const from = period === 'week' ? mondayOf(today) : period === 'd7' ? addDays(today, -7) : startDate;
  return range(from < startDate ? startDate : from, lastClosed);
}

function tally(items, dates) {
  let done = 0;
  let eligible = 0;
  for (const item of items) for (const date of dates) {
    const status = item.byDate[date];
    if (status === 'done' || status === 'missed') { eligible += 1; if (status === 'done') done += 1; }
  }
  return { done, eligible };
}

/**
 * @param {{ startDate: string, endDate: string, today: string }} experiment
 * @param {{ items: { itemId: string, label: string, byDate: Record<string, string> }[], weekly: Record<string, boolean | null> }} record
 * @param {{ period?: 'all' | 'week' | 'd7', baseItemId?: string | null, activeItemIds?: string[] }} options
 */
export function computeThirtyDayInsights(experiment, record, { period = 'all', baseItemId = null, activeItemIds = null } = {}) {
  const { startDate, endDate, today } = experiment;
  const dates = periodDates(experiment, period);
  const items = record.items;
  const dayRate = date => { const { done, eligible } = tally(items, [date]); return pct(done, eligible); };
  const scored = dates.filter(date => dayRate(date) !== null);
  const total = tally(items, dates);

  // Daily trend: every day of the period (the whole experiment for "all"), today shown as in progress.
  const chartDates = period === 'all' ? range(startDate, endDate) : range(dates[0] ?? today, today < endDate ? today : endDate);
  const daily = chartDates.map(date => ({
    date,
    day: diffDays(date, startDate) + 1,
    rate: date < today ? dayRate(date) : null,
    state: date < today ? 'past' : date === today ? 'today' : 'future',
  }));

  /** @type {{ date: string, rate: number, missed: string[] } | null} */
  let lowest = null;
  for (const date of scored) {
    const rate = dayRate(date) ?? 0;
    if (lowest === null || rate < lowest.rate) lowest = { date, rate, missed: items.filter(item => item.byDate[date] === 'missed').map(item => item.label) };
  }

  const perItem = items.map(item => {
    const t = tally([item], dates);
    return { itemId: item.itemId, label: item.label, done: t.done, eligible: t.eligible, rate: pct(t.done, t.eligible) };
  }).filter(item => item.eligible > 0).sort((a, b) => b.rate - a.rate || b.eligible - a.eligible || a.label.localeCompare(b.label));
  const lowestItem = perItem.length > 1 && perItem.at(-1).rate < perItem.at(-2).rate ? perItem.at(-1).itemId : null; // no badge on a tie

  // Ripple effect: completion of the other items on days the base item was kept vs missed. Correlation only.
  const base = items.find(item => item.itemId === baseItemId) ?? null;
  let keystone = null;
  if (base) {
    const others = items.filter(item => item !== base);
    const kept = dates.filter(date => base.byDate[date] === 'done');
    const missed = dates.filter(date => base.byDate[date] === 'missed');
    const keptTally = tally(others, kept);
    const missedTally = tally(others, missed);
    keystone = {
      baseItemId: base.itemId, baseLabel: base.label,
      kept: { days: kept.length, rate: pct(keptTally.done, keptTally.eligible) },
      missed: { days: missed.length, rate: pct(missedTally.done, missedTally.eligible) },
      lowConfidence: Math.min(kept.length, missed.length) < LOW_CONFIDENCE_DAYS,
    };
  }

  // Recovery (2026-11-18, replaces the ripple card in the UI): after a missed day, how often the item was kept the next
  // day. Only pairs whose next day is closed (before today) and recorded count.
  const recoveryItems = [];
  let recoveryCases = 0, recovered = 0;
  for (const item of items) {
    if (activeItemIds && !activeItemIds.includes(item.itemId)) continue;
    let cases = 0, back = 0;
    for (const date of dates) {
      if (item.byDate[date] !== 'missed') continue;
      const next = addDays(date, 1);
      if (next >= today || !['done', 'missed'].includes(item.byDate[next])) continue;
      cases += 1; if (item.byDate[next] === 'done') back += 1;
    }
    recoveryCases += cases; recovered += back;
    if (cases > 0) recoveryItems.push({ itemId: item.itemId, label: item.label, cases, recovered: back, rate: pct(back, cases) });
  }
  recoveryItems.sort((a, b) => a.rate - b.rate || b.cases - a.cases || a.label.localeCompare(b.label));
  const recovery = { rate: pct(recovered, recoveryCases), cases: recoveryCases, recovered, items: recoveryItems, lowConfidence: recoveryCases < LOW_CONFIDENCE_DAYS };

  // Streaks: run of done days ending yesterday (plus today when already done); run of misses ending yesterday.
  const active = activeItemIds ? new Set(activeItemIds) : null;
  const streaks = [];
  const slipping = [];
  for (const item of items) {
    if (active && !active.has(item.itemId)) continue;
    let run = 0;
    for (let date = addDays(today, -1); date >= startDate && item.byDate[date] === 'done'; date = addDays(date, -1)) run += 1;
    if (item.byDate[today] === 'done') run += 1;
    if (run >= 2) streaks.push({ itemId: item.itemId, label: item.label, days: run });
    let misses = 0;
    for (let date = addDays(today, -1); date >= startDate && item.byDate[date] === 'missed'; date = addDays(date, -1)) misses += 1;
    if (misses >= 2) slipping.push({ itemId: item.itemId, label: item.label, days: misses, doneToday: item.byDate[today] === 'done' });
  }
  streaks.sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));
  slipping.sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));

  // Weekday pattern: only once two full weeks are recorded (counted over the whole experiment, not the period).
  const allClosed = periodDates(experiment, 'all').filter(date => dayRate(date) !== null);
  let weekday = null;
  if (allClosed.length >= WEEKDAY_MIN_DAYS) {
    weekday = Array.from({ length: 7 }, (_, index) => {
      const days = allClosed.filter(date => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 === index);
      const t = tally(items, days);
      return { weekday: index, days: days.length, rate: pct(t.done, t.eligible) };
    });
  }

  // Trend (2026-11-20): a 3-day moving average over the chart's closed days, and the last 3 recorded days against the
  // 3 before them. The moving average only uses recorded days in the window, so a gap does not drag it to zero.
  const scoredDaily = daily.filter(d => d.rate !== null);
  const movingAvg = daily.map((d, index) => {
    if (d.rate === null) return { date: d.date, avg: null };
    const window = daily.slice(Math.max(0, index - 2), index + 1).filter(x => x.rate !== null).map(x => x.rate);
    return { date: d.date, avg: Math.round(window.reduce((sum, v) => sum + v, 0) / window.length) };
  });
  const mean = list => (list.length ? Math.round(list.reduce((sum, d) => sum + d.rate, 0) / list.length) : null);
  const recentDays = scoredDaily.slice(-3), previousDays = scoredDaily.slice(-6, -3);
  const trend = scoredDaily.length >= 4
    ? { recent: mean(recentDays), previous: mean(previousDays), delta: mean(recentDays) - mean(previousDays), movingAvg }
    : { recent: mean(recentDays), previous: null, delta: null, movingAvg };

  const weeks = [];
  for (let week = mondayOf(startDate); week <= endDate; week = addDays(week, 7)) {
    weeks.push({ weekStart: week, kept: record.weekly[week] ?? null, state: week > today ? 'future' : week === mondayOf(today) ? 'current' : 'past' });
  }

  const weakest = perItem.length ? perItem.at(-1) : null;
  const suggestion = weakest && weakest.eligible >= 3 && weakest.rate < TARGET_RATE ? { itemId: weakest.itemId, label: weakest.label, rate: weakest.rate } : null;

  return {
    period, dates,
    summary: { rate: pct(total.done, total.eligible), done: total.done, eligible: total.eligible, recordedDays: scored.length, lowest },
    daily, trend, items: perItem, lowestItem, keystone, recovery, streaks, slipping,
    weekday, weekdayDays: allClosed.length,
    weeks, suggestion,
  };
}
