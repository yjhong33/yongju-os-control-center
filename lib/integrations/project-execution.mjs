// Project execution integration point (프로젝트 상태·다음 행동·실행 예정일).
// Contract: docs/contracts/project-execution-weekly.md (Codex 2026-10-08). The site project row is the ledger;
// the Notion outbox is only the sending intent and is never read as the project's own value.
// A missing route (404 on GET /api/projects) keeps the panel read-only with PROJECT_EXECUTION_BACKEND.reason.
import { NotionApiError, OUTBOX_STATE } from "./notion-settings.mjs";

export const PROJECT_EXECUTION_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "연동 준비 중",
  reason: "프로젝트 실행 저장 API가 이 앱 버전에 아직 없습니다.",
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
  version_conflict: "다른 곳에서 먼저 바뀌었습니다. 최신 값을 다시 불러왔습니다. 입력은 그대로 두었으니 확인 후 다시 저장하세요.",
  invalid_contract: "입력 형식을 확인해 주세요(다음 행동 2000자 이내, 날짜 YYYY-MM-DD).",
  not_found: "프로젝트를 찾을 수 없습니다. 목록을 새로고침해 주세요.",
  storage_unavailable: "사이트에 저장하지 못했습니다. 입력은 그대로 두었습니다.",
  route_missing: "프로젝트 실행 저장 API가 이 앱 버전에 아직 없습니다.",
  unauthenticated: "로그인이 끝났습니다. 입력은 그대로 두었습니다. 새 탭에서 다시 로그인한 뒤 이 화면에서 다시 저장하세요.",
});

export const PROJECT_STATUS = Object.freeze({ active: "진행 중", paused: "일시 중지", completed: "완료" });

/** Site save state — the project ledger. */
export const SITE_SAVE = Object.freeze({
  unavailable: { label: "사이트 저장 · 연동 준비 중", tone: "unverified" },
  idle: { label: "사이트 저장값", tone: "neutral" },
  saving: { label: "사이트에 저장 중…", tone: "learn" },
  saved: { label: "사이트에 저장됨", tone: "done" },
  failed: { label: "사이트 저장 실패 · 입력 보존", tone: "danger" },
  conflict: { label: "다른 곳에서 먼저 바뀜 · 다시 확인", tone: "deadline" },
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
  if (link === undefined) return { label: "Notion 연결 확인 불가", tone: "neutral", detail: "연결 정보를 불러오지 못했습니다. 사이트 저장에는 영향이 없습니다." };
  if (link === null) return { label: "Notion 미연결 · 사이트에만 저장", tone: "neutral", detail: "연결하지 않은 프로젝트는 전송 대상이 아닙니다." };
  if (outbox) {
    if (outbox.state === "applied") {
      return outbox.verificationBasis === "notion_requery"
        ? { label: "Notion 반영 확인", tone: "done", detail: "보낸 뒤 Notion을 다시 읽어 같은 값을 확인했습니다." }
        : { label: "모의 반영 · 실제 아님", tone: "unverified", detail: "로컬 모의 검증 결과입니다. 실제 Notion에는 반영되지 않았습니다." };
    }
    const state = OUTBOX_STATE[outbox.state] ?? OUTBOX_STATE.held;
    return { label: outbox.state === "pending" ? "Notion 전송 대기 · 미리보기 필요" : `Notion ${state.label}`, tone: state.tone, detail: state.detail };
  }
  if (link.readState === "unverified") return { label: "Notion 연결됨 · 읽기 확인 전", tone: "neutral", detail: "전송 전 대상 읽기 확인이 필요합니다." };
  if (!approval?.liveApproved) return { label: "Notion 연결됨 · 실제 전송 승인 전", tone: "neutral", detail: "사이트에 저장해도 Notion으로 보내지 않습니다." };
  if (!outboxRead) return { label: "Notion 전송 상태 확인 불가", tone: "neutral", detail: "전송 대기 목록을 불러오지 못했습니다. 사이트 저장에는 영향이 없습니다." };
  // No open row. Past applies are history: nothing ties them to the current site values, so this never says "현재 변경 반영".
  if (history > 0) return { label: "Notion 전송 대기 없음 · 과거 적용 이력 있음", tone: "neutral", detail: `재조회로 확인한 과거 적용 ${history}건이 있습니다. 그 기록이 지금 사이트 값과 같은 변경인지는 알 수 없어 현재 값의 반영 완료로 표시하지 않습니다.` };
  return { label: "Notion 전송 대기 없음", tone: "neutral", detail: "대기·확인 중인 변경이 없습니다." };
}
