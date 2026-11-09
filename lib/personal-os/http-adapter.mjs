// Personal OS — live HTTP adapter.
// Same interface as demo-adapter.mjs, but every call goes to the authenticated Codex API
// (docs/contracts/personal-os.md). No data is invented here: load() returns exactly what
// GET /api/life/projects/:id/day returns, and every mutation returns the server response.

import { isHabitState, isIsoDate, normalizeHabitState } from "./model.mjs";

/** Thrown for every failed request. `status` is the HTTP status, or 0 for a network failure. */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const NETWORK_MESSAGE = "네트워크에 연결하지 못했습니다.";

function uuid() {
  return globalThis.crypto.randomUUID();
}

/**
 * Local-only fault injection, so failure UX can be reproduced without breaking the server.
 * Accepted values: "network" | "400" | "401" | "404" | "409" | "500", optionally prefixed with
 * "writes:" to fail only saves (e.g. "writes:500"). Bootstrap counts as part of loading, not a save.
 * @param {string | null | undefined} spec
 * @returns {((method: string) => { status: number } | null) | null}
 */
export function parseFaultSpec(spec) {
  if (typeof spec !== "string" || !spec.trim()) return null;
  const [scope, value] = spec.includes(":") ? spec.trim().split(":", 2) : ["all", spec.trim()];
  if (scope !== "all" && scope !== "writes") return null;
  const status = value === "network" ? 0 : Number(value);
  if (![0, 400, 401, 404, 409, 500].includes(status)) return null;
  return (method) => (scope === "writes" && method === "GET" ? null : { status });
}

const FAULT_CODES = { 400: "invalid_input", 401: "unauthorized", 404: "not_found", 409: "conflict", 500: "internal_error" };

/**
 * @param {{
 *   baseUrl?: string,
 *   fetchImpl?: typeof fetch,
 *   idFactory?: () => string,
 *   fault?: ((method: string) => { status: number } | null) | null,
 * }} [options]
 */
export function createHttpAdapter({ baseUrl = "/api/life", fetchImpl, idFactory = uuid, fault = null } = {}) {
  const doFetch = fetchImpl ?? ((...args) => globalThis.fetch(...args));
  /** @type {{ projectId: string, decisionId: string, period: unknown, habits: unknown[], today: string } | null} */
  let session = null;
  let bootstrapping = null;

  async function request(method, path, body, { faultAs = method } = {}) {
    const injected = fault?.(faultAs);
    if (injected) {
      if (injected.status === 0) throw new ApiError(0, "network", NETWORK_MESSAGE);
      throw new ApiError(injected.status, FAULT_CODES[injected.status], `로컬 오류 재현 (${injected.status})`);
    }
    let response;
    try {
      response = await doFetch(`${baseUrl}/${path}`, {
        method,
        credentials: "same-origin",
        cache: "no-store",
        headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ApiError(0, "network", NETWORK_MESSAGE);
    }
    let data = null;
    try { data = await response.json(); } catch { /* non-JSON body (e.g. proxy error page) */ }
    if (!response.ok) {
      const error = data && typeof data === "object" ? data.error : null;
      throw new ApiError(response.status, error?.code ?? "http_error", error?.message ?? `요청이 실패했습니다 (${response.status}).`);
    }
    if (data === null) throw new ApiError(response.status, "invalid_response", "서버 응답을 읽지 못했습니다.");
    return data;
  }

  /** POST bootstrap once per adapter; concurrent callers share the same request. Safe to repeat server-side. */
  function ensureSession() {
    if (session) return Promise.resolve(session);
    if (!bootstrapping) {
      bootstrapping = request("POST", "personal-os/bootstrap", { clientMutationId: idFactory() }, { faultAs: "GET" }).then(
        (data) => { session = data; bootstrapping = null; return data; },
        (error) => { bootstrapping = null; throw error; },
      );
    }
    return bootstrapping;
  }

  const enc = encodeURIComponent;
  const mutation = (body, clientMutationId) => ({ ...body, clientMutationId: clientMutationId ?? idFactory() });
  const reject = (message) => Promise.reject(new ApiError(400, "invalid_input", message));

  return {
    kind: "live",

    /** Bootstrap metadata (projectId, decisionId, period, habits, server today) after the first load. */
    getSession() { return session; },

    async load(date) {
      const seeded = await ensureSession();
      const projectId = seeded.projectId;
      session = await request("GET", `projects/${enc(projectId)}/experiment`);
      const selected = isIsoDate(date) ? date : session.today;
      await request("POST", `projects/${enc(projectId)}/occurrences`, mutation({ date: selected }), { faultAs: "GET" });
      const query = isIsoDate(date) ? `?date=${enc(date)}` : "";
      return request("GET", `projects/${enc(projectId)}/day${query}`);
    },

    async getHabits() { await ensureSession(); return request("GET", `projects/${enc(session.projectId)}/habits`); },
    async getRecurrences() { const { projectId } = await ensureSession(); return request("GET", `projects/${enc(projectId)}/recurrences`); },
    async createRecurrence(input, clientMutationId) { const { projectId } = await ensureSession(); return request("POST", `projects/${enc(projectId)}/recurrences`, mutation(input, clientMutationId)); },
    updateRecurrence(id, patch, clientMutationId) { return request("PATCH", `recurrences/${enc(id)}`, mutation(patch, clientMutationId)); },
    async createHabit(input, clientMutationId) { const { projectId } = await ensureSession(); const order = input.order ?? (await request("GET", `projects/${enc(projectId)}/habits`)).length; return request("POST", `projects/${enc(projectId)}/habits`, mutation({ ...input, order }, clientMutationId ?? input.clientMutationId)); },
    updateHabit(id, patch, clientMutationId) { return request("PATCH", `habits/${enc(id)}`, mutation(patch, clientMutationId)); },

    /** @param {{ habitId: string, date: string, state: string, causes?: string[], clientMutationId?: string }} input */
    setHabitLog({ habitId, date, state, causes = [], clientMutationId }) {
      if (!isIsoDate(date)) return reject("날짜 형식이 올바르지 않습니다.");
      state = normalizeHabitState(state);
      if (!isHabitState(state)) return reject("알 수 없는 습관 상태입니다.");
      const body = state === "failure" ? { state, causes } : { state };
      return request("PUT", `habits/${enc(habitId)}/logs/${enc(date)}`, mutation(body, clientMutationId));
    },

    /** @param {{ title: string, dueDate?: string | null, priority?: boolean, status?: string, source?: string, clientMutationId?: string }} input */
    async createTask({ title, dueDate = null, priority = false, status = "open", source, clientMutationId }) {
      const { projectId } = await ensureSession();
      const body = { title, dueDate, priority: Boolean(priority), status, ...(source === undefined ? {} : { source }) };
      return request("POST", `projects/${enc(projectId)}/tasks`, mutation(body, clientMutationId));
    },

    /** @param {string} id @param {Record<string, unknown>} patch @param {string} [clientMutationId] */
    updateTask(id, patch, clientMutationId) {
      return request("PATCH", `tasks/${enc(id)}`, mutation(patch, clientMutationId));
    },

    /** @param {string} id @param {string} [clientMutationId] */
    deleteTask(id, clientMutationId) {
      return request("DELETE", `tasks/${enc(id)}`, mutation({}, clientMutationId));
    },

    /** @param {string} date @param {{ answers: string[], freeText: string }} reflection @param {string} [clientMutationId] */
    async saveReflection(date, reflection, clientMutationId) {
      if (!isIsoDate(date)) return reject("날짜 형식이 올바르지 않습니다.");
      const { projectId } = await ensureSession();
      return request("PUT", `projects/${enc(projectId)}/reflections/${enc(date)}`, mutation({ answers: reflection.answers, freeText: reflection.freeText }, clientMutationId));
    },

    async getWeeklyReflection(weekStart) {
      if (!isIsoDate(weekStart)) return reject("날짜 형식이 올바르지 않습니다.");
      const { projectId } = await ensureSession();
      return request("GET", `projects/${enc(projectId)}/insights?view=weekly-reflection&weekStart=${enc(weekStart)}`);
    },

    async saveWeeklyReflection(reflection, clientMutationId) {
      const { projectId } = await ensureSession();
      return request("PUT", `projects/${enc(projectId)}/insights?view=weekly-reflection`, mutation(reflection, clientMutationId));
    },

    /** @param {Record<string, string>} decision @param {string} [clientMutationId] */
    async saveDecision(decision, clientMutationId) {
      const { decisionId } = await ensureSession();
      return request("PUT", `decisions/${enc(decisionId)}`, mutation(decision, clientMutationId));
    },
  };
}

/**
 * User-facing description of a failed request, used by the row-level restore/retry UX.
 * `retryable` is false when repeating the same request cannot succeed without user action.
 * @param {unknown} error
 * @returns {{ status: number, reason: string, message: string, retryable: boolean, signIn: boolean }}
 */
export function describeApiError(error) {
  const status = error instanceof ApiError ? error.status : typeof error?.status === "number" ? error.status : -1;
  const make = (reason, retryable, signIn = false, tail = "이전 상태로 복원됨") => ({ status, reason, message: `${reason} · ${tail}`, retryable, signIn });
  if (status === 0) return make("네트워크 연결 끊김", true);
  if (status === 401) return make("로그인이 만료됨", false, true);
  if (status === 404) return make("서버에서 항목을 찾지 못함", false, false, "새로 불러와 주세요");
  if (status === 409) return make("다른 곳에서 먼저 변경됨", true);
  if (status === 400) return make("서버가 입력값을 거부함", false);
  return make("저장 실패", true);
}
