// Project execution integration point (프로젝트 상태·다음 행동·실행 예정일).
// Contract: docs/contracts/project-execution-weekly.md (Codex 2026-10-08). The site project row is the ledger;
// the Notion outbox is only the sending intent and is never read as the project's own value.
// A missing route (404 on GET /api/projects) keeps the panel read-only with PROJECT_EXECUTION_BACKEND.reason.
import { NotionApiError, OUTBOX_STATE } from "./notion-settings.mjs";

export const PROJECT_EXECUTION_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "not available yet",
  reason: "This app version has no project status save API yet.",
});

/**
 * HTTP source for GET/PATCH /api/projects and POST /api/projects/:id/notion-pending.
 * @param {{ fetchImpl?: typeof fetch }} [options]
 */
export function createProjectExecutionSource({ fetchImpl = globalThis.fetch } = {}) {
  const call = async (method, path, body) => {
    const response = await fetchImpl(path, { method, cache: "no-store", credentials: "same-origin", headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    let payload = null;
    try { payload = await response.json(); } catch { payload = null; }
    if (!response.ok || payload?.ok !== true) throw new NotionApiError(payload?.code ?? (response.status === 404 ? "route_missing" : "request_failed"), response.status);
    return payload;
  };
  return {
    /** null when the route is not in this build. */
    async list() {
      try { return (await call("GET", "/api/projects")).items; } catch (error) {
        if (error instanceof NotionApiError && error.status === 404 && error.code === "route_missing") return null;
        throw error;
      }
    },
    get: id => call("GET", `/api/projects/${encodeURIComponent(id)}`),
    update: (id, { expectedVersion, ...changes }) => call("PATCH", `/api/projects/${encodeURIComponent(id)}`, { expectedVersion, ...changes }),
    /** Home actions: complete = whole project status, tomorrow = plannedOn KST+1, pin = pinned. Nothing external. */
    action: (id, { expectedVersion, action, pinned }) => call("POST", `/api/projects/${encodeURIComponent(id)}/actions`, { expectedVersion, action, ...(action === "pin" ? { pinned } : {}) }),
    /** Queue the saved project values for Notion (server derives the values; nothing is sent to Notion here). */
    async enqueueNotion(id, { expectedVersion, fields }) {
      const outbox = await call("GET", "/api/notion/outbox");
      return call("POST", `/api/projects/${encodeURIComponent(id)}/notion-pending`, { expectedVersion, expectedRevision: outbox.repositoryVersion ?? 0, fields, confirmed: true });
    },
  };
}

export const FIELD_KEYS = Object.freeze({ status: "status", nextAction: "next_action", plannedOn: "planned_on" });

/** Fields that differ between two saved items, as Notion field names. */
export function changedFields(before, after) {
  return Object.entries(FIELD_KEYS).filter(([key]) => (before?.[key] ?? null) !== (after?.[key] ?? null)).map(([, field]) => field);
}

export const PROJECT_ERRORS = Object.freeze({
  version_conflict: "It changed elsewhere first. The latest values were reloaded; what you typed is kept — check it and save again.",
  invalid_contract: "Check the format (next action up to 2000 characters, dates as YYYY-MM-DD).",
  not_found: "Project not found. Refresh the list.",
  storage_unavailable: "Couldn’t save. What you typed is kept.",
  route_missing: "This app version has no project status save API yet.",
  unauthenticated: "Your sign-in expired. Use “Sign in again” at the top; this screen comes back and you can save again.",
});

export const PROJECT_STATUS = Object.freeze({ active: "Active", paused: "Paused", completed: "Completed" });

/** Site save state — the project ledger. */
export const SITE_SAVE = Object.freeze({
  unavailable: { label: "Site save · not available yet", tone: "unverified" },
  idle: { label: "Saved on site", tone: "neutral" },
  saving: { label: "Saving…", tone: "learn" },
  saved: { label: "Saved", tone: "done" },
  failed: { label: "Save failed · input kept", tone: "danger" },
  conflict: { label: "Changed elsewhere · check again", tone: "deadline" },
});

// Outbox rows carry no time or project version (notion-app-api.md GET /outbox), and `version` is a per-row revision,
// so rows cannot be ordered. Open rows describe the change still in flight; applied rows are history only.
const OPEN_ORDER = ["conflict", "unknown", "applying", "verifying", "retry_wait", "held", "previewed", "pending"];

/** For one project link: the open row to show (most severe, not "latest") and the count of re-read-confirmed past applies. */
export function outboxForLink(items, linkId) {
  const mine = (items ?? []).filter(item => item.itemId === linkId);
  const open = OPEN_ORDER.map(state => mine.find(item => item.state === state)).find(Boolean);
  return {
    active: open ? { state: open.state, verificationBasis: open.verificationBasis ?? null } : null,
    applied: mine.filter(item => item.state === "applied" && item.verificationBasis === "notion_requery" && item.source === "notion_remote").length,
  };
}

/** Read-only: live approval + latest outbox entry for a link (GET /api/notion/connection, /outbox). A failed read gives null parts. */
export async function readNotionSync(linkId, fetchImpl = globalThis.fetch) {
  const get = async path => {
    try { const response = await fetchImpl(`/api/notion${path}`, { cache: "no-store", credentials: "same-origin", headers: { accept: "application/json" } }); const payload = await response.json(); return response.ok && payload?.ok === true ? payload : null; } catch { return null; }
  };
  const [connection, outbox] = await Promise.all([get("/connection"), get("/outbox")]);
  const rows = outbox ? outboxForLink(outbox.items, linkId) : null;
  return { approval: connection ? { liveApproved: connection.liveApproved === true } : null, outbox: rows?.active ?? null, history: rows?.applied ?? 0, outboxRead: Boolean(outbox) };
}

/**
 * Notion sync state, kept separate from the site save. A site save is never shown as a Notion success.
 * @param {{ link: undefined | null | { pageId: string, readState: string, evidence: string }, approval?: { liveApproved: boolean } | null, outbox?: { state: string, verificationBasis?: string | null } | null, history?: number, outboxRead?: boolean }} input
 * `outbox` is an open row for the current change; `history` counts past re-read-confirmed applies (never shown as current).
 * `link === undefined` → links could not be loaded; `null` → project not linked.
 */
export function describeNotionSync({ link, approval = null, outbox = null, history = 0, outboxRead = true }) {
  if (link === undefined) return { label: "Notion link unknown", tone: "neutral", detail: "Couldn’t load link info. Saving on the site isn’t affected." };
  if (link === null) return { label: "No Notion link · saved on site only", tone: "neutral", detail: "Unlinked projects aren’t sent." };
  if (outbox) {
    if (outbox.state === "applied") {
      return outbox.verificationBasis === "notion_requery"
        ? { label: "Confirmed in Notion", tone: "done", detail: "Re-read Notion after sending and confirmed the same value." }
        : { label: "Mock sync · not real", tone: "unverified", detail: "A local mock check. Nothing reached real Notion." };
    }
    const state = OUTBOX_STATE[outbox.state] ?? OUTBOX_STATE.held;
    return { label: outbox.state === "pending" ? "Queued for Notion · preview needed" : `Notion: ${state.label.charAt(0).toLowerCase()}${state.label.slice(1)}`, tone: state.tone, detail: state.detail };
  }
  if (link.readState === "unverified") return { label: "Linked to Notion · read check pending", tone: "neutral", detail: "The target needs a read check before sending." };
  if (!approval?.liveApproved) return { label: "Linked to Notion · sending not approved", tone: "neutral", detail: "Saving on the site doesn’t send to Notion." };
  if (!outboxRead) return { label: "Notion queue unknown", tone: "neutral", detail: "Couldn’t load the queue. Saving on the site isn’t affected." };
  // No open row. Past applies are history: nothing ties them to the current site values, so this never says "synced".
  if (history > 0) return { label: "Nothing queued · earlier applies exist", tone: "neutral", detail: `${history === 1 ? "One earlier apply was" : `${history} earlier applies were`} confirmed by re-read. Whether ${history === 1 ? "it matches" : "they match"} the current site value is unknown, so it isn’t shown as synced.` };
  return { label: "Nothing queued for Notion", tone: "neutral", detail: "No changes waiting or being checked." };
}
