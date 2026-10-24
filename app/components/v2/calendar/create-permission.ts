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

export function createPermission(status: CalendarStatus | null): { canCreate: boolean; canEdit: boolean; reason: string | null; action: PermissionAction | null; access: "unknown" | "off" | "read" | "write" } {
  if (!status) return { canCreate: false, canEdit: false, reason: "Checking Google Calendar…", action: null, access: "unknown" };
  const linked = ["connected", "cached", "configured"].includes(status.state);
  const canEdit = linked && (typeof status.canEdit==="boolean"?status.canEdit:Boolean(status.canWrite));
  const canCreate = linked && (typeof status.canCreate === "boolean" ? status.canCreate : Boolean(status.canWrite));
  if (canCreate) return { canCreate, canEdit, reason: null, action: null, access: "write" };
  const reason = status.configured === false ? "Google Calendar isn’t set up on the server, so events can’t be added."
    : !linked ? (status.state === "error" ? "Check the Google Calendar connection to add events." : "Connect Google Calendar to add events.")
    : status.needsReauthorization ? "Connected, but without permission to add events. Grant calendar access to add them."
    : status.manualCreateEnabled === false ? "Adding events isn’t switched on yet."
    : "Events can’t be added with the current connection.";
  // Server not set up, or the feature switched off: nothing the user can do here. Otherwise connecting (or Google's consent
  // screen for write access) is the fix. Cancelling consent leaves the connection as it was.
  const action = status.configured === false || status.manualCreateEnabled === false ? null
    : !linked ? { href: CONNECT, label: status.state === "error" ? "Reconnect Google Calendar" : "Connect Google Calendar" }
    : { href: CONNECT, label: "Grant calendar access" };
  return { canCreate, canEdit, reason, action, access: linked ? "read" : "off" };
}
