export type HabitState = "success" | "failure" | "not_applicable" | "unknown";
export type HabitLog = { state: HabitState; causes: string[] };
export type Habit = { order?: number; id: string; name: string; short: string; slot: "morning" | "allday" | "evening" };

export type TaskStatus = "open" | "completed" | "on_hold";
export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  dueDate: string | null;
  priority: boolean;
  source: string;
  priorityLevel?: "critical";
  recurrenceId?: string;
  completedOn: string | null;
};

export type Reflection = { answers: string[]; freeText: string };
export type Decision = Record<string, string>;

export type Snapshot = {
  tasks: Task[];
  habitLogs: Record<string, HabitLog>;
  reflections: Record<string, Reflection>;
  decision: Decision;
  decisionSavedAt: string | null;
};

export type Tab = "today" | "tasks" | "habits" | "reflection" | "insights";
export const TAB_OPTIONS: Array<{ value: Tab; label: string }> = [
  { value: "today", label: "Today" },
  { value: "tasks", label: "Tasks" },
  { value: "habits", label: "Habits" },
  { value: "reflection", label: "Reflection" },
  { value: "insights", label: "Insights" },
];
export function parseTab(value: string | null | undefined): Tab {
  return TAB_OPTIONS.some((option) => option.value === value) ? (value as Tab) : "today";
}
export type TaskFilter = "open" | "overdue" | "on_hold" | "completed";

export type RowStatus =
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string; retry?: () => void; reload?: () => void; signInHref?: string };

export type TextSaveStatus = "idle" | "saving" | "saved" | "error";

export type TaskDraft = { title: string; dueDate: string | null; status: TaskStatus; priority: boolean };
export type SheetState = {
  mode: "new" | "edit";
  taskId: string | null;
  draft: TaskDraft;
  saving: boolean;
  error: string | null;
};

export type Toast = { id: number; text: string; undo?: () => void; tone?: "default" | "error" };

export const HABIT_STATE_META: Record<HabitState, { label: string; symbol: string }> = {
  success: { label: "완료", symbol: "✓" },
  failure: { label: "실패", symbol: "✕" },
  not_applicable: { label: "해당 없음", symbol: "–" },
  unknown: { label: "미확인", symbol: "○" },
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = { open: "진행 중", completed: "완료", on_hold: "보류" };
