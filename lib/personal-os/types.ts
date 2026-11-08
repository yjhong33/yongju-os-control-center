export type HabitState = "success" | "failure" | "not_applicable" | "unknown";
export type HabitSlot = "morning" | "allday" | "evening";
export type TaskStatus = "open" | "completed" | "on_hold";
export type TaskRepeat = "none" | "daily" | "weekday";
export type Reflection = { answers: string[]; freeText: string };
export type HabitRepeat = "daily" | "weekday" | "weekly";
export type WeeklyReflection = { weekStart: string; goal: string; achievements: string; failures: string; nextActions: string; freeText: string };
export type Decision = {
  id: string;
  title: string;
  options: string;
  hard: string;
  gaveUp: string;
  criteria: string;
  process: string;
  learned: string;
  interpretation: string;
};
export type Habit = { id: string; name: string; description?: string | null; slot: HabitSlot; order: number; repeat?: HabitRepeat; active?: boolean; projectId?: string | null };
export type HabitLog = { state: Exclude<HabitState, "unknown">; causes: string[] };
export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  dueDate: string | null;
  priority: boolean;
  completedOn: string | null;
  source: string;
  createdAt: number;
  repeat: TaskRepeat;
  projectId: string | null;
  instanceDay?: string | null;
  recurrenceStartDate?: string | null;
  isScheduled?: boolean;
};
export type Snapshot = {
  source: "demo" | "persistent";
  habits: Habit[];
  habitLogs: Record<string, HabitLog>;
  tasks: Task[];
  reflections: Record<string, Reflection>;
  decisions: Decision[];
  weeklyReflections?: Record<string, WeeklyReflection>;
};
export type PersonalOsContext = { goal: { id: string; title: string; description: string | null } | null; project: { id: string; title: string; description: string | null; status: string } | null; projects: Array<{ id: string; title: string; goalId: string | null; goalTitle: string | null; status: string }> };
export type TaskInput = Pick<Task, "title"> & Partial<Pick<Task, "status" | "dueDate" | "priority" | "source" | "repeat" | "projectId">>;
export type TaskPatch = Partial<Pick<Task, "title" | "status" | "dueDate" | "priority" | "source" | "repeat" | "projectId">>;

export interface PersonalOsAdapter {
  readonly mode: "demo" | "persistent";
  getInitialSnapshot(): Snapshot;
  getSnapshot(date?: string): Promise<Snapshot>;
  getContext(): Promise<PersonalOsContext>;
  setHabitLog(input: { habitId: string; date: string; state: HabitState; causes?: string[]; clientMutationId?: string }): Promise<HabitLog | { state: "unknown"; causes: [] }>;
  createTask(input: TaskInput & { clientMutationId?: string }): Promise<Task>;
  updateTask(id: string, patch: TaskPatch, clientMutationId?: string): Promise<Task>;
  deleteTask(id: string, clientMutationId?: string): Promise<{ id: string; deleted: true }>;
  saveReflection(date: string, value: Reflection, clientMutationId?: string): Promise<Reflection>;
  saveDecision(id: string, patch: Partial<Omit<Decision, "id">>, clientMutationId?: string): Promise<Decision>;
  linkProject(projectId: string | null, clientMutationId: string): Promise<void>;
  setTaskInstance(id: string, date: string, status: TaskStatus, clientMutationId: string): Promise<void>;
  createHabit(input: Pick<Habit, "name" | "slot"> & Partial<Pick<Habit, "description" | "repeat" | "projectId">>, clientMutationId: string): Promise<Habit>;
  updateHabit(id: string, patch: Partial<Pick<Habit, "name" | "description" | "slot" | "repeat" | "active" | "projectId">>, clientMutationId: string): Promise<Habit>;
  saveWeeklyReflection(value: WeeklyReflection, clientMutationId: string): Promise<WeeklyReflection>;
}
