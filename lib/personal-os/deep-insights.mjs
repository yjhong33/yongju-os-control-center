// Deeper 30 Days insights (2026-12-07, owner: "이런 기능 실제로 있으면 좋겠는데 만들어서 추가해줘").
// Pure, deterministic counts over the same per-item daily record as thirty-days-insights.mjs (done | missed | pending | na
// per date). No model call and no generated text: every number is a count over stored checks; every sentence is a
// fixed template in the UI. Associations only — the UI never claims one habit causes another.
import { addDays } from './model.mjs';
import { periodDates } from './thirty-days-insights.mjs';

export const KEYSTONE_MIN_DAYS = 3;   // the hub needs at least this many kept AND missed days
export const KEYSTONE_CLEAR_LIFT = 10; // below this many %p no habit is called the keystone
export const DROPOFF_MIN_TRIES = 3;   // a streak day is called the hard day only with this many tries
export const TYPE_MIN_DAYS = 14;      // the habit type report opens after two recorded weeks
export const GOLDEN_MIN_DAYS = 7;     // golden time needs a week of days with a same-day check

const pct = (done, total) => (total ? Math.round((done / total) * 100) : null);
const recorded = status => status === 'done' || status === 'missed';
const isWeekend = date => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
const activeOnly = (record, activeIds) => record.items.filter(item => !activeIds || activeIds.includes(item.itemId));

function tally(items, dates) {
  let done = 0, eligible = 0;
  for (const item of items) for (const date of dates) {
    const status = item.byDate[date];
    if (recorded(status)) { eligible += 1; if (status === 'done') done += 1; }
  }
  return { done, eligible };
}

/**
 * 핵심 습관: for each habit, how the other habits did on days it was kept vs missed. The hub is the habit with the largest
 * gap ("lift", %p). Returns null until one habit has KEYSTONE_MIN_DAYS kept and missed days.
 * @param {{ items: { itemId: string, label: string, byDate: Record<string, string> }[] }} record
 * @param {string[]} dates closed dates to count
 * @param {string[] | null} [activeIds]
 */
export function keystoneMap(record, dates, activeIds = null) {
  const items = activeOnly(record, activeIds);
  if (items.length < 2) return null;
  let best = null;
  for (const base of items) {
    const kept = dates.filter(date => base.byDate[date] === 'done');
    const missed = dates.filter(date => base.byDate[date] === 'missed');
    if (kept.length < KEYSTONE_MIN_DAYS || missed.length < KEYSTONE_MIN_DAYS) continue;
    const others = items.filter(item => item !== base);
    const k = tally(others, kept), m = tally(others, missed);
    if (!k.eligible || !m.eligible) continue;
    /** @type {{ itemId: string, label: string, kept: number, missed: number, lift: number }[]} */
    const links = [];
    for (const item of others) {
      const kt = tally([item], kept), mt = tally([item], missed);
      if (!kt.eligible || !mt.eligible) continue;
      const keptRate = pct(kt.done, kt.eligible) ?? 0, missedRate = pct(mt.done, mt.eligible) ?? 0;
      links.push({ itemId: item.itemId, label: item.label, kept: keptRate, missed: missedRate, lift: keptRate - missedRate });
    }
    links.sort((a, b) => b.lift - a.lift || a.label.localeCompare(b.label));
    const keptRate = pct(k.done, k.eligible) ?? 0, missedRate = pct(m.done, m.eligible) ?? 0;
    const candidate = {
      itemId: base.itemId, label: base.label, keptDays: kept.length, missedDays: missed.length,
      kept: keptRate, missed: missedRate, lift: keptRate - missedRate,
      ratio: missedRate ? Math.round((keptRate / missedRate) * 10) / 10 : null, links,
    };
    if (!best || candidate.lift > best.lift || (candidate.lift === best.lift && candidate.keptDays + candidate.missedDays > best.keptDays + best.missedDays)) best = candidate;
  }
  return best ? { ...best, clear: best.lift >= KEYSTONE_CLEAR_LIFT } : null;
}

/**
 * 고비 예측: for every streak, the share of tries that kept going on its n-th day (n ≥ 2). A rest day (na) or an
 * unrecorded day neither breaks nor extends a streak. The hard day is the lowest share among days with enough tries.
 * Alerts name active habits whose next try is that day: today when not done yet, otherwise the next try.
 * @param {{ items: { itemId: string, label: string, byDate: Record<string, string> }[] }} record
 * @param {{ startDate: string, endDate: string, today: string }} experiment
 * @param {string[] | null} [activeIds]
 */
export function dropoffCurve(record, experiment, activeIds = null) {
  const dates = periodDates(experiment, 'all');
  const items = activeOnly(record, activeIds);
  /** @type {Map<number, { tries: number, kept: number }>} */
  const byDay = new Map();
  const runs = new Map();
  for (const item of items) {
    let run = 0;
    for (const date of dates) {
      const status = item.byDate[date];
      if (!recorded(status)) continue;
      const n = run + 1;
      if (n >= 2) { const slot = byDay.get(n) ?? { tries: 0, kept: 0 }; slot.tries += 1; if (status === 'done') slot.kept += 1; byDay.set(n, slot); }
      run = status === 'done' ? n : 0;
    }
    runs.set(item.itemId, run);
  }
  // Only days with enough tries are drawn, so the line never dips below the marked hard day on a thin sample.
  const points = [...byDay.entries()].filter(([day, slot]) => day <= 14 && slot.tries >= DROPOFF_MIN_TRIES).sort((a, b) => a[0] - b[0])
    .map(([day, slot]) => ({ day, tries: slot.tries, kept: slot.kept, rate: pct(slot.kept, slot.tries) ?? 0 }));
  const hard = points.length >= 2 ? [...points].sort((a, b) => a.rate - b.rate || a.day - b.day)[0] : null;
  const risk = hard ? { day: hard.day, tries: hard.tries, breaks: hard.tries - hard.kept, rate: hard.rate } : null;
  const alerts = [];
  if (risk && experiment.today <= experiment.endDate) {
    for (const item of items) {
      const run = runs.get(item.itemId) ?? 0;
      const doneToday = item.byDate[experiment.today] === 'done';
      const next = doneToday ? run + 2 : run + 1;
      if (next === risk.day && (!doneToday || addDays(experiment.today, 1) <= experiment.endDate)) alerts.push({ itemId: item.itemId, label: item.label, when: doneToday ? 'next' : 'today' });
    }
  }
  return { points, risk, alerts };
}

/**
 * 습관 유형: five 0–100 scores over all closed days, the type named by the two highest. Opens after TYPE_MIN_DAYS
 * recorded days; a score needs 3 cases and the report needs 4 scores.
 * steady = completion; flow = kept the day after a kept day; bounce = kept the day after a missed day;
 * weekend = completion on Sat/Sun; recent = completion over the last 7 closed days.
 * @param {{ items: { itemId: string, label: string, byDate: Record<string, string> }[] }} record
 * @param {{ startDate: string, endDate: string, today: string }} experiment
 * @param {string[] | null} [activeIds]
 */
export function habitType(record, experiment, activeIds = null) {
  const dates = periodDates(experiment, 'all');
  const items = activeOnly(record, activeIds);
  const recordedDays = dates.filter(date => items.some(item => recorded(item.byDate[date]))).length;
  let flowTries = 0, flowKept = 0, bounceTries = 0, bounceKept = 0, longest = 0;
  for (const item of items) {
    let prev = null, run = 0;
    for (const date of dates) {
      const status = item.byDate[date];
      if (!recorded(status)) continue;
      if (prev === 'done') { flowTries += 1; if (status === 'done') flowKept += 1; }
      if (prev === 'missed') { bounceTries += 1; if (status === 'done') bounceKept += 1; }
      run = status === 'done' ? run + 1 : 0; longest = Math.max(longest, run);
      prev = status;
    }
  }
  const all = tally(items, dates), weekend = tally(items, dates.filter(isWeekend)), recent = tally(items, dates.slice(-7));
  const score = (done, tries) => (tries >= 3 ? pct(done, tries) : null);
  const axes = [
    { id: 'steady', value: score(all.done, all.eligible) },
    { id: 'flow', value: score(flowKept, flowTries) },
    { id: 'bounce', value: score(bounceKept, bounceTries) },
    { id: 'weekend', value: score(weekend.done, weekend.eligible) },
    { id: 'recent', value: score(recent.done, recent.eligible) },
  ];
  const scored = axes.filter(a => a.value !== null);
  const ready = recordedDays >= TYPE_MIN_DAYS && scored.length >= 4;
  const ranked = [...scored].sort((a, b) => b.value - a.value || axes.indexOf(a) - axes.indexOf(b));
  return {
    ready, recordedDays, axes, longest, rate: pct(all.done, all.eligible), done: all.done, eligible: all.eligible,
    top: ready ? ranked[0].id : null, second: ready ? ranked[1].id : null,
  };
}

/**
 * 골든 타임: when done checks happen (weekday × 2-hour block, 06–24 KST) and how the whole day went by the time of its
 * first same-day check. Needs `checkTimes` from GET …/insights?include=record (docs/contracts/thirty-days-insights.md,
 * Codex handoff); returns null without them or with fewer than GOLDEN_MIN_DAYS days.
 * @param {{ items: { itemId: string, byDate: Record<string, string> }[] }} record
 * @param {{ itemId: string, date: string, minute: number }[]} checkTimes minute of the KST day the check was made on that date
 * @param {string[]} dates closed dates to count
 * @param {string[] | null} [activeIds]
 */
export function goldenTime(record, checkTimes, dates, activeIds = null) {
  if (!Array.isArray(checkTimes)) return null;
  const items = activeOnly(record, activeIds), ids = new Set(items.map(item => item.itemId)), inRange = new Set(dates);
  const valid = checkTimes.filter(c => ids.has(c.itemId) && inRange.has(c.date) && Number.isFinite(c.minute) && c.minute >= 0 && c.minute < 1440
    && items.find(item => item.itemId === c.itemId)?.byDate[c.date] === 'done');
  const grid = Array.from({ length: 7 }, () => Array(9).fill(0));
  for (const c of valid) {
    const block = Math.min(8, Math.max(0, Math.floor((c.minute - 360) / 120)));
    grid[(new Date(`${c.date}T00:00:00Z`).getUTCDay() + 6) % 7][block] += 1;
  }
  const first = new Map();
  for (const c of valid) first.set(c.date, Math.min(first.get(c.date) ?? 1440, c.minute));
  if (first.size < GOLDEN_MIN_DAYS) return null;
  const slots = [{ id: 'early', to: 480 }, { id: 'morning', to: 720 }, { id: 'afternoon', to: 1080 }, { id: 'evening', to: 1440 }];
  const starts = slots.map((slot, index) => {
    const from = index ? slots[index - 1].to : 0;
    const days = [...first].filter(([, minute]) => minute >= from && minute < slot.to).map(([date]) => date);
    const t = tally(items, days);
    return { id: slot.id, days: days.length, rate: days.length >= 3 ? pct(t.done, t.eligible) : null };
  });
  let peak = { weekday: 0, block: 0, count: 0 };
  grid.forEach((row, weekday) => row.forEach((count, block) => { if (count > peak.count) peak = { weekday, block, count }; }));
  const max = peak.count;
  return { grid, max, peak, starts, days: first.size };
}
