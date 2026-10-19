// Display-only state for past AI requests (IMPL-04). Records are frozen; nothing here writes data.
// running / review_required / waiting_for_runtime can no longer progress because the site no longer runs AI.

const STATES = {
  completed: { label: "검토 완료", tone: "done" },
  failed: { label: "실행 실패", tone: "danger" },
  revision_requested: { label: "수정 요청됨", tone: "deadline" },
  running: { label: "사이트 AI 실행 종료", tone: "neutral", frozen: true },
  review_required: { label: "사이트 AI 실행 종료", tone: "neutral", frozen: true },
  waiting_for_runtime: { label: "실행되지 않음", tone: "neutral", frozen: true },
};

/** @param {string} status */
export function aiRecordState(status) {
  return STATES[status] ?? { label: "상태 확인 필요", tone: "neutral", frozen: true };
}

/** @param {string | null} mode */
export function executionModeLabel(mode) {
  if (!mode) return null;
  if (mode.startsWith("gemini:")) return `Gemini (${mode.slice(7)})`;
  if (mode === "internal_plan") return "내부 계획 초안";
  return mode;
}
