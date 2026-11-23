// Weekly concept integration point (주간 컨셉). Contract: docs/contracts/project-execution-weekly.md (Codex 2026-10-08):
// GET /api/weekly-concepts?weekStart=, GET ?history=1, PUT { weekStart, title, body, expectedVersion, projectIds?, retrospective? }.
// One site ledger per user and week (KST Monday start). Notion only links to it; no Notion ledger, no re-entry.
// Optional related projects (≤10, owned) and retrospective (≤4000) are supported since 2026-10-08 (CAPABILITIES).
import { addDays, isIsoDate, startOfWeek } from "./calendar.mjs";
import { NotionApiError } from "./notion-settings.mjs";
import { dateLocale } from '../ui-locale.mjs';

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
  pendingLabel: "not available yet",
  reason: "This app version has no weekly-theme save API yet. This screen is for review only; input isn’t saved.",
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
  const fmt = iso => new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", month: "long", day: "numeric" }).format(new Date(`${iso}T00:00:00Z`));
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
  if (!title.trim()) errors.title = "Enter a title.";
  else if (title.length > LIMITS.title) errors.title = `Keep the title within ${LIMITS.title} characters.`;
  if (body.length > LIMITS.body) errors.body = `Keep the text within ${LIMITS.body} characters.`;
  if (retrospective.length > LIMITS.retrospective) errors.retrospective = `Keep the reflection within ${LIMITS.retrospective} characters.`;
  if (projectIds.length > LIMITS.projects) errors.projectIds = `Choose up to ${LIMITS.projects} related projects.`;
  return errors;
}
