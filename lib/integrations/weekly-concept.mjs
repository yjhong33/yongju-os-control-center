// Weekly concept integration point (주간 컨셉). Contract: docs/contracts/project-execution-weekly.md (Codex 2026-10-08):
// GET /api/weekly-concepts?weekStart=, GET ?history=1, PUT { weekStart, title, body, expectedVersion, projectIds?, retrospective? }.
// One site ledger per user and week (KST Monday start). Notion only links to it; no Notion ledger, no re-entry.
// Optional related projects (≤10, owned) and retrospective (≤4000) are supported since 2026-10-08 (CAPABILITIES).
import { addDays, isIsoDate, startOfWeek } from "./calendar.mjs";
import { NotionApiError } from "./notion-settings.mjs";

export const CAPABILITIES = Object.freeze({ projects: true, retrospective: true });

/**
 * WeeklyView source over the contract. `probe()` resolves false when the route is not in this build.
 * @param {{ fetchImpl?: typeof fetch }} [options]
 */
export function createWeeklyHttpSource({ fetchImpl = globalThis.fetch } = {}) {
  const call = async (method, path, body) => {
    const response = await fetchImpl(path, { method, cache: "no-store", credentials: "same-origin", headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok || payload?.ok !== true) throw new NotionApiError(payload?.code ?? (response.status === 404 ? "route_missing" : "request_failed"), response.status);
    return payload;
  };
  const shape = item => item ? { weekStart: item.weekStart, title: item.title, body: item.body, projectIds: item.projectIds ?? [], retrospective: item.retrospective ?? "", version: item.version, updatedAt: item.updatedAt } : null;
  return {
    capabilities: CAPABILITIES,
    async load(weekStart) { return shape((await call("GET", `/api/weekly-concepts?weekStart=${encodeURIComponent(weekStart)}`)).item); },
    async listBefore(weekStart) { return (await call("GET", "/api/weekly-concepts?history=1")).items.filter(item => item.weekStart < weekStart).map(shape); },
    async save({ weekStart, title, body, expectedVersion, projectIds = [], retrospective = "" }) { return shape((await call("PUT", "/api/weekly-concepts", { weekStart, title, body, expectedVersion, projectIds, retrospective })).item); },
  };
}

export const WEEKLY_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "저장 연동 준비 중",
  reason: "주간 컨셉 저장 API가 이 앱 버전에 아직 없습니다. 이 화면은 검토용이며 입력 내용은 저장되지 않습니다.",
});


export const LIMITS = Object.freeze({ title: 200, body: 10000, retrospective: 4000, projects: 10 });

export function weekStartOf(iso) {
  return startOfWeek(iso);
}

export function resolveWeek(param, todayIso) {
  return weekStartOf(isIsoDate(param) ? param : todayIso);
}

export function weekRangeLabel(weekStart) {
  const end = addDays(weekStart, 6);
  const fmt = iso => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric" }).format(new Date(`${iso}T00:00:00Z`));
  return `${fmt(weekStart)} – ${fmt(end)}`;
}

/**
 * Client-side checks before a save is attempted (server remains the authority).
 * @param {{ title: string, body: string, projectIds?: string[], retrospective?: string }} input
 * @returns {Record<string, string>}
 */
export function validateConcept({ title, body, projectIds = [], retrospective = "" }) {
  /** @type {Record<string, string>} */
  const errors = {};
  if (!title.trim()) errors.title = "제목을 입력해 주세요.";
  else if (title.length > LIMITS.title) errors.title = `제목은 ${LIMITS.title}자 이내로 적어 주세요.`;
  if (body.length > LIMITS.body) errors.body = `내용은 ${LIMITS.body}자 이내로 적어 주세요.`;
  if (retrospective.length > LIMITS.retrospective) errors.retrospective = `회고는 ${LIMITS.retrospective}자 이내로 적어 주세요.`;
  if (projectIds.length > LIMITS.projects) errors.projectIds = `관련 프로젝트는 ${LIMITS.projects}개까지 고를 수 있습니다.`;
  return errors;
}
