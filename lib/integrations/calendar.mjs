// Calendar integration point (캘린더, REDESIGN-002 D2·M2). HTTP source at the bottom follows the 2026-10-08 backend.
// Google Calendar follows docs/contracts/calendar.md and TASKS/2026-10-05-impl-05 (API proposed, not implemented).
// Nothing here calls those endpoints. Until a source exists the page shows "Calendar 연결 전" with only app dates,
// and the create/edit/delete controls stay disabled. Adding the source later must not require new screens.

export const CALENDAR_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "Coming soon",
  reason: "Google Calendar (IMPL-05) isn’t implemented yet. No events are read, created, edited or deleted.",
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
  not_connected: { label: "Not connected", tone: "unverified" },
  configured: { label: "Set up · waiting to sync", tone: "neutral" },
  connected: { label: "Connected", tone: "done" },
  cached: { label: "Out of date", tone: "unverified" },
  error: { label: "Check connection", tone: "danger" },
});

/** The only connection value the app can report today. */
export const NOT_CONNECTED = Object.freeze({ state: "not_connected", canWrite: false, lastSuccessAt: null, events: Object.freeze([]) });

export const CATEGORIES = Object.freeze({
  project: { label: "Projects" },
  learn: { label: "LAM Research" },
  personal: { label: "Google Calendar" },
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
    items.push({ id: `goal-${goal.id}`, date: goal.targetDate, title: goal.title, kind: "goal", category: "project", label: "Goal date", source: "Goals", href: "/life#goals", done: goal.status === "completed", deadline: goal.status === "active" });
  }
  for (const entry of lamEntries) {
    if (!entry.reviewDate || !ISO_DATE.test(entry.reviewDate)) continue;
    items.push({ id: `lam-${entry.id}`, date: entry.reviewDate, title: entry.topic, kind: "lam_review", category: "learn", label: "Revisit", source: "Lam study log", href: "/lam-journal", done: false, deadline: false });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "ko"));
}

/** Gmail class dates are lesson dates, never receive dates or personal study dates. */
export function buildLamLessonDateItems(lessons) {
  return (Array.isArray(lessons) ? lessons : []).filter(item => item && ISO_DATE.test(item.lessonDate ?? "") && typeof item.libraryId === "string" && item.libraryId.length > 0)
    .map(item => ({ id: `lesson-${item.messageId}`, date: item.lessonDate, title: `${item.dayNumber ? `Day ${item.dayNumber} · ` : ""}${item.topic || item.title || "Lam lesson"}`, kind: "lesson", category: "learn", label: "LAM Research", source: "Lesson date (Gmail)", href: item.projectId ? `/projects?id=${encodeURIComponent(item.projectId)}&pt=learning&lesson=${encodeURIComponent(item.libraryId)}` : `/library/${encodeURIComponent(item.libraryId)}`, done: false, deadline: false }));
}

export function addDays(iso, days) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Weekday index from the week's first day: Monday-first by default (월=0 … 일=6); `sundayFirst` (2026-11-25, Settings ›
 *  Calendar › 주 시작) makes Sunday 0. */
export function weekdayIndex(iso, sundayFirst = false) {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return sundayFirst ? day : (day + 6) % 7;
}

export function startOfWeek(iso, sundayFirst = false) {
  return addDays(iso, -weekdayIndex(iso, sundayFirst));
}

export function weekDates(iso, sundayFirst = false) {
  const start = startOfWeek(iso, sundayFirst);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** Month grid as full weeks (Monday-first, or Sunday-first) covering the month of `iso`. */
export function monthGrid(iso, sundayFirst = false) {
  const first = `${iso.slice(0, 7)}-01`;
  const start = startOfWeek(first, sundayFirst);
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
  calendar_read_only: "This calendar is read-only. Choose a calendar you can edit.",
  oauth_denied: "Calendar permission was not granted. Your existing connection is unchanged.",
  calendar_identity_unavailable: "Couldn’t confirm the Google account, so nothing was saved. Try again shortly.",
  calendar_account_mismatch: "Reconnect Calendar with the Google account you signed in with.",
  calendar_manual_disabled: "Adding events isn’t switched on.",
  calendar_not_configured: "Google Calendar isn’t set up on the server, so it can’t connect.",
  calendar_not_connected: "Google Calendar isn’t connected.",
  calendar_auth_expired: "The Google connection expired. Reconnect, then save again. What you typed is kept.",
  scope_insufficient: "Google didn’t grant enough calendar permission. Reconnect and check the permission.",
  calendar_permission_error: "You don’t have permission to change this event.",
  not_organizer: "Events you don’t organize aren’t changed here. Open it in Google Calendar.",
  event_conflict: "This event changed elsewhere. The latest version was reloaded; what you typed is kept.",
  calendar_unknown: "The save result isn’t known. Don’t save again — press ‘Check result’.",
  idempotency_conflict: "A different change arrived with the same request ID. Nothing was saved.",
  rate_limited: "Google’s request limit was reached. Try again shortly; what you typed is kept.",
  storage_unavailable: "Storage is unavailable. What you typed is kept.",
  calendar_attendees_unsupported: "Events with guests aren’t changed here. Edit it in Google Calendar.",
  calendar_recurring_unsupported: "Recurring events aren’t changed here. Edit it in Google Calendar.",
  calendar_unsupported: "This change isn’t supported.",
  calendar_request_rejected: "Google Calendar didn’t accept this change. What you typed is kept.",
  event_gone: "This event no longer exists. Close this window and refresh.",
  event_limit: "You have reached the number of events this app can keep. Delete some old ones first.",
  calendar_sync_required: "Refresh the calendar, then save again. What you typed is kept.",
});
/** Korean copy for the same codes (UI default language is Korean; Settings › 언어 switches to English). */
export const CALENDAR_ERRORS_KO = Object.freeze({
  calendar_read_only: "읽기 전용 캘린더예요. 편집할 수 있는 캘린더를 골라 주세요.",
  oauth_denied: "캘린더 권한을 받지 못했어요. 기존 연결은 그대로예요.",
  calendar_identity_unavailable: "Google 계정을 확인하지 못해 저장하지 않았어요. 잠시 뒤 다시 시도해 주세요.",
  calendar_account_mismatch: "로그인한 Google 계정으로 캘린더를 다시 연결해 주세요.",
  calendar_manual_disabled: "일정 추가가 꺼져 있어요.",
  calendar_not_configured: "Google 캘린더 연결이 준비되지 않았어요.",
  calendar_not_connected: "Google 캘린더가 연결되어 있지 않아요.",
  calendar_auth_expired: "Google 연결이 만료됐어요. 다시 연결한 뒤 저장해 주세요. 입력한 내용은 그대로예요.",
  scope_insufficient: "캘린더 권한이 부족해요. 다시 연결해 권한을 확인해 주세요.",
  calendar_permission_error: "이 일정을 바꿀 권한이 없어요.",
  not_organizer: "내가 만들지 않은 일정은 여기서 바꿀 수 없어요. Google 캘린더에서 열어 주세요.",
  event_conflict: "다른 곳에서 일정이 바뀌어 최신 내용으로 다시 불러왔어요. 입력한 내용은 그대로예요.",
  calendar_unknown: "저장 결과를 아직 몰라요. 다시 저장하지 말고 ‘결과 확인’을 눌러 주세요.",
  idempotency_conflict: "같은 요청 번호로 다른 변경이 들어와 저장하지 않았어요.",
  rate_limited: "Google 요청 한도에 걸렸어요. 잠시 뒤 다시 시도해 주세요. 입력한 내용은 그대로예요.",
  storage_unavailable: "지금 저장할 수 없어요. 입력한 내용은 그대로예요.",
  calendar_attendees_unsupported: "참석자가 있는 일정은 Google 캘린더에서 바꿔 주세요.",
  calendar_recurring_unsupported: "반복 일정은 Google 캘린더에서 바꿔 주세요.",
  calendar_unsupported: "지원하지 않는 변경이에요.",
  calendar_request_rejected: "Google 캘린더가 이 변경을 받지 않았어요. 입력한 내용은 그대로예요.",
  event_gone: "이 일정은 더 이상 없어요. 창을 닫고 새로고침해 주세요.",
  event_limit: "이 앱에 저장할 수 있는 일정 수를 넘었어요. 지난 일정을 지운 뒤 다시 시도해 주세요.",
  calendar_sync_required: "캘린더를 새로고침한 뒤 다시 저장해 주세요. 입력한 내용은 그대로예요.",
});
/** @param {string} code @param {boolean} [english=true] */
export function describeCalendarError(code, english = true) {
  if (!english) return CALENDAR_ERRORS_KO[code] ?? "요청을 마치지 못했어요. 입력한 내용은 그대로예요.";
  return CALENDAR_ERRORS[code] ?? "Couldn’t complete the request. What you typed is kept.";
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
  return { allDay: false, start: `${date}T${startTime}:00+09:00`, end: `${endDate??date}T${endTime}:00+09:00`, timeZone: "Asia/Seoul" };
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
    selectionConnectUrl: "/api/calendar/connect?select=true",
    calendars: () => call("GET", "/api/calendar/calendars"),
    status: () => call("GET", "/api/calendar/status"),
    events: (from, to) => call("GET", `/api/calendar/events?from=${from}&to=${to}`),
    sync: (from, to, calendarId) => call("POST", "/api/calendar/sync", { from, to, ...(calendarId ? {calendarId} : {}) }),
    disconnect: () => call("POST", "/api/calendar/disconnect", { confirm: true }),
    create: input => call("POST", "/api/calendar/events", { ...input, intent: "manual_create", timeZone: "Asia/Seoul", sendUpdates: "none" }),
    update: (eventId, { opId, etag, changes, calendarId = "primary" }) => call("PATCH", `/api/calendar/events/${encodeURIComponent(eventId)}`, { intent:"manual_update",calendarId,opId, etag, changes, scope: "single", sendUpdates: "none" }),
    remove: (eventId, {opId, etag, calendarId = "primary"}) => call("DELETE", `/api/calendar/events/${encodeURIComponent(eventId)}`, {intent:"manual_delete",calendarId,opId,etag,confirm:"DELETE_EVENT",scope:"single",sendUpdates:"none"}),
    operation: opId => call("GET", `/api/calendar/operations/${encodeURIComponent(opId)}`),
    verify: opId => call("POST", `/api/calendar/operations/${encodeURIComponent(opId)}/verify`, {}),
  };
}

/**
 * Calendar without Google (2026-11-28, docs/contracts/calendar-local-events.md): the same methods as the Google source, on
 * events kept in this app (calendarId "local"). Its status grants create / edit / delete, so the existing editor, Home's
 * event menu and delete dialog work on it unchanged. Writes are confirmed by the server's response (no "unknown" phase).
 */
export const LOCAL_CALENDAR = "local";
export function createLocalCalendarSource({ fetchImpl = globalThis.fetch } = {}) {
  const call = async (method, path, body) => {
    const response = await fetchImpl(path, { method, cache: "no-store", credentials: "same-origin", headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok || payload?.ok !== true) throw new CalendarApiError(payload?.code ?? (response.status === 404 ? "route_missing" : "request_failed"), response.status, payload);
    return payload;
  };
  const base = "/api/calendar/local/events";
  return {
    local: true,
    connectUrl: "/api/calendar/connect",
    selectionConnectUrl: "/api/calendar/connect?select=true",
    sync: async () => ({ ok: true }),
    disconnect: async () => ({ ok: true }),
    status: async () => ({ state: "connected", configured: true, canWrite: true, canCreate: true, canEdit: true, canDelete: true, canSelectCalendar: false }),
    calendars: async () => ({ ok: true, items: [{ id: LOCAL_CALENDAR, title: "Calendar", canCreate: true }] }),
    events: (from, to) => call("GET", `${base}?from=${from}&to=${to}`),
    create: ({ opId, eventId, title, allDay, start, end }) => call("POST", base, { opId, eventId, title, allDay, start, end, timeZone: "Asia/Seoul" }),
    update: (eventId, { opId, etag, changes }) => {
      const { description, location, ...rest } = changes ?? {}; // not kept for app events (the editor no longer shows them)
      return call("PATCH", `${base}/${encodeURIComponent(eventId)}`, { opId, etag, changes: rest });
    },
    remove: (eventId, { opId, etag }) => call("DELETE", `${base}/${encodeURIComponent(eventId)}`, { opId, etag }),
    operation: async () => ({ ok: true, state: "succeeded" }),
    verify: async () => ({ ok: true, state: "succeeded" }),
  };
}

/** Full event data per occupied KST day, clipped to requested grid. Exclusive end applies to timed and all-day events. */
export function calendarDayItems(events, from, to) {
  if (!isIsoDate(from) || !isIsoDate(to) || to <= from || Date.parse(to)-Date.parse(from)>92*DAY_MS) throw new RangeError('invalid_calendar_range');
  const kst = value => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
  const items=[];
  for(const e of events??[]) {
    if(e.status==='cancelled')continue;
    const start=e.allDay?Date.parse(e.start+'T00:00:00+09:00'):Date.parse(e.start),end=e.allDay?Date.parse(e.end+'T00:00:00+09:00'):Date.parse(e.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
    const first=kst(start),last=kst(end-1),calendarId=e.calendarId??'primary';
    for(let date=first<from?from:first;date<=last&&date<to;date=addDays(date,1)) items.push({...e,id:`google-${encodeURIComponent(calendarId)}-${e.eventId??e.id}-${date}`,eventId:e.eventId??e.id,calendarId,date,kind:'google',category:'personal',continuesBefore:date>first,continuesAfter:date<last});
  }
  return items.sort((a,b)=>a.date.localeCompare(b.date)||Number(b.allDay)-Number(a.allDay)||Date.parse(a.start)-Date.parse(b.start)||a.id.localeCompare(b.id));
}

/** UI identity only; provider eventId and stored IDs stay unchanged. Old primary-calendar links keep g-<id>. */
export function googleEventKey(eventId,calendarId='primary'){return calendarId==='primary'?`g-${eventId}`:`g-${encodeURIComponent(calendarId)}-${eventId}`;}

/** One source, with deterministic compatibility for old multi-filter URLs. */
export function calendarSource(value){const choices=Array.isArray(value)?value:String(value??'').split(',');return choices.length===1&&['lam','learn'].includes(choices[0])?'lam':'google';}
