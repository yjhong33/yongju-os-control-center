// Display-only state for past AI requests (IMPL-04). Records are frozen; nothing here writes data.
// running / review_required / waiting_for_runtime can no longer progress because the site no longer runs AI.

const STATES = {
  completed: { label: "Reviewed", tone: "done" },
  failed: { label: "Failed", tone: "danger" },
  revision_requested: { label: "Changes requested", tone: "deadline" },
  running: { label: "Site AI retired", tone: "neutral", frozen: true },
  review_required: { label: "Site AI retired", tone: "neutral", frozen: true },
  waiting_for_runtime: { label: "Not run", tone: "neutral", frozen: true },
};

/** @param {string} status */
export function aiRecordState(status) {
  return STATES[status] ?? { label: "Status unknown", tone: "neutral", frozen: true };
}

/** @param {string | null} mode */
export function executionModeLabel(mode) {
  if (!mode) return null;
  if (mode.startsWith("gemini:")) return `Gemini (${mode.slice(7)})`;
  if (mode === "internal_plan") return "Internal plan draft";
  return mode;
}
