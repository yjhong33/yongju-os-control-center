// Calendar integration point (캘린더, REDESIGN-002 D2·M2). HTTP source at the bottom follows the 2026-10-08 backend.
// Google Calendar follows docs/contracts/calendar.md and TASKS/2026-10-05-impl-05 (API proposed, not implemented).
// Nothing here calls those endpoints. Until a source exists the page shows "Calendar 연결 전" with only app dates,
// and the create/edit/delete controls stay disabled. Adding the source later must not require new screens.

export const CALENDAR_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "연동 준비 중",
  reason: "Google Calendar 연결(IMPL-05)이 아직 구현되지 않았습니다. 일정 조회·생성·수정·삭제를 호출하지 않습니다.",
});

/** Endpoints named by the IMPL-05 contract, for the future source only. Not called anywhere yet. */
export const CALENDAR_CONTRACT_ENDPOINTS = Object.freeze({
  status: "GET /api/calendar/status",
  events: "GET /api/calendar/events?from&to",
  impact: "GET /api/calendar/events/:id/impact?scope=",
  create: "POST /api/calendar/events",
  update: "PATCH /api/calendar/events/:id",
  remove: "DELETE /api/calendar/events/:id",
  sync: "POST /api/calendar/sync",
});

/** Connection states (calendar.md §3). `sample` is never produced by this app. */
export const CALENDAR_STATE = Object.freeze({
  not_connected: { label: "Calendar 연결 전", tone: "unverified" },
  configured: { label: "설정됨 · 동기화 대기", tone: "neutral" },
  connected: { label: "연결됨", tone: "done" },
  cached: { label: "오래된 기준", tone: "unverified" },
  error: { label: "연결 확인 필요", tone: "danger" },
});

/** The only connection value the app can report today. */
export const NOT_CONNECTED = Object.freeze({ state: "not_connected", canWrite: false, lastSuccessAt: null, events: Object.freeze([]) });

export const CATEGORIES = Object.freeze({
  project: { label: "프로젝트" },
  learn: { label: "Lam Research 학습" },
  personal: { label: "Google 일정" },
});

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/**
 * App-owned dates only: goal target dates and Lam review dates already stored in D1.
 * @param {{ goals: Array<{id:string,title:string,targetDate:string|null,status:string}>, lamEntries: Array<{id:string,topic:string,reviewDate:string|null,studyDate?:string}> }} input
 */
export function buildAppDateItems({ goals, lamEntries }) {
  const items = [];
  for (const goal of goals) {
    if (!goal.targetDate || !ISO_DATE.test(goal.targetDate)) continue;
    items.push({ id: `goal-${goal.id}`, date: goal.targetDate, title: goal.title, kind: "goal", category: "project", label: "목표 날짜", source: "목표 · 나의 삶", href: "/life#goals", done: goal.status === "completed", deadline: goal.status === "active" });
  }
  for (const entry of lamEntries) {
    if (!entry.reviewDate || !ISO_DATE.test(entry.reviewDate)) continue;
    items.push({ id: `lam-${entry.id}`, date: entry.reviewDate, title: entry.topic, kind: "lam_review", category: "learn", label: "복습", source: "Lam 학습일지", href: "/lam-journal", done: false, deadline: false });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "ko"));
}

/** Gmail class dates are lesson dates, never receive dates or personal study dates. */
export function buildLamLessonDateItems(lessons) {
  return (Array.isArray(lessons) ? lessons : []).filter(item => item && ISO_DATE.test(item.lessonDate ?? "") && typeof item.libraryId === "string" && item.libraryId.length > 0)
    .map(item => ({ id: `lesson-${item.messageId}`, date: item.lessonDate, title: `${item.dayNumber ? `Day ${item.dayNumber} · ` : ""}${item.topic || item.title || "Lam 수업"}`, kind: "lesson", category: "learn", label: "Lam Research 학습", source: "Gmail 수업 날짜", href: item.projectId ? `/projects?id=${encodeURIComponent(item.projectId)}&pt=learning&lesson=${encodeURIComponent(item.libraryId)}` : `/library/${encodeURIComponent(item.libraryId)}`, done: false, deadline: false }));
}

export function addDays(iso, days) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Monday-first weekday index (월=0 … 일=6). */
export function weekdayIndex(iso) {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function startOfWeek(iso) {
  return addDays(iso, -weekdayIndex(iso));
}

export function weekDates(iso) {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** Month grid as full Monday-first weeks covering the month of `iso`. */
export function monthGrid(iso) {
  const first = `${iso.slice(0, 7)}-01`;
  const start = startOfWeek(first);
  const nextMonth = shiftMonth(first, 1);
  const weeks = [];
  for (let cursor = start; cursor < nextMonth || weeks.length === 0; cursor = addDays(cursor, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(cursor, index)));
  }
  return weeks;
}

/** Same day in another month, clamped to the month's last day. */
export function shiftMonth(iso, delta) {
  const [year, month, day] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + delta, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString().slice(0, 10);
}

/** Move by one unit of the current view. */
export function stepDate(iso, view, direction) {
  if (view === "month") return shiftMonth(iso, direction);
  return addDays(iso, view === "week" ? 7 * direction : direction);
}

export function isIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

// ---------------------------------------------------------------------------------------------
// HTTP source for the confirmed Calendar backend (docs/contracts/calendar.md "2026-10-08 확정 backend 구현").
// Only owned primary calendar; no delete/attendees/notifications/recurrence edits. sendUpdates is always "none".

export const CALENDAR_ERRORS = Object.freeze({
  calendar_identity_unavailable: "Google 계정을 확인하지 못해 저장하지 않았습니다. 잠시 후 다시 시도해 주세요.",
  calendar_account_mismatch: "사이트에 로그인한 Google 계정으로 Calendar를 다시 연결해 주세요.",
  calendar_manual_disabled: "수동 일정 생성이 활성화되지 않았습니다.",
  calendar_not_configured: "서버에 Google Calendar 설정이 없습니다. 연결할 수 없습니다.",
  calendar_not_connected: "Google Calendar가 연결되지 않았습니다.",
  calendar_auth_expired: "Google 연결이 만료되었습니다. 다시 연결한 뒤 저장해 주세요. 입력은 그대로 두었습니다.",
  scope_insufficient: "Google에서 일정 권한이 부족합니다. 다시 연결해 권한을 확인해 주세요.",
  calendar_permission_error: "이 일정을 바꿀 권한이 없습니다.",
  not_organizer: "주최자가 아닌 일정은 이 사이트에서 바꾸지 않습니다. Google Calendar에서 열어 주세요.",
  event_conflict: "다른 곳에서 이 일정이 바뀌었습니다. 현재 값을 다시 불러왔습니다. 입력은 그대로 두었습니다.",
  calendar_unknown: "저장 결과를 확인하지 못했습니다. 다시 저장하지 말고 '결과 확인'을 눌러 주세요.",
  idempotency_conflict: "같은 요청 번호로 다른 내용이 들어왔습니다. 저장하지 않았습니다.",
  rate_limited: "Google 요청 한도에 걸렸습니다. 잠시 후 다시 시도해 주세요. 입력은 그대로 두었습니다.",
  storage_unavailable: "저장소를 사용할 수 없습니다. 입력은 그대로 두었습니다.",
  calendar_attendees_unsupported: "참석자가 있는 일정은 이 사이트에서 바꾸지 않습니다. Google Calendar에서 편집해 주세요.",
  calendar_recurring_unsupported: "반복 일정은 이 사이트에서 바꾸지 않습니다. Google Calendar에서 편집해 주세요.",
  calendar_unsupported: "이 변경은 지원하지 않습니다.",
});
export function describeCalendarError(code) {
  return CALENDAR_ERRORS[code] ?? "요청을 처리하지 못했습니다. 입력은 그대로 두었습니다.";
}

/** Google event ids: base32hex lowercase (a–v, 0–9), 5–1024 chars. Generated once per draft and kept across retries. */
export function newEventId(random = () => crypto.getRandomValues(new Uint8Array(20))) {
  const alphabet = "0123456789abcdefghijklmnopqrstuv";
  return Array.from(random(), b => alphabet[b % 32]).join("");
}

/**
 * Build allDay/start/end/timeZone for the contract (all-day end is exclusive; timed values carry the KST offset).
 * @param {{ date: string, allDay: boolean, startTime?: string, endTime?: string, endDate?: string }} input
 */
export function eventTimes({ date, allDay, startTime, endTime, endDate }) {
  if (allDay) return { allDay: true, start: date, end: addDays(endDate && endDate >= date ? endDate : date, 1), timeZone: "Asia/Seoul" };
  return { allDay: false, start: `${date}T${startTime}:00+09:00`, end: `${date}T${endTime}:00+09:00`, timeZone: "Asia/Seoul" };
}

/** Keep blank optional text fields absent so narrow synthetic-write policies can reject fields, not empty form defaults. */
export function calendarCreatePayload(input) {
  const { description, location, ...required } = input;
  return {
    ...required,
    ...(typeof description === "string" && description.trim() ? { description } : {}),
    ...(typeof location === "string" && location.trim() ? { location } : {}),
  };
}

export class CalendarApiError extends Error {
  constructor(code, status, body) { super(code); this.code = code; this.status = status; this.body = body; }
}

/** @param {{ fetchImpl?: typeof fetch }} [options] */
export function createCalendarHttpSource({ fetchImpl = globalThis.fetch } = {}) {
  const call = async (method, path, body) => {
    const response = await fetchImpl(path, { method, cache: "no-store", credentials: "same-origin", headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok || payload?.ok !== true) throw new CalendarApiError(payload?.code ?? (response.status === 404 ? "route_missing" : "request_failed"), response.status, payload);
    return payload;
  };
  return {
    connectUrl: "/api/calendar/connect",
    status: () => call("GET", "/api/calendar/status"),
    events: (from, to) => call("GET", `/api/calendar/events?from=${from}&to=${to}`),
    sync: (from, to) => call("POST", "/api/calendar/sync", { from, to }),
    disconnect: () => call("POST", "/api/calendar/disconnect", { confirm: true }),
    create: input => call("POST", "/api/calendar/events", { ...input, intent: "manual_create", timeZone: "Asia/Seoul", sendUpdates: "none" }),
    update: (eventId, { opId, etag, changes }) => call("PATCH", `/api/calendar/events/${encodeURIComponent(eventId)}`, { opId, etag, changes, scope: "single", sendUpdates: "none" }),
    operation: opId => call("GET", `/api/calendar/operations/${encodeURIComponent(opId)}`),
    verify: opId => call("POST", `/api/calendar/operations/${encodeURIComponent(opId)}/verify`, {}),
  };
}
