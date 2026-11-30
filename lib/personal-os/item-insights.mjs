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

// ---------------------------------------------------------------------------------------------------------------------
// Beyond counting (2026-11-29, user: "go further than the reference: things that make people say 'oh, it does this
// too?'; think about what this app is for"). The app is a self-observation experiment — what do I repeat, what do I
// avoid, under which conditions do I keep or slip — so each habit's page answers four questions with the data the app
// already has: How rooted is it (strength), what is it tied to (other habits, weather), when does it break, and what is
// the one change worth trying next. Deterministic: counts and fixed templates, no model call.

/** Habit strength 0–100: an exponentially weighted share of kept days (half-life 13 counted days, as Loop Habit Tracker
 *  does), so recent days weigh more and one miss dents it without erasing it. Returns the series for the curve. */
export const STRENGTH_HALF_LIFE = 13;
export function habitStrength({ byDate, startDate, endDate, today }) {
  const m = Math.pow(0.5, 1 / STRENGTH_HALF_LIFE);
  let s = 0;
  const series = [];
  for (const date of range(startDate, today < endDate ? today : endDate)) {
    const status = byDate[date];
    if (status === 'na' || status === undefined || (date === today && status !== 'done')) continue;
    s = s * m + (status === 'done' ? 1 - m : 0);
    series.push({ date, value: Math.round(s * 100) });
  }
  const value = series.length ? series.at(-1).value : 0;
  const stage = value >= 80 ? 'auto' : value >= 60 ? 'rooted' : value >= 30 ? 'sprout' : 'seed';
  return { value, rawValue: s * 100, stage, series };
}

/** How this habit moves with the others. Keystone: the other habits' rate on days this one was kept vs missed. Partner:
 *  the habit that most often goes the same way (both kept or both missed) over days both counted. */
export function habitLinks({ itemId, items, startDate, endDate, today }) {
  const lastClosed = addDays(today, -1) < endDate ? addDays(today, -1) : endDate;
  const dates = range(startDate, lastClosed);
  const self = items.find(item => item.itemId === itemId);
  const others = items.filter(item => item.itemId !== itemId);
  if (!self || !others.length) return null;
  const rateOn = days => {
    let done = 0, total = 0;
    for (const other of others) for (const date of days) { const s = other.byDate[date]; if (scored(s)) { total += 1; if (s === 'done') done += 1; } }
    return { rate: pct(done, total), days: days.length };
  };
  const kept = rateOn(dates.filter(date => self.byDate[date] === 'done'));
  const missed = rateOn(dates.filter(date => self.byDate[date] === 'missed'));
  const lift = kept.rate !== null && missed.rate !== null ? kept.rate - missed.rate : null;
  const keystone = lift !== null && kept.days >= 3 && missed.days >= 3 && lift >= 20;
  const partners = others.map(other => {
    const both = dates.filter(date => scored(self.byDate[date]) && scored(other.byDate[date]));
    const same = both.filter(date => self.byDate[date] === other.byDate[date]).length;
    const missTogether = both.filter(date => self.byDate[date] === 'missed');
    const alsoMissed = missTogether.filter(date => other.byDate[date] === 'missed').length;
    return { itemId: other.itemId, label: other.label, days: both.length, agree: pct(same, both.length), missedTogether: pct(alsoMissed, missTogether.length), misses: missTogether.length };
  }).filter(p => p.days >= 7);
  const partner = partners.length ? partners.reduce((a, b) => (b.agree > a.agree ? b : a)) : null;
  const domino = partners.filter(p => p.misses >= 3).reduce((a, b) => (!a || b.missedTogether > a.missedTogether ? b : a), null);
  return { kept, missed, lift, keystone, partner: partner && partner.agree >= 70 ? partner : null, domino: domino && domino.missedTogether >= 60 ? domino : null };
}

/** Kept rate by the day's weather (groups decided by the caller) and on cold days (max ≤ 3 °C). */
export function weatherEffect({ byDate, startDate, endDate, today, weather, group }) {
  const lastClosed = addDays(today, -1) < endDate ? addDays(today, -1) : endDate;
  const buckets = {};
  const add = (key, status) => { const b = buckets[key] ??= { done: 0, days: 0 }; b.days += 1; if (status === 'done') b.done += 1; };
  for (const date of range(startDate, lastClosed)) {
    const w = weather[date], status = byDate[date];
    if (!w || !scored(status)) continue;
    add(group(w), status);
    if (typeof w.tempMax === 'number' && w.tempMax <= 3) add('cold', status);
  }
  return Object.fromEntries(Object.entries(buckets).map(([key, b]) => [key, { ...b, rate: pct(b.done, b.days) }]));
}

/** Keep a rounded percentage from claiming the target when the required whole count is still missing. */
export function targetCompletionRate(done, total, target = 80) {
  if (!total) return null;
  const raw = done / total * 100, rounded = Math.round(raw);
  return done < Math.ceil(target / 100 * total) && rounded >= target ? Math.floor(raw * 10) / 10 : rounded;
}

/** Where the period will land at the recent pace, and what reaching the 80 % target still takes. */
export function finishLine({ byDate, startDate, endDate, today, target = 80 }) {
  const lastClosed = addDays(today, -1) < endDate ? addDays(today, -1) : endDate;
  const closed = range(startDate, lastClosed).filter(date => scored(byDate[date]));
  const todayDone = today >= startDate && today <= endDate && byDate[today] === 'done';
  const done = closed.filter(date => byDate[date] === 'done').length + (todayDone ? 1 : 0);
  const remainingDates = range(today > startDate ? today : startDate, endDate).filter(date => byDate[date] === 'pending' || (date === today && byDate[date] === 'missed'));
  const remaining = remainingDates.length, total = closed.length + remaining + (todayDone ? 1 : 0);
  const recent = closed.slice(-14);
  const pace = recent.length ? recent.filter(date => byDate[date] === 'done').length / recent.length : null;
  const projected = pace === null ? null : Math.min(total, Math.round(done + remaining * pace));
  const needed = Math.max(0, Math.ceil((target / 100) * total) - done);
  const maxDone = done + remaining;
  return { done, remaining, remainingDates, includesToday: remainingDates.includes(today), total, projected,
    projectedRate: projected === null ? null : targetCompletionRate(projected, total, target), maxDone, maxRate: targetCompletionRate(maxDone, total, target), needed,
    reachable: total > 0 && needed <= remaining, secured: total > 0 && needed === 0, target };
}

/** An upper bound, not a success probability: every remaining scheduled occasion is kept, through the existing end date.
 * @param {{strength:{value:number,rawValue?:number},remainingDates:string[]}} input
 */
export function strengthForecast({ strength, remainingDates }) {
  const m = Math.pow(0.5, 1 / STRENGTH_HALF_LIFE);
  let s = (strength.rawValue ?? strength.value) / 100;
  const series = remainingDates.map(date => { s = s * m + (1 - m); return { date, value: Math.round(s * 100) }; });
  return { series, maxValue: series.at(-1)?.value ?? strength.value, remaining: remainingDates.length };
}

/** Tomorrow's chance to keep it, within this period and its schedule.
 * @param {{insights:any,today:string,endDate?:string,byDate?:Record<string,string>}} input
 */
export function tomorrowOutlook({ insights, today, endDate, byDate }) {
  const tomorrow = addDays(today, 1);
  if ((endDate && tomorrow > endDate) || (byDate && byDate[tomorrow] !== "pending")) return null;
  const recent = insights.trend?.recent ?? insights.rate;
  if (recent === null || insights.eligible < 5) return null;
  let p = recent;
  const reasons = [{ kind: 'pace', value: recent }];
  const wd = (new Date(`${tomorrow}T00:00:00Z`).getUTCDay() + 6) % 7;
  const day = insights.weekday?.[wd];
  if (day && day.days >= 2 && day.rate !== null) { p = 0.6 * p + 0.4 * day.rate; reasons.push({ kind: 'weekday', weekday: wd, value: day.rate }); }
  const missedYesterday = insights.lastMissed === addDays(today, -1);
  if (missedYesterday && insights.recovery.rate !== null && insights.recovery.cases >= 2) { p = 0.7 * p + 0.3 * insights.recovery.rate; reasons.push({ kind: 'recovery', value: insights.recovery.rate }); }
  const chance = Math.round(p);
  return { date: tomorrow, weekday: wd, chance, level: chance >= 75 ? 'high' : chance >= 50 ? 'mid' : 'low', reasons };
}

/** The next milestones worth aiming at: a streak, a count of kept days, the next strength stage.
 * @param {{insights:any,strength:any,finish?:{done:number,remaining:number,maxDone:number}|null}} input
 */
export function milestones({ insights, strength, finish = null }) {
  const list = [];
  const streakGoal = [3, 7, 14, 21, 30, 50, 66, 100].find(n => n > insights.streak.current);
  if (streakGoal) list.push({ kind: 'streak', goal: streakGoal, left: streakGoal - insights.streak.current });
  const totalGoal = [10, 20, 30, 50, 66, 100, 150, 200, 300, 365].find(n => n > (finish?.done ?? insights.done));
  if (totalGoal) list.push({ kind: 'total', goal: totalGoal, left: totalGoal - (finish?.done ?? insights.done) });
  const stageGoal = strength.value < 30 ? 30 : strength.value < 60 ? 60 : strength.value < 80 ? 80 : null;
  if (stageGoal !== null) {
    // Days of keeping it in a row until the strength reaches the next stage.
    const m = Math.pow(0.5, 1 / STRENGTH_HALF_LIFE);
    let s = (strength.rawValue ?? strength.value) / 100, days = 0;
    while (Math.round(s * 100) < stageGoal && days < 200) { s = s * m + (1 - m); days += 1; }
    list.push({ kind: 'stage', goal: stageGoal, left: days });
  }
  if (!finish) return list;
  const feasible = list.filter(goal => goal.left <= finish.remaining);
  if (!feasible.length && finish.remaining > 0) feasible.push({ kind: 'finish', goal: finish.maxDone, left: finish.remaining });
  return feasible;
}

/**
 * The one or two changes worth trying next, chosen from what the record shows (implementation intentions: "when X,
 * I will Y"). Each comes with the evidence that picked it.
 */
export function nextPlans({ label, insights, links, weatherRates, causes = [], finish }) {
  const plans = [];
  const top = causes[0]?.cause;
  const anchor = links?.partner && links.partner.agree >= 70 ? links.partner.label : null;
  if (top === 'tired') plans.push({ id: 'tiny', title: `피곤한 날엔 2분 버전`, body: `‘${label}’을 가장 작은 단위로 줄여서라도 이어 가요. 0과 1의 차이가 가장 커요.`, evidence: `놓친 이유 1위: 피곤 (${causes[0].count}번)` });
  if (top === 'forgot') plans.push({ id: 'anchor', title: anchor ? `‘${anchor}’ 바로 다음에` : '이미 하는 일에 붙이기', body: anchor ? `‘${anchor}’을 끝내면 이어서 ‘${label}’ — 이미 같이 움직이는 습관에 붙이면 잊지 않아요.` : `매일 하는 일(양치, 커피) 바로 뒤를 ‘${label}’ 자리로 정해요.`, evidence: `놓친 이유 1위: 잊음 (${causes[0].count}번)` });
  if (top === 'overtime' || top === 'plans') plans.push({ id: 'morning', title: '하루의 앞쪽으로 옮기기', body: `저녁이 흔들리는 날이 많아요. ‘${label}’을 출근 전이나 점심에 먼저 끝내 보세요.`, evidence: `놓친 이유 1위: ${top === 'overtime' ? '야근' : '약속'} (${causes[0].count}번)` });
  if (top === 'environment') plans.push({ id: 'setup', title: '전날 밤에 준비해 두기', body: `시작하기까지의 단계를 하나 줄여요. 필요한 것을 눈에 보이는 곳에 미리 꺼내 둬요.`, evidence: `놓친 이유 1위: 환경 (${causes[0].count}번)` });
  if (insights.worstDay && insights.bestDay && insights.bestDay.rate - insights.worstDay.rate >= 25) {
    const name = ['월', '화', '수', '목', '금', '토', '일'][insights.worstDay.weekday];
    plans.push({ id: 'weekday', title: `${name}요일 전용 계획`, body: `${name}요일엔 시간과 장소를 미리 정해 두세요. 가장 약한 요일만 바꿔도 전체가 올라가요.`, evidence: `${name}요일 ${insights.worstDay.rate}% · 가장 강한 요일 ${insights.bestDay.rate}%` });
  }
  const wet = weatherRates?.wet, clear = weatherRates?.clear;
  if (wet && clear && wet.days >= 3 && clear.days >= 3 && clear.rate - wet.rate >= 25) plans.push({ id: 'rain', title: '비 오는 날 대체 버전', body: `비·눈 오는 날에 할 실내 버전을 하나 정해 두세요.`, evidence: `비·눈 ${wet.rate}% · 맑은 날 ${clear.rate}%` });
  if (insights.recovery.cases >= 3 && insights.recovery.rate !== null && insights.recovery.rate < 50) plans.push({ id: 'never2', title: '두 번 연속 놓치지 않기', body: `한 번은 괜찮아요. 놓친 다음 날만은 꼭 지키는 걸 규칙으로 해요.`, evidence: `놓친 다음 날 다시 지킨 비율 ${insights.recovery.rate}%` });
  if (links?.domino) plans.push({ id: 'domino', title: `‘${links.domino.label}’ 먼저 지키기`, body: `‘${links.domino.label}’을 놓친 날 이 습관도 같이 무너졌어요. 둘 중 하나만 할 수 있다면 쉬운 쪽부터 지켜서 연쇄를 끊어요.`, evidence: `이 습관을 놓친 날의 ${links.domino.missedTogether}%에 ‘${links.domino.label}’도 놓침` });
  if (!plans.length && insights.rate !== null && insights.rate >= 85 && insights.eligible >= 10) plans.push({ id: 'level', title: '다음 단계로', body: links?.keystone ? `‘${label}’은 다른 습관까지 끌어올리는 핵심 습관이에요. 이 습관 바로 뒤에 새 습관을 하나 붙여 보세요.` : `충분히 자리 잡았어요. 강도를 조금 올리거나, 이 습관 뒤에 새 습관을 붙여 보세요.`, evidence: `달성률 ${insights.rate}%` });
  if (!plans.length && finish && !finish.secured && finish.reachable) plans.push({ id: 'finish', title: `남은 ${finish.remaining}일 중 ${finish.needed}일`, body: `이만큼만 지키면 목표 ${finish.target}%에 닿아요.`, evidence: finish.projectedRate === null ? `남은 실천 ${finish.remaining}회` : `최근 기록 기준 예상 ${finish.projectedRate}%` });
  return plans.slice(0, 3);
}

/**
 * The line under a habit's strength (2026-11-30, user: "make the quote fit the situation, and vary it"). Picked from the
 * pool that fits where the person is — just missed, a streak broken, the first week, a run of 7+, settled in, or any
 * day — and stable for the day (date + habit). Lines are short enough for one line after "N일째 ·". Attributions are
 * the real sources: Lally et al. 2010 (median 66 days to automaticity; one missed day did not materially affect it;
 * gains are largest early), James Clear (Atomic Habits), BJ Fogg (Tiny Habits), Wendy Wood (Good Habits, Bad Habits:
 * ~43% of daily actions are habits), Will Durant (the "we are what we repeatedly do" line usually given to Aristotle).
 */
const HABIT_LINES = {
  missed: [['두 번 연속만 피해요', 'James Clear'], ['하루 놓쳐도 괜찮아요', 'Lally'], ['오늘 다시 하면 이어져요', '']],
  broken: [['하루 놓쳐도 괜찮아요', 'Lally'], ['작심삼일도 열 번이면 한 달', ''], ['다시 시작하는 것도 습관', '']],
  early: [['초반 반복이 가장 크게 쌓여요', 'Lally'], ['작게, 대신 매일', 'BJ Fogg'], ['66일이면 몸에 붙어요', 'Lally']],
  streak: [['한 번이 나에게 던지는 한 표', 'James Clear'], ['반복하는 것이 곧 나예요', 'Will Durant'], ['이 흐름 그대로 가요', '']],
  settled: [['하루 행동의 43%는 습관', 'Wendy Wood'], ['목표보다 시스템', 'James Clear'], ['반복하는 것이 곧 나예요', 'Will Durant']],
  any: [['66일이면 몸에 붙어요', 'Lally'], ['작심삼일도 열 번이면 한 달', ''], ['목표보다 시스템', 'James Clear'], ['작게, 대신 매일', 'BJ Fogg']],
};
export function habitLine({ insights, strength, today, itemId = '' }) {
  const yesterday = addDays(today, -1);
  const situation = insights.lastMissed === yesterday && !insights.todayDone ? 'missed'
    : insights.streak.current === 0 && insights.streak.best >= 3 ? 'broken'
    : insights.daysSince <= 7 || strength.stage === 'seed' ? 'early'
    : strength.stage === 'auto' ? 'settled'
    : insights.streak.current >= 7 ? 'streak' : 'any';
  const pool = HABIT_LINES[situation];
  let h = 0; for (const c of `${today}:${itemId}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [text, by] = pool[h % pool.length];
  return { situation, text, by };
}
