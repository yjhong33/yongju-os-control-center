import type { Decision, Habit, HabitState, PersonalOsAdapter, PersonalOsContext, Reflection, Snapshot, Task, TaskInput, TaskPatch, TaskStatus, WeeklyReflection } from "./types";

const habits: Habit[] = [
  { id: "wake", name: "06:35 기상", slot: "morning", order: 0 },
  { id: "water", name: "기상 직후 물 마시기", slot: "morning", order: 1 },
  { id: "nails", name: "손톱 물어뜯지 않기", slot: "allday", order: 2 },
  { id: "no-lying", name: "퇴근 후 바로 눕지 않기", slot: "evening", order: 3 },
  { id: "exercise", name: "매일 운동하기", slot: "evening", order: 4 },
];
const empty: Snapshot = { source: "persistent", habits, habitLogs: {}, tasks: [], reflections: {}, decisions: [] };
const emptyContext: PersonalOsContext = { goal: null, project: null, projects: [] };

export class PersonalOsApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; this.name = "PersonalOsApiError"; }
}

async function request<T>(body?: unknown, date?: string): Promise<T> {
  let response: Response;
  try {
    const query = body === undefined && date ? `?date=${encodeURIComponent(date)}` : "";
    response = await fetch(`/api/personal-os${query}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch { throw new PersonalOsApiError(0, "network", "연결이 끊겼습니다. 연결 후 다시 시도해 주세요."); }
  const payload = await response.json().catch(() => ({})) as { error?: string; code?: string; snapshot?: Snapshot; result?: unknown };
  if (!response.ok) throw new PersonalOsApiError(response.status, payload.code ?? "api_error", payload.error ?? "저장하지 못했습니다. 다시 시도해 주세요.");
  return payload as T;
}

export function createPersonalOsApiAdapter(): PersonalOsAdapter {
  let context = structuredClone(emptyContext);
  return {
    mode: "persistent",
    getInitialSnapshot() { return structuredClone(empty); },
    async getSnapshot(date) { const response = await request<{ snapshot: Snapshot; context?: PersonalOsContext }>(undefined, date); context = response.context ?? structuredClone(emptyContext); return response.snapshot; },
    async getContext() { return structuredClone(context); },
    async setHabitLog(input) {
      const { result } = await request<{ result: { state: HabitState; causes: string[] } }>({ operation: "habit.set", ...input });
      if (result.state === "unknown") return { state: "unknown", causes: [] };
      return { state: result.state as Exclude<HabitState, "unknown">, causes: result.causes };
    },
    async createTask(input: TaskInput & { clientMutationId?: string }) {
      const { result } = await request<{ result: Task }>({ operation: "task.create", task: input, clientMutationId: input.clientMutationId });
      return result;
    },
    async updateTask(id: string, patch: TaskPatch, clientMutationId?: string) {
      const { result } = await request<{ result: Task }>({ operation: "task.update", id, patch, clientMutationId });
      return result;
    },
    async deleteTask(id: string, clientMutationId?: string) {
      const { result } = await request<{ result: { id: string; deleted: true } }>({ operation: "task.delete", id, clientMutationId });
      return result;
    },
    async saveReflection(date: string, reflection: Reflection, clientMutationId?: string) {
      const { result } = await request<{ result: Reflection }>({ operation: "reflection.save", date, reflection, clientMutationId });
      return result;
    },
    async saveDecision(id: string, patch: Partial<Omit<Decision, "id">>, clientMutationId?: string) {
      const { result } = await request<{ result: Decision }>({ operation: "decision.save", id, patch, clientMutationId });
      return result;
    },
    async linkProject(projectId: string | null, clientMutationId: string) {
      await request({ operation: "experiment.link_project", projectId, clientMutationId });
    },
    async setTaskInstance(id: string, date: string, status: TaskStatus, clientMutationId: string) {
      await request({ operation: "task.instance.set", id, date, status, clientMutationId });
    },
    async createHabit(input: Pick<Habit, "name" | "slot"> & Partial<Pick<Habit, "description" | "repeat" | "projectId">>, clientMutationId: string) {
      const { result } = await request<{ result: Habit }>({ operation: "habit.create", habit: input, clientMutationId });
      return result;
    },
    async updateHabit(id: string, patch: Partial<Pick<Habit, "name" | "description" | "slot" | "repeat" | "active" | "projectId">>, clientMutationId: string) {
      const { result } = await request<{ result: Habit }>({ operation: "habit.update", id, patch, clientMutationId });
      return result;
    },
    async saveWeeklyReflection(reflection: WeeklyReflection, clientMutationId: string) {
      const { result } = await request<{ result: WeeklyReflection }>({ operation: "weekly_reflection.save", reflection, clientMutationId });
      return result;
    },
  };
}
