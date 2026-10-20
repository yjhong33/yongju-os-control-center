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

// ---------------------------------------------------------------------------------------------
// UX-01 home "지금 할 일": what can be done now — project next actions/steps due or planned for today,
// pinned projects, goal dates and Lam reviews. Google Calendar events are NOT candidates (they are shown
// under "오늘 일정"); they only add a short context line. Nothing here writes or links items by title.

/**
 * @param {{
 *   projects: Array<{id:string,title:string,status:string,archivedAt:string|null,nextAction?:string|null,plannedOn?:string|null,pinned?:boolean,execution?:{nextStepTitle:string|null,nextStepDueOn:string|null,blockedCount:number,overdueCount:number}|null}>,
 *   goals: Array<{id:string,title:string,targetDate:string|null,status:string}>,
 *   lamEntries: Array<{id:string,topic:string,reviewDate:string|null}>,
 *   todayIso: string,
 * }} input
 * @returns {Array<{id:string,kind:"project"|"goal"|"lam_review",projectId?:string,hasStep?:boolean,title:string,context:string,badge:string,tone:string,reason:string,href:string,rank:number}>}
 */
export function buildNowList({ projects, goals, lamEntries, todayIso }) {
  const tomorrow = addDays(todayIso, 1);
  const out = [];
  for (const project of projects ?? []) {
    if (project.status !== "active" || project.archivedAt) continue;
    const step = project.execution?.nextStepTitle ?? null;
    const action = step ?? project.nextAction ?? null;
    if (!action) continue;
    const due = step ? project.execution?.nextStepDueOn ?? null : null;
    const planned = project.plannedOn ?? null;
    const base = { id: `project-${project.id}`, kind: "project", projectId: project.id, hasStep: Boolean(step), title: action, context: project.title, href: `/projects?id=${encodeURIComponent(project.id)}` };
    if (due && due < todayIso) out.push({ ...base, badge: `지연 ${daysBetween(due, todayIso)}일`, tone: "danger", reason: `단계 기한 ${due}이 지났습니다`, rank: 0 });
    else if (due === todayIso) out.push({ ...base, badge: "오늘 기한", tone: "deadline", reason: "오늘이 단계 기한입니다", rank: 1 });
    else if (planned && planned <= todayIso) out.push({ ...base, badge: planned < todayIso ? "예정일 지남" : "오늘 예정", tone: planned < todayIso ? "deadline" : "primary", reason: planned < todayIso ? `실행 예정일 ${planned}이 지났습니다` : "오늘 실행하기로 정한 행동입니다", rank: planned < todayIso ? 1 : 2 });
    else if (project.pinned) out.push({ ...base, badge: "고정", tone: "primary", reason: "고정한 프로젝트의 다음 행동입니다", rank: 3 });
  }
  for (const goal of goals ?? []) {
    if (goal.status !== "active" || !goal.targetDate) continue;
    const base = { id: `goal-${goal.id}`, kind: "goal", title: goal.title, context: "목표", href: "/settings#goals" };
    if (goal.targetDate < todayIso) out.push({ ...base, badge: `지연 ${daysBetween(goal.targetDate, todayIso)}일`, tone: "danger", reason: `목표 날짜 ${goal.targetDate}이 지났습니다`, rank: 0 });
    else if (goal.targetDate === todayIso) out.push({ ...base, badge: "오늘 마감", tone: "deadline", reason: "오늘이 목표 날짜입니다", rank: 1 });
    else if (goal.targetDate === tomorrow) out.push({ ...base, badge: "내일 마감", tone: "neutral", reason: "내일이 목표 날짜입니다", rank: 5 });
  }
  for (const entry of lamEntries ?? []) {
    if (!entry.reviewDate || entry.reviewDate > todayIso) continue;
    out.push({ id: `lam-${entry.id}`, kind: "lam_review", title: entry.topic, context: "Lam 복습", badge: "복습", tone: "learn", reason: entry.reviewDate < todayIso ? `복습 예정일 ${entry.reviewDate}이 지났습니다` : "오늘 다시 볼 복습입니다", href: `/projects?module=lam&entry=${encodeURIComponent(entry.id)}`, rank: 4 });
  }
  return out.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title, "ko"));
}

/**
 * Short context from today's timed Google events: the one in progress, else the next one within 3 hours.
 * Informational only — it does not reorder or create to-dos.
 * @param {Array<{title:string,allDay:boolean,start:string,end:string}>} events
 * @param {number} nowMs
 */
export function scheduleContext(events, nowMs) {
  const timed = (events ?? []).filter(e => !e.allDay).map(e => ({ ...e, s: Date.parse(e.start), e: Date.parse(e.end) })).filter(e => Number.isFinite(e.s) && Number.isFinite(e.e)).sort((a, b) => a.s - b.s);
  const hhmm = ms => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));
  const current = timed.find(e => e.s <= nowMs && nowMs < e.e);
  if (current) return { kind: "current", text: `지금 일정: ${current.title || "(제목 없음)"} · ${hhmm(current.e)}까지` };
  const next = timed.find(e => e.s > nowMs && e.s - nowMs <= 3 * 3600_000);
  if (next) return { kind: "next", text: `다음 일정 ${hhmm(next.s)} ${next.title || "(제목 없음)"} · ${Math.round((next.s - nowMs) / 60_000)}분 남음` };
  return null;
}
