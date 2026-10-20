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
  if (!status) return { canCreate: false, canEdit: false, reason: "Google Calendar 상태를 확인하는 중입니다." };
  const linked = ["connected", "cached", "configured"].includes(status.state);
  const canEdit = linked && Boolean(status.canWrite);
  const canCreate = linked && (typeof status.canCreate === "boolean" ? status.canCreate : Boolean(status.canWrite));
  if (canCreate) return { canCreate, canEdit, reason: null };
  const reason = status.configured === false ? "서버에 Google Calendar 연결 설정이 없어 일정을 추가할 수 없습니다."
    : !linked ? (status.state === "error" ? "Google Calendar 연결을 확인해야 일정을 추가할 수 있습니다." : "Google Calendar를 연결하면 일정을 추가할 수 있습니다.")
    : status.needsReauthorization ? "일정 추가 권한이 없습니다. 설정에서 Google Calendar를 다시 연결해 주세요."
    : status.manualCreateEnabled === false ? "일정 추가가 아직 켜져 있지 않습니다."
    : "지금 연결 상태로는 일정을 추가할 수 없습니다.";
  return { canCreate, canEdit, reason };
}
