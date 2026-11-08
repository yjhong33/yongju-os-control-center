// Personal OS — DEMO adapter.
// In-memory only. Nothing here reaches D1 or any server; the UI must label it "DEMO".
// It mirrors the proposed API contract (docs/personal-os/PERSONAL_OS_FLOWS_v1.1.md) so the
// screens can later swap to an authenticated adapter without changing their state handling.

import { addDays, emptyDecision, habitLogKey, HABITS, isHabitState, isIsoDate, normalizeReflection, TASK_STATUSES } from "./model.mjs";

export class AdapterError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AdapterError";
    this.code = code;
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function seedTasks(today) {
  return [
    { id: "demo-t1", title: "포장재 시제품 컬 반경 3회 측정", status: "open", dueDate: today, priority: true, source: "Demo 예시 · 포장재 사업화", completedOn: null },
    { id: "demo-t2", title: "특허 선행조사 3건 정리", status: "open", dueDate: addDays(today, -1), priority: false, source: "Demo 예시 · 포장재 사업화", completedOn: null },
    { id: "demo-t3", title: "ALD 사이클 개념 노트", status: "open", dueDate: today, priority: false, source: "Demo 예시 · Lam 학습", completedOn: null },
    { id: "demo-t4", title: "방·화장실·침구 청소", status: "open", dueDate: addDays(today, 1), priority: false, source: "Demo 예시 · 주 1회", completedOn: null },
    { id: "demo-t5", title: "미국 커리어 옵션 정리", status: "on_hold", dueDate: null, priority: false, source: "Demo 예시 · 커리어", completedOn: null },
  ];
}

/**
 * @param {{ today: string, latencyMs?: number, seed?: boolean, idFactory?: () => string }} options
 */
export function createDemoAdapter({ today, latencyMs = 450, seed = true, idFactory } = {}) {
  if (!isIsoDate(today)) throw new AdapterError("invalid_date", "today must be YYYY-MM-DD");
  let failMode = false;
  let counter = 0;
  const nextId = idFactory ?? (() => `demo-${Date.now().toString(36)}-${(counter += 1)}`);
  const processed = new Map(); // clientMutationId → result (idempotency)
  const db = {
    tasks: seed ? seedTasks(today) : [],
    habitLogs: {},
    reflections: {},
    decision: emptyDecision(),
    decisionSavedAt: null,
    habits: HABITS.map((habit, order) => ({ ...habit, order })),
  };

  async function run(clientMutationId, mutate) {
    if (latencyMs > 0) await new Promise((resolve) => setTimeout(resolve, latencyMs));
    if (clientMutationId && processed.has(clientMutationId)) return clone(processed.get(clientMutationId));
    if (failMode) throw new AdapterError("demo_simulated_failure", "Demo: 저장 실패를 시뮬레이션했습니다.");
    const result = mutate();
    if (clientMutationId) processed.set(clientMutationId, clone(result));
    return clone(result);
  }

  function findTask(id) {
    const task = db.tasks.find((item) => item.id === id);
    if (!task) throw new AdapterError("not_found", "과제를 찾을 수 없습니다.");
    return task;
  }

  function validateTaskPatch(patch) {
    if ("title" in patch && (typeof patch.title !== "string" || !patch.title.trim())) throw new AdapterError("invalid_title", "제목이 필요합니다.");
    if ("status" in patch && !TASK_STATUSES.includes(patch.status)) throw new AdapterError("invalid_status", "알 수 없는 과제 상태입니다.");
    if ("dueDate" in patch && patch.dueDate !== null && !isIsoDate(patch.dueDate)) throw new AdapterError("invalid_date", "기한 형식이 올바르지 않습니다.");
    if ("completedOn" in patch && patch.completedOn !== null && !isIsoDate(patch.completedOn)) throw new AdapterError("invalid_date", "완료일 형식이 올바르지 않습니다.");
  }

  return {
    kind: "demo",
    setFailMode(value) { failMode = Boolean(value); },
    getFailMode() { return failMode; },

    async load() {
      if (latencyMs > 0) await new Promise((resolve) => setTimeout(resolve, Math.min(latencyMs, 200)));
      return clone({ tasks: db.tasks, habitLogs: db.habitLogs, reflections: db.reflections, decision: db.decision, decisionSavedAt: db.decisionSavedAt });
    },

    /** Habit list (GET /api/life/projects/:id/habits); the 5 defaults plus any added ones, in order. */
    async getHabits() {
      return clone(db.habits);
    },

    /** POST /api/life/projects/:id/habits */
    /** @param {{ name: string, slot: "morning" | "allday" | "evening", clientMutationId?: string }} input */
    createHabit({ name, slot, clientMutationId }) {
      if (typeof name !== "string" || !name.trim()) return Promise.reject(new AdapterError("invalid_title", "이름이 필요합니다."));
      if (!["morning", "allday", "evening"].includes(slot)) return Promise.reject(new AdapterError("invalid_slot", "알 수 없는 시간대입니다."));
      return run(clientMutationId, () => {
        const habit = { id: nextId(), name: name.trim(), short: name.trim(), slot, order: db.habits.length };
        db.habits.push(habit);
        return habit;
      });
    },

    /**
     * PUT /api/life/habits/:habitId/logs/:date — upsert; "unknown" removes the row.
     * @param {{ habitId: string, date: string, state: string, causes?: string[], clientMutationId?: string }} input
     */
    setHabitLog({ habitId, date, state, causes = [], clientMutationId }) {
      if (!isIsoDate(date)) return Promise.reject(new AdapterError("invalid_date", "날짜 형식이 올바르지 않습니다."));
      if (!isHabitState(state)) return Promise.reject(new AdapterError("invalid_state", "알 수 없는 습관 상태입니다."));
      return run(clientMutationId, () => {
        const key = habitLogKey(habitId, date);
        if (state === "unknown") delete db.habitLogs[key];
        else db.habitLogs[key] = { state, causes: state === "failure" ? [...new Set(causes)] : [] };
        return db.habitLogs[key] ?? { state: "unknown", causes: [] };
      });
    },

    /** @param {{ title: string, dueDate?: string | null, priority?: boolean, status?: string, source?: string, clientMutationId?: string }} input */
    createTask({ title, dueDate = null, priority = false, status = "open", source = "30일 실험", clientMutationId }) {
      try { validateTaskPatch({ title, dueDate, status }); } catch (error) { return Promise.reject(error); }
      return run(clientMutationId, () => {
        const task = { id: nextId(), title: title.trim(), status, dueDate, priority: Boolean(priority), source, completedOn: status === "completed" ? today : null };
        db.tasks.unshift(task);
        return task;
      });
    },

    /** @param {string} id @param {Record<string, unknown>} patch @param {string} [clientMutationId] */
    updateTask(id, patch, clientMutationId) {
      try { validateTaskPatch(patch); } catch (error) { return Promise.reject(error); }
      return run(clientMutationId, () => {
        const task = findTask(id);
        Object.assign(task, patch);
        if (typeof patch.title === "string") task.title = patch.title.trim();
        if (task.status !== "completed") task.completedOn = null;
        return task;
      });
    },

    /** @param {string} id @param {string} [clientMutationId] */
    deleteTask(id, clientMutationId) {
      return run(clientMutationId, () => {
        findTask(id);
        db.tasks = db.tasks.filter((task) => task.id !== id);
        return { id, deleted: true };
      });
    },

    /** Source text is stored verbatim; no interpretation is generated here. */
    /** @param {string} date @param {{ answers: string[], freeText: string }} reflection @param {string} [clientMutationId] */
    saveReflection(date, reflection, clientMutationId) {
      if (!isIsoDate(date)) return Promise.reject(new AdapterError("invalid_date", "날짜 형식이 올바르지 않습니다."));
      return run(clientMutationId, () => {
        db.reflections[date] = normalizeReflection(reflection);
        return db.reflections[date];
      });
    },

    /** @param {Record<string, string>} decision @param {string} [clientMutationId] */
    saveDecision(decision, clientMutationId) {
      return run(clientMutationId, () => {
        db.decision = { ...emptyDecision(), ...decision };
        db.decisionSavedAt = new Date().toISOString();
        return { decision: db.decision, savedAt: db.decisionSavedAt };
      });
    },
  };
}
