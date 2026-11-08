import { addCalendarDays, isIsoDate, kstDateKey, PERSONAL_OS_EXPERIMENT } from "./kst.ts";
import type { Decision, Habit, HabitState, PersonalOsAdapter, PersonalOsContext, Snapshot, Task, TaskInput, TaskPatch, TaskStatus, WeeklyReflection } from "./types.ts";

export class DemoAdapterError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "DemoAdapterError";
  }
}

const HABITS: Habit[] = [
  { id: "wake", name: "06:35 기상", slot: "morning", order: 0 },
  { id: "water", name: "기상 직후 물 마시기", slot: "morning", order: 1 },
  { id: "nails", name: "손톱 물어뜯지 않기", slot: "allday", order: 2 },
  { id: "no-lying", name: "퇴근 후 바로 눕지 않기", slot: "evening", order: 3 },
  { id: "exercise", name: "매일 운동하기", slot: "evening", order: 4 },
];
const QUESTIONS = [
  "오늘 앞으로 나아갔는가?",
  "오늘 무엇을 느꼈는가?",
  "무엇이 불편했는가?",
  "무엇을 회피했는가?",
  "무엇을 실패했고 이유는 무엇인가?",
  "내일 무엇을 바꿀 것인가?",
];
const DECISION_FIELDS = ["options", "hard", "gaveUp", "criteria", "process", "learned"] as const;
const copy = <T,>(value: T): T => structuredClone(value);
const logKey = (habitId: string, date: string) => `${habitId}:${date}`;

function emptyDecision(id: string): Decision {
  return { id, title: "결정 기록", options: "", hard: "", gaveUp: "", criteria: "", process: "", learned: "", interpretation: "" };
}

/**
 * Ephemeral, tab-memory adapter. It never uses localStorage, cookies, an API, or D1.
 * A new adapter instance starts with a fresh demonstration snapshot.
 */
export function createDemoAdapter(now: Date | number = Date.now(), hooks: { beforeWrite?: (name: string) => void | Promise<void> } = {}): PersonalOsAdapter {
  const today = kstDateKey(now);
  let nextId = 1;
  const initialTask = (id: string, title: string, dueDate: string | null, priority = false, status: Task["status"] = "open", repeat: Task["repeat"] = "none"): Task => ({
    id, title, status, dueDate, priority, completedOn: status === "completed" ? today : null, source: "Demo example", createdAt: nextId++, repeat, projectId: null,
  });
  const state: Snapshot = {
    source: "demo",
    habits: copy(HABITS),
    habitLogs: {},
    tasks: [
      initialTask("demo-task-1", "Review today's priority", today, true),
      initialTask("demo-task-2", "Plan one small next step", addCalendarDays(today, 1), false, "open", "daily"),
    ],
    reflections: {},
    decisions: [emptyDecision("demo-decision-1")],
  };
  const mutations = new Map<string, unknown>();
  const mutate = async <T,>(name: string, clientMutationId: string | undefined, operation: () => T): Promise<T> => {
    if (clientMutationId && mutations.has(clientMutationId)) return copy(mutations.get(clientMutationId) as T);
    await hooks.beforeWrite?.(name);
    const result = operation();
    if (clientMutationId) mutations.set(clientMutationId, copy(result));
    return copy(result);
  };
  const findTask = (id: string) => {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) throw new DemoAdapterError("not_found", "데모 과제를 찾을 수 없습니다.");
    return task;
  };

  return {
    mode: "demo",
    getInitialSnapshot() { return copy(state); },
    async getSnapshot() { return copy(state); },
    async getContext(): Promise<PersonalOsContext> { return { goal: null, project: null, projects: [] }; },
    setHabitLog({ habitId, date, state: nextState, causes = [], clientMutationId }) {
      if (!isIsoDate(date)) return Promise.reject(new DemoAdapterError("invalid_date", "날짜 형식이 올바르지 않습니다."));
      if (!state.habits.some((habit) => habit.id === habitId)) return Promise.reject(new DemoAdapterError("not_found", "데모 습관을 찾을 수 없습니다."));
      if (!(["success", "failure", "not_applicable", "unknown"] as HabitState[]).includes(nextState)) return Promise.reject(new DemoAdapterError("invalid_state", "습관 상태가 올바르지 않습니다."));
      return mutate("setHabitLog", clientMutationId, () => {
        const key = logKey(habitId, date);
        if (nextState === "unknown") delete state.habitLogs[key];
        else state.habitLogs[key] = { state: nextState, causes: nextState === "failure" ? [...new Set(causes)] : [] };
        return state.habitLogs[key] ?? { state: "unknown", causes: [] as [] };
      });
    },
    createTask(input: TaskInput & { clientMutationId?: string }) {
      const title = input.title?.trim();
      if (!title) return Promise.reject(new DemoAdapterError("invalid_title", "과제 이름을 입력해 주세요."));
      const dueDate = input.dueDate ?? null;
      if (dueDate !== null && !isIsoDate(dueDate)) return Promise.reject(new DemoAdapterError("invalid_date", "기한 날짜가 올바르지 않습니다."));
      const status = input.status ?? "open";
      const repeat = input.repeat ?? "none";
      if (!(["none", "daily", "weekday"] as const).includes(repeat)) return Promise.reject(new DemoAdapterError("invalid_repeat", "반복 규칙이 올바르지 않습니다."));
      if (!(["open", "completed", "on_hold"] as const).includes(status)) return Promise.reject(new DemoAdapterError("invalid_status", "과제 상태가 올바르지 않습니다."));
      return mutate("createTask", input.clientMutationId, () => {
        const task = initialTask(`demo-task-${nextId}`, title, dueDate, Boolean(input.priority), status, input.repeat ?? "none");
        task.source = input.source?.trim() || "30-day experiment";
        state.tasks.unshift(task);
        return task;
      });
    },
    updateTask(id: string, patch: TaskPatch, clientMutationId?: string) {
      if (patch.title !== undefined && !patch.title.trim()) return Promise.reject(new DemoAdapterError("invalid_title", "과제 이름을 입력해 주세요."));
      if (patch.repeat !== undefined && !(["none", "daily", "weekday"] as const).includes(patch.repeat)) return Promise.reject(new DemoAdapterError("invalid_repeat", "반복 규칙이 올바르지 않습니다."));
      if (patch.dueDate !== undefined && patch.dueDate !== null && !isIsoDate(patch.dueDate)) return Promise.reject(new DemoAdapterError("invalid_date", "기한 날짜가 올바르지 않습니다."));
      if (patch.status !== undefined && !(["open", "completed", "on_hold"] as const).includes(patch.status)) return Promise.reject(new DemoAdapterError("invalid_status", "과제 상태가 올바르지 않습니다."));
      return mutate("updateTask", clientMutationId, () => {
        const task = findTask(id);
        Object.assign(task, patch);
        if (patch.title !== undefined) task.title = patch.title.trim();
        task.completedOn = task.status === "completed" ? task.completedOn ?? today : null;
        return task;
      });
    },
    deleteTask(id, clientMutationId) {
      return mutate("deleteTask", clientMutationId, () => {
        findTask(id);
        state.tasks = state.tasks.filter((task) => task.id !== id);
        return { id, deleted: true as const };
      });
    },
    saveReflection(date, value, clientMutationId) {
      if (!isIsoDate(date)) return Promise.reject(new DemoAdapterError("invalid_date", "날짜 형식이 올바르지 않습니다."));
      if (!Array.isArray(value?.answers) || value.answers.length !== QUESTIONS.length || value.answers.some((answer) => typeof answer !== "string") || typeof value.freeText !== "string") return Promise.reject(new DemoAdapterError("invalid_reflection", "회고 내용을 확인해 주세요."));
      return mutate("saveReflection", clientMutationId, () => {
        state.reflections[date] = copy(value);
        return state.reflections[date];
      });
    },
    saveDecision(id, patch, clientMutationId) {
      if (DECISION_FIELDS.some((field) => patch[field] !== undefined && typeof patch[field] !== "string")) return Promise.reject(new DemoAdapterError("invalid_decision", "결정 기록을 확인해 주세요."));
      return mutate("saveDecision", clientMutationId, () => {
        let decision = state.decisions.find((item) => item.id === id);
        if (!decision) { decision = emptyDecision(id); state.decisions.push(decision); }
        for (const field of DECISION_FIELDS) if (patch[field] !== undefined) decision[field] = patch[field]!;
        return decision;
      });
    },
    async linkProject() { throw new DemoAdapterError("unsupported", "Demo에서는 프로젝트를 연결할 수 없습니다."); },
    setTaskInstance(id: string, _date: string, status: TaskStatus, clientMutationId: string) {
      return mutate("setTaskInstance", clientMutationId, () => { const task = findTask(id); task.status = status; task.completedOn = status === "completed" ? today : null; });
    },
    createHabit(input, clientMutationId) {
      return mutate("createHabit", clientMutationId, () => {
        const habit: Habit = { id: `demo-habit-${nextId++}`, name: input.name.trim(), description: input.description ?? null, slot: input.slot, order: state.habits.length, repeat: input.repeat ?? "daily", active: true, projectId: input.projectId ?? null };
        state.habits.push(habit); return habit;
      });
    },
    updateHabit(id, patch, clientMutationId) {
      return mutate("updateHabit", clientMutationId, () => {
        const habit = state.habits.find((item) => item.id === id);
        if (!habit) throw new DemoAdapterError("not_found", "데모 습관을 찾을 수 없습니다.");
        Object.assign(habit, patch); return habit;
      });
    },
    saveWeeklyReflection(value: WeeklyReflection, clientMutationId: string) {
      return mutate("saveWeeklyReflection", clientMutationId, () => {
        state.weeklyReflections ??= {};
        state.weeklyReflections[value.weekStart] = structuredClone(value);
        return state.weeklyReflections[value.weekStart];
      });
    },
  };
}

export const personalOsContent = Object.freeze({
  experiment: PERSONAL_OS_EXPERIMENT,
  habits: copy(HABITS),
  reflectionQuestions: copy(QUESTIONS),
  decisionFields: copy(DECISION_FIELDS),
});
