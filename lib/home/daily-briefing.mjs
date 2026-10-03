function addDays(isoDate, delta) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function itemsOnDate(date, { goals, journal, lamEntries }) {
  const items = [];
  for (const goal of goals ?? []) {
    if (goal.targetDate === date) items.push({ type: "goal", id: `goal-${goal.id}`, title: goal.title, detail: "목표 날짜", href: "/life#goals" });
  }
  for (const entry of journal ?? []) {
    if (entry.occurredAt === date) items.push({ type: "journal", id: `journal-${entry.id}`, title: entry.title, detail: "메모", href: "/life#footsteps" });
  }
  for (const entry of lamEntries ?? []) {
    if (entry.studyDate === date) items.push({ type: "lam", id: `lam-${entry.id}`, title: entry.topic, detail: "학습", href: "/lam-journal" });
    if (entry.reviewDate === date) items.push({ type: "lam_review", id: `lam-review-${entry.id}`, title: entry.topic, detail: "복습 예정", href: "/lam-journal" });
  }
  return items;
}

/**
 * @param {{ goals?: Array<{id: string, title: string, targetDate: string|null}>, journal?: Array<{id: string, title: string, occurredAt: string}>, lamEntries?: Array<{id: string, topic: string, studyDate: string, reviewDate: string|null}>, todayIso: string, pastDays?: number, futureDays?: number }} options
 */
export function buildDailyBriefing(options) {
  const { todayIso, pastDays = 6, futureDays = 7 } = options ?? {};
  if (!todayIso || !/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) throw new Error("INVALID_DATE");
  const source = { goals: options?.goals ?? [], journal: options?.journal ?? [], lamEntries: options?.lamEntries ?? [] };
  const tomorrowIso = addDays(todayIso, 1);
  const days = [];
  for (let offset = -pastDays; offset <= futureDays; offset += 1) {
    const date = addDays(todayIso, offset);
    const items = itemsOnDate(date, source);
    days.push({ date, isToday: offset === 0, hasItems: items.length > 0, itemCount: items.length });
  }
  return {
    today: itemsOnDate(todayIso, source),
    tomorrow: itemsOnDate(tomorrowIso, source),
    days,
  };
}
