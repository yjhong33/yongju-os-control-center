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
 * A repeat rule (template) — docs/contracts/personal-os.md “Recurrence templates versus dated outcomes”.
 * The server creates one independent task per matching date when that date is opened; editing or pausing a rule never
 * rewrites earlier dated tasks. `weekdays` uses 0 = Sunday … 6 = Saturday and is present only for weekly rules.
 */
export type RecurrenceFrequency = "daily" | "weekly";
export type RecurrenceRule = { id: string; title: string; frequency: RecurrenceFrequency; interval: number; startDate: string; weekdays?: number[]; active: boolean; priority: boolean };
export type RecurrenceInput = Omit<RecurrenceRule, "id" | "active"> & { active?: boolean };
export type TaskRepeat = "never" | RecurrenceFrequency;

export type Reflection = { answers: string[]; freeText: string };
export type WeeklyReflection = { weekStart: string; goal: string; achievements: string; failures: string; nextActions: string; freeText: string; createdAt?: string; updatedAt?: string };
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
  getRecurrences(): Promise<RecurrenceRule[]>;
  createRecurrence(input: RecurrenceInput, clientMutationId?: string): Promise<RecurrenceRule>;
  updateRecurrence(id: string, patch: Partial<RecurrenceInput>, clientMutationId?: string): Promise<RecurrenceRule>;
  updateHabit(id: string, patch: Partial<Pick<Habit, "name" | "slot" | "order">>, clientMutationId?: string): Promise<Habit>;
  getHabits(): Promise<Habit[]>;
  createHabit(input: { name: string; slot: HabitSlot; order?: number; clientMutationId?: string }): Promise<Habit>;
  setHabitLog(input: { habitId: string; date: string; state: HabitState; causes?: string[]; clientMutationId?: string }): Promise<HabitLog>;
  createTask(input: { title: string; dueDate?: string | null; priority?: boolean; status?: TaskStatus; source?: string; clientMutationId?: string }): Promise<Task>;
  updateTask(id: string, patch: TaskPatch, clientMutationId?: string): Promise<Task>;
  deleteTask(id: string, clientMutationId?: string): Promise<{ id: string; deleted: true }>;
  saveReflection(date: string, reflection: Reflection, clientMutationId?: string): Promise<Reflection>;
  getWeeklyReflection(weekStart: string): Promise<WeeklyReflection | null>;
  saveWeeklyReflection(reflection: WeeklyReflection, clientMutationId?: string): Promise<WeeklyReflection>;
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
export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
/** “Every day”, “Every 2 days”, “Weekly · Mon, Thu”. */
export function describeRule(rule: Pick<RecurrenceRule, "frequency" | "interval" | "weekdays">): string {
  const every = rule.interval > 1 ? `Every ${rule.interval} ${rule.frequency === "daily" ? "days" : "weeks"}` : rule.frequency === "daily" ? "Every day" : "Weekly";
  return rule.frequency === "weekly" && rule.weekdays?.length ? `${every} · ${[...rule.weekdays].sort().map(d => WEEKDAY_SHORT[d]).join(", ")}` : every;
}
export const SLOT_LABEL: Record<HabitSlot, string> = { morning: "Morning", allday: "All day", evening: "Evening" };
