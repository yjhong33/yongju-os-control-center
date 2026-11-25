/**
 * Whether "일정 추가" may save to Google Calendar, read only from GET /api/calendar/status (UX-08).
 * The UX-08 backend adds `canCreate` (manual creation by the signed-in owner) and `needsReauthorization`; until that is
 * deployed, `canWrite` is the only signal. When saving isn't possible the reason is shown so the user can act on it;
 * the form is never presented as if it saved.
 */
export type CalendarStatus = {
  state: string; configured?: boolean; canWrite?: boolean; canCreate?: boolean; canEdit?:boolean; canDelete?:boolean; manualEditEnabled?:boolean;
  canSelectCalendar?: boolean; needsCalendarSelectionAuthorization?: boolean; manualCreateEnabled?: boolean; needsReauthorization?: boolean; lastSuccessAt?: string | null;
};

/** The one thing the user can do about a missing permission (UX-11): connect, or grant write access (Google consent). */
export type PermissionAction = { href: string; label: string };
const CONNECT = "/api/calendar/connect";

/** `t` picks the app language (useT); without it the words stay English (tests, other callers). */
export function createPermission(status: CalendarStatus | null, t: (en: string, ko: string) => string = en => en): { canCreate: boolean; canEdit: boolean; reason: string | null; action: PermissionAction | null; access: "unknown" | "off" | "read" | "write" } {
  if (!status) return { canCreate: false, canEdit: false, reason: t("Checking Google Calendar…", "Google 캘린더를 확인하는 중…"), action: null, access: "unknown" };
  const linked = ["connected", "cached", "configured"].includes(status.state);
  const canEdit = linked && (typeof status.canEdit==="boolean"?status.canEdit:Boolean(status.canWrite));
  const canCreate = linked && (typeof status.canCreate === "boolean" ? status.canCreate : Boolean(status.canWrite));
  if (canCreate) return { canCreate, canEdit, reason: null, action: null, access: "write" };
  const reason = status.configured === false ? t("Google Calendar isn’t set up on the server, so events can’t be added.", "Google 캘린더를 아직 쓸 수 없어 일정을 추가할 수 없어요.")
    : !linked ? (status.state === "error" ? t("Check the Google Calendar connection to add events.", "일정을 추가하려면 Google 캘린더 연결을 확인해 주세요.") : t("Connect Google Calendar to add events.", "일정을 추가하려면 Google 캘린더를 연결해 주세요."))
    : status.needsReauthorization ? t("Connected, but without permission to add events. Grant calendar access to add them.", "연결은 됐지만 일정 추가 권한이 없어요. 캘린더 접근을 허용해 주세요.")
    : status.manualCreateEnabled === false ? t("Adding events isn’t switched on yet.", "일정 추가가 아직 꺼져 있어요.")
    : t("Events can’t be added with the current connection.", "지금 연결로는 일정을 추가할 수 없어요.");
  // Server not set up, or the feature switched off: nothing the user can do here. Otherwise connecting (or Google's consent
  // screen for write access) is the fix. Cancelling consent leaves the connection as it was.
  const action = status.configured === false || status.manualCreateEnabled === false ? null
    : !linked ? { href: CONNECT, label: status.state === "error" ? t("Reconnect Google Calendar", "Google 캘린더 다시 연결") : t("Connect Google Calendar", "Google 캘린더 연결") }
    : { href: CONNECT, label: t("Grant calendar access", "캘린더 접근 허용") };
  return { canCreate, canEdit, reason, action, access: linked ? "read" : "off" };
}
