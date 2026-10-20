// "지금 할 일" candidates for the v2 home, derived only from data the app already stores.
// Order follows decision D-10 where data exists: 지난 마감 → 오늘·내일 마감 → 오늘 다시 볼 복습.
// Not available yet (no backend): user pin, project next actions / nearest milestone (IMPL-02).

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);
}

function addDays(iso, days) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * @param {{ goals: Array<{id:string,title:string,targetDate:string|null,status:string}>, lamEntries: Array<{id:string,topic:string,reviewDate:string|null}>, todayIso: string }} input
 * @returns {Array<{ id: string, kind: "goal"|"lam_review", title: string, badge: string, tone: string, source: string, detail: string, reason: string, href: string }>}
 */
export function buildFocusCandidates({ goals, lamEntries, todayIso }) {
  const tomorrow = addDays(todayIso, 1);
  const active = goals.filter(goal => goal.status === "active" && goal.targetDate);
  const overdue = active.filter(goal => goal.targetDate < todayIso).sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.title.localeCompare(b.title));
  const dueSoon = active.filter(goal => goal.targetDate === todayIso || goal.targetDate === tomorrow).sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.title.localeCompare(b.title));
  const reviews = lamEntries.filter(entry => entry.reviewDate && entry.reviewDate <= todayIso).sort((a, b) => a.reviewDate.localeCompare(b.reviewDate));
  return [
    ...overdue.map(goal => ({
      id: `goal-${goal.id}`, kind: "goal", title: goal.title, badge: `지연 ${daysBetween(goal.targetDate, todayIso)}일`, tone: "danger",
      source: "목표 · 프로젝트", detail: `목표 날짜 ${goal.targetDate}`, reason: "목표 날짜가 지났습니다", href: "/life#goals",
    })),
    ...dueSoon.map(goal => ({
      id: `goal-${goal.id}`, kind: "goal", title: goal.title, badge: goal.targetDate === todayIso ? "오늘 마감" : "내일 마감", tone: "deadline",
      source: "목표 · 프로젝트", detail: `목표 날짜 ${goal.targetDate}`, reason: goal.targetDate === todayIso ? "오늘이 목표 날짜입니다" : "내일이 목표 날짜입니다", href: "/life#goals",
    })),
    ...reviews.map(entry => ({
      id: `lam-${entry.id}`, kind: "lam_review", title: entry.topic, badge: "복습", tone: "learn",
      source: "Lam 학습일지", detail: `복습 예정 ${entry.reviewDate}`, reason: "오늘 다시 볼 복습입니다", href: "/lam-journal",
    })),
  ];
}
