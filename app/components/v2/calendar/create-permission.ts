/**
 * Whether "일정 추가" may save to Google Calendar, read only from GET /api/calendar/status (UX-08).
 * The UX-08 backend adds `canCreate` (manual creation by the signed-in owner) and `needsReauthorization`; until that is
 * deployed, `canWrite` is the only signal. When saving isn't possible the reason is shown so the user can act on it;
 * the form is never presented as if it saved.
 */
export type CalendarStatus = {
  state: string; configured?: boolean; canWrite?: boolean; canCreate?: boolean;
  manualCreateEnabled?: boolean; needsReauthorization?: boolean; lastSuccessAt?: string | null;
};

export function createPermission(status: CalendarStatus | null): { canCreate: boolean; canEdit: boolean; reason: string | null } {
  if (!status) return { canCreate: false, canEdit: false, reason: "Checking Google Calendar…" };
  const linked = ["connected", "cached", "configured"].includes(status.state);
  const canEdit = linked && Boolean(status.canWrite);
  const canCreate = linked && (typeof status.canCreate === "boolean" ? status.canCreate : Boolean(status.canWrite));
  if (canCreate) return { canCreate, canEdit, reason: null };
  const reason = status.configured === false ? "Google Calendar isn’t set up on the server, so events can’t be added."
    : !linked ? (status.state === "error" ? "Check the Google Calendar connection to add events." : "Connect Google Calendar to add events.")
    : status.needsReauthorization ? "No permission to add events. Reconnect Google Calendar in Settings."
    : status.manualCreateEnabled === false ? "Adding events isn’t switched on yet."
    : "Events can’t be added with the current connection.";
  return { canCreate, canEdit, reason };
}
