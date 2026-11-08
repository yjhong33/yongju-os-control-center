import { PERSONAL_OS_TAB_LABEL } from "../project/project-tab-labels";

/** Shapes returned by both adapters (lib/personal-os/demo-adapter.mjs, http-adapter.mjs) — docs/contracts/personal-os.md. */
export type HabitState = "success" | "failure" | "not_applicable" | "unknown";
export type HabitSlot = "morning" | "allday" | "evening";
export type Habit = { id: string; name: string; short: string; slot: HabitSlot; order: number };
export type HabitLog = { state: HabitState; causes: string[] };

export type TaskStatus = "open" | "completed" | "on_hold";
export type Task = { id: string; title: string; priorityLevel?: "critical"; recurrenceId?: string; status: TaskStatus; dueDate: string | null; priority: boolean; source: string; completedOn: string | null };
export type TaskPatch = Partial<Pick<Task, "title" | "dueDate" | "status" | "priority" | "source" | "completedOn">>;

/**
 * Proposed, NOT connected: the current API rejects any non-null `recurrence` (docs/contracts/personal-os.md).
 * The sheet shows these options disabled with a “not available yet” note; see docs/contracts/personal-os-recurrence-proposal.md.
 */
export type TaskRecurrence = { rule: "daily" | "weekdays" | "weekly"; weekday?: 0 | 1 | 2 | 3 | 4 | 5 | 6; until?: string | null };

export type Reflection = { answers: string[]; freeText: string };
export type Decision = Record<string, string>;

export type Snapshot = {
  tasks: Task[];
  habitLogs: Record<string, HabitLog>;
  reflections: Record<string, Reflection>;
  decision: Decision;
  decisionSavedAt: string | null;
};

/** The interface both adapters implement. The screen never knows which one it has, except for the Demo label. */
export interface PersonalOsAdapter {
  kind: "demo" | "live";
  load(date?: string): Promise<Snapshot>;
  getSession(): {projectId: string; today: string; period: typeof import('@/lib/personal-os/model.mjs').EXPERIMENT} | null;
  getRecurrences(): Promise<Array<{id:string;title:string;frequency:string;active:boolean}>>;
  createRecurrence(input: unknown, clientMutationId?: string): Promise<unknown>;
  updateRecurrence(id: string, patch: unknown, clientMutationId?: string): Promise<unknown>;
  updateHabit(id: string, patch: unknown, clientMutationId?: string): Promise<Habit>;
  getHabits(): Promise<Habit[]>;
  createHabit(input: { name: string; slot: HabitSlot; clientMutationId?: string }): Promise<Habit>;
  setHabitLog(input: { habitId: string; date: string; state: HabitState; causes?: string[]; clientMutationId?: string }): Promise<HabitLog>;
  createTask(input: { title: string; dueDate?: string | null; priority?: boolean; status?: TaskStatus; source?: string; clientMutationId?: string }): Promise<Task>;
  updateTask(id: string, patch: TaskPatch, clientMutationId?: string): Promise<Task>;
  deleteTask(id: string, clientMutationId?: string): Promise<{ id: string; deleted: true }>;
  saveReflection(date: string, reflection: Reflection, clientMutationId?: string): Promise<Reflection>;
  saveDecision(decision: Decision, clientMutationId?: string): Promise<{ decision: Decision; savedAt: string }>;
}

/** Result of describeApiError(): drives which recovery button a failed row shows. */
export type ErrorInfo = { status: number; reason: string; message: string; retryable: boolean; signIn: boolean };

export type RowStatus =
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string; retry?: () => void; reload?: () => void; signInHref?: string };

export type TextSaveStatus = "idle" | "saving" | "saved" | "error";

export type Tab = keyof typeof PERSONAL_OS_TAB_LABEL;
export const TABS = (Object.keys(PERSONAL_OS_TAB_LABEL) as Tab[]).map(key => ({ key, label: PERSONAL_OS_TAB_LABEL[key] }));
export const parseTab = (value: string | null | undefined): Tab => (TABS.some(t => t.key === value) ? (value as Tab) : "today");

export type TaskFilter = "open" | "overdue" | "on_hold" | "completed";

/** “Not logged” rather than “Unknown”: it states a fact (no record yet) and is never counted as missed. */
export const HABIT_STATE_META: Record<HabitState, { label: string; symbol: string }> = {
  success: { label: "Done", symbol: "✓" },
  failure: { label: "Missed", symbol: "✕" },
  not_applicable: { label: "N/A", symbol: "–" },
  unknown: { label: "Not logged", symbol: "○" },
};
export const HABIT_ORDER: HabitState[] = ["success", "failure", "not_applicable", "unknown"];
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = { open: "Open", on_hold: "On hold", completed: "Done" };
export const SLOT_LABEL: Record<HabitSlot, string> = { morning: "Morning", allday: "All day", evening: "Evening" };
