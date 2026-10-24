// Archive data sources for the v2 보관함 (FE-1).
// Contract: TASKS/2026-10-05-impl-01-memo-archive-restore.md §7 (IMPL-01). The backend is implemented
// by Codex on a separate branch; nothing here assumes the routes exist on this branch.
//   GET    /api/life/journal/archived?cursor=   -> { items: ArchivedNote[], nextCursor }
//   PATCH  /api/life/journal/:id {archived}      -> { item: { id, archivedAt } }
// Scope: list, restore and undo (re-archive) only. Permanent delete is intentionally not implemented here.
// The HTTP source is the real integration. The mock source is a contract-shaped stand-in for
// previews and tests only and is always labelled as a sample in the UI.

export const ARCHIVE_ROUTES = Object.freeze({
  list: "/api/life/journal/archived",
  item: id => `/api/life/journal/${encodeURIComponent(id)}`,
});

export class ArchiveError extends Error {
  constructor(code, status = 0) {
    super(code);
    this.name = "ArchiveError";
    this.code = code;
    this.status = status;
  }
}

const KNOWN_CODES = new Set(["STATE_CONFLICT"]);

async function toError(response) {
  let code = null;
  try {
    const body = await response.json();
    if (typeof body?.code === "string") code = body.code;
  } catch {
    // Never surface raw server bodies.
  }
  if (code && KNOWN_CODES.has(code)) return new ArchiveError(code, response.status);
  if (response.status === 401) return new ArchiveError("UNAUTHORIZED", 401);
  if (response.status === 404) return new ArchiveError("NOT_FOUND", 404);
  if (response.status === 409) return new ArchiveError("STATE_CONFLICT", 409);
  return new ArchiveError("UNAVAILABLE", response.status);
}

function isNote(value) {
  return value && typeof value.id === "string" && typeof value.title === "string"
    && typeof value.occurredAt === "string" && typeof value.archivedAt === "string";
}

/** Real integration against the IMPL-01 contract. `fetchImpl` is injectable for tests.
 * @param {{fetchImpl?: typeof fetch, origin?: string, projectId?: string | null}} [options]
 */
export function createArchiveHttpSource({ fetchImpl = (...args) => fetch(...args), origin = "", projectId = null } = {}) {
  async function call(path, init) {
    let response;
    try {
      response = await fetchImpl(`${origin}${path}`, { cache: "no-store", ...init });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new ArchiveError("NETWORK", 0);
    }
    if (!response.ok) throw await toError(response);
    try {
      return await response.json();
    } catch {
      throw new ArchiveError("SCHEMA", response.status);
    }
  }
  const json = body => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return Object.freeze({
    kind: "http",
    /** @param {string | null} [cursor] @param {AbortSignal} [signal] */
    async list(cursor = null, signal) {
      const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      const result = await call(`${ARCHIVE_ROUTES.list}${query}`, { method: "GET", signal });
      if (!Array.isArray(result?.items) || !result.items.every(isNote)) throw new ArchiveError("SCHEMA");
      return { items: result.items, nextCursor: typeof result.nextCursor === "string" ? result.nextCursor : null };
    },
    /** @param {string} id */
    async restore(id) {
      const result = await call(ARCHIVE_ROUTES.item(id), { method: "PATCH", ...json({ archived: false, ...(projectId ? { projectId } : {}) }) });
      return { id: result?.item?.id ?? id, archivedAt: result?.item?.archivedAt ?? null };
    },
    /** @param {string} id */
    async archive(id) {
      const result = await call(ARCHIVE_ROUTES.item(id), { method: "PATCH", ...json({ archived: true, ...(projectId ? { projectId } : {}) }) });
      if (typeof result?.item?.archivedAt !== "string") throw new ArchiveError("SCHEMA");
      return { id: result.item.id ?? id, archivedAt: result.item.archivedAt };
    },
  });
}

export const SAMPLE_ARCHIVED_NOTES = Object.freeze([
  { id: "sample-1", occurredAt: "2026-10-02", title: "제작기관 첫 연락 메모 (샘플)", snippet: "견적 요청 전에 확인할 항목 정리", projectId: null, archivedAt: "2026-10-04T12:10:00.000Z" },
  { id: "sample-2", occurredAt: "2026-09-30", title: "플라즈마 질문 메모 (샘플)", snippet: "RF 매칭과 반사파 관계 다시 보기", projectId: null, archivedAt: "2026-10-01T09:30:00.000Z" },
  { id: "sample-3", occurredAt: "2026-09-21", title: "영어 발표 연습 기록 (샘플)", snippet: "", projectId: null, archivedAt: "2026-09-22T11:00:00.000Z" },
]);

/**
 * Contract-shaped in-memory source for previews and tests. Never used for real data.
 * Only behaviour the IMPL-01 API supports: list (cursor), restore, re-archive.
 * scenario: "normal" | "empty" | "load-error" | "restore-error" | "restore-stale"
 * ("restore-stale" answers restore with the contract's 404, as when the note is gone elsewhere.)
 */
export function createArchiveMockSource({ items = SAMPLE_ARCHIVED_NOTES, scenario = "normal", delayMs = 0, pageSize = 30, now = () => new Date().toISOString() } = {}) {
  const store = new Map((scenario === "empty" ? [] : items).map(item => [item.id, { ...item }]));
  const restored = new Map();
  const wait = () => (delayMs > 0 ? new Promise(resolve => setTimeout(resolve, delayMs)) : Promise.resolve());
  const sorted = () => [...store.values()].sort((a, b) => b.archivedAt.localeCompare(a.archivedAt));
  return Object.freeze({
    kind: "mock",
    /** @param {string | null} [cursor] @param {AbortSignal} [signal] */
    async list(cursor = null, signal) {
      await wait();
      if (signal?.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
      if (scenario === "load-error") throw new ArchiveError("UNAVAILABLE", 503);
      const all = sorted();
      const start = cursor ? Number(cursor) : 0;
      const page = all.slice(start, start + pageSize);
      return { items: page.map(item => ({ ...item })), nextCursor: start + pageSize < all.length ? String(start + pageSize) : null };
    },
    /** @param {string} id */
    async restore(id) {
      await wait();
      if (scenario === "restore-error") throw new ArchiveError("UNAVAILABLE", 503);
      if (scenario === "restore-stale") { store.delete(id); throw new ArchiveError("NOT_FOUND", 404); }
      const item = store.get(id);
      if (!item) throw new ArchiveError("NOT_FOUND", 404);
      store.delete(id);
      restored.set(id, item);
      return { id, archivedAt: null };
    },
    /** @param {string} id */
    async archive(id) {
      await wait();
      const item = store.get(id) ?? restored.get(id);
      if (!item) throw new ArchiveError("NOT_FOUND", 404);
      if (store.has(id)) return { id, archivedAt: item.archivedAt };
      const next = { ...item, archivedAt: now() };
      restored.delete(id);
      store.set(id, next);
      return { id, archivedAt: next.archivedAt };
    },
  });
}
