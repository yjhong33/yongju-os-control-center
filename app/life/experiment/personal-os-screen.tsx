"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ChevronLeft, ChevronRight, Plus, RefreshCw, Sparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import MobileNav from "@/app/components/mobile-nav";
import { addCalendarDays, experimentDay, isIsoDate, kstDateKey, modeForDate, type TodayMode } from "@/lib/personal-os/kst";
import { habitMetrics, successStreak } from "@/lib/personal-os/metrics";
import { createPersonalOsApiAdapter } from "@/lib/personal-os/api-adapter";
import type { Decision, Habit, HabitState, PersonalOsAdapter, PersonalOsContext, Reflection, Snapshot, Task, TaskInput, TaskPatch, WeeklyReflection } from "@/lib/personal-os/types";
import { DateBar, HabitEditor, HabitRecordCard, HabitRow, HabitStateSheet, SectionTabs, StateLegend, TaskRow, TaskSheet, Toast, type SectionId, type TaskDraft } from "./parts";

const DRAFT_KEY = "personal-os-v2-reflection-draft";
const REFLECTION_QUESTIONS = ["오늘 앞으로 나아갔는가?", "오늘 무엇을 느꼈는가?", "무엇이 불편했는가?", "무엇을 회피했는가?", "무엇을 실패했고 이유는 무엇인가?", "내일 무엇을 바꿀 것인가?"];
const DECISION_FIELDS: Array<{ key: keyof Omit<Decision, "id" | "title" | "interpretation">; label: string; placeholder: string }> = [
  { key: "options", label: "선택지", placeholder: "검토한 선택지를 직접 적어 주세요." },
  { key: "hard", label: "결정이 어려웠던 이유", placeholder: "무엇이 망설이게 했나요?" },
  { key: "gaveUp", label: "포기한 것", placeholder: "선택하면서 내려놓은 것은 무엇인가요?" },
  { key: "criteria", label: "중요한 판단 기준", placeholder: "어떤 기준으로 결정했나요?" },
  { key: "process", label: "실행 과정", placeholder: "결정 후 실제로 한 일을 기록해 주세요." },
  { key: "learned", label: "현재까지의 배움", placeholder: "현재까지 알게 된 점을 기록해 주세요." },
];
const clone = <T,>(value: T): T => structuredClone(value);
const logKey = (habit: string, date: string) => `${habit}:${date}`;
const blankReflection = (): Reflection => ({ answers: REFLECTION_QUESTIONS.map(() => ""), freeText: "" });
const STATE_LABEL = (state: HabitState) => state === "success" ? "완료" : state === "failure" ? "실패" : state === "not_applicable" ? "해당 없음" : "미확인";
const messageForError = (error: unknown) => error instanceof Error ? error.message : "반영하지 못했습니다. 다시 시도해 주세요.";

function readDrafts(): Record<string, Reflection> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const value = raw ? JSON.parse(raw) as unknown : {};
    return value && typeof value === "object" ? value as Record<string, Reflection> : {};
  } catch { return {}; }
}

export default function PersonalOsScreen({ today: serverToday, initialNow, initialDate, initialSection = "today" }: { today: string; initialNow: number; initialDate?: string; initialSection?: SectionId }) {
  const today = isIsoDate(serverToday) ? serverToday : kstDateKey();
  const reducedMotion = useReducedMotion();
  const [adapter] = useState<PersonalOsAdapter>(() => createPersonalOsApiAdapter());
  const [snapshot, setSnapshot] = useState<Snapshot>(() => adapter.getInitialSnapshot());
  const [lifeContext, setLifeContext] = useState<PersonalOsContext>({ goal: null, project: null, projects: [] });
  const [section, setSection] = useState<SectionId>(initialSection);
  const [date, setDate] = useState(isIsoDate(initialDate) ? initialDate! : today);
  const [modeOverride, setModeOverride] = useState<TodayMode | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(true);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [reflectionView, setReflectionView] = useState<"daily" | "decision">("daily");
  const [decisionOpen, setDecisionOpen] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(initialNow);
  const [savedReflections, setSavedReflections] = useState<Record<string, Reflection>>({});
  const [drafts, setDrafts] = useState<Record<string, Reflection>>({});
  const [draftsHydrated, setDraftsHydrated] = useState(false);
  const [reflectionSteps, setReflectionSteps] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const [taskSheet, setTaskSheet] = useState<{ open: boolean; task?: Task; prefill?: Partial<TaskInput>; dirty?: boolean }>({ open: false });
  const [habitSheet, setHabitSheet] = useState<{ open: boolean; habit: Habit | null }>({ open: false, habit: null });
  const [taskFilter, setTaskFilter] = useState<"open" | "on_hold" | "completed">("open");
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [insightWindow, setInsightWindow] = useState<7 | 30>(7);
  const [weeklySaving, setWeeklySaving] = useState(false);
  const [weeklyError, setWeeklyError] = useState("");
  const [mutationIds, setMutationIds] = useState<Record<string, string>>({});
  const mutationFor = (key: string) => {
    const found = mutationIds[key];
    if (found) return found;
    const id = crypto.randomUUID(); setMutationIds((current) => current[key] ? current : { ...current, [key]: id }); return id;
  };
  const clearMutation = (key: string) => setMutationIds((current) => { const next = { ...current }; delete next[key]; return next; });

  const reflection = savedReflections[date] ?? drafts[date] ?? blankReflection();
  const reflectionStep = reflectionSteps[date] ?? 0;
  const setReflectionStep = (next: number | ((value: number) => number)) => setReflectionSteps((current) => ({ ...current, [date]: typeof next === "function" ? next(current[date] ?? 0) : next }));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDrafts(readDrafts());
      setDraftsHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!draftsHydrated) return;
    try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch { /* draft remains in memory */ }
  }, [drafts, draftsHydrated]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeMode = modeForDate(date, today, now, modeOverride);
  const dayInfo = experimentDay(date);
  const dayText = dayInfo.phase === "active" ? `Day ${dayInfo.dayN}/30` : dayInfo.phase === "before" ? `시작까지 ${dayInfo.daysUntil}일` : "30일 실험 종료";
  const selectedLog = useCallback((habit: string, forDate = date): { state: HabitState; causes: string[] } => {
    const entry = snapshot.habitLogs[logKey(habit, forDate)];
    return entry ?? { state: "unknown" as const, causes: [] as string[] };
  }, [date, snapshot.habitLogs]);

  const refreshSnapshot = useCallback(async (forDate = date) => {
    const next = await adapter.getSnapshot(forDate);
    setSnapshot(next);
    setSavedReflections(next.reflections);
    setLifeContext(await adapter.getContext());
    setSnapshotError(null);
    return next;
  }, [adapter, date]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const next = await adapter.getSnapshot(date);
        const context = await adapter.getContext();
        if (!active) return;
        setSnapshot(next); setSavedReflections(next.reflections); setLifeContext(context); setSnapshotError(null);
      } catch (error) { if (active) setSnapshotError(messageForError(error)); }
      finally { if (active) setSnapshotLoading(false); }
    })();
    return () => { active = false; };
  }, [adapter, date]);

  const savedLabel = adapter.mode === "persistent" ? "저장됨" : "반영됨 · Demo";
  const setSavingFor = (key: string, value: boolean) => setSaving((current) => ({ ...current, [key]: value }));
  const setErrorFor = (key: string, error?: string) => setErrors((current) => { const next = { ...current }; if (error) next[key] = error; else delete next[key]; return next; });

  const changeSection = (next: SectionId) => {
    setSection(next);
    const url = new URL(window.location.href);
    url.searchParams.set("pt", next);
    if (date === today) url.searchParams.delete("date"); else url.searchParams.set("date", date);
    window.history.replaceState(null, "", url);
  };

  const changeDate = (next: string) => {
    if (!isIsoDate(next) || next < "2026-11-06" || next > "2026-12-05") return;
    setModeOverride(null);
    setDate(next);
    const url = new URL(window.location.href);
    url.searchParams.set("pt", section);
    if (next === today) url.searchParams.delete("date"); else url.searchParams.set("date", next);
    window.history.pushState(null, "", url);
  };

  const saveHabit = async (habitId: string, state: HabitState, causes: string[] = [], forDate = date, withUndo = true) => {
    const key = logKey(habitId, forDate), previous = clone(snapshot);
    const optimistic = clone(snapshot);
    if (state === "unknown") delete optimistic.habitLogs[key];
    else optimistic.habitLogs[key] = { state, causes: state === "failure" ? [...causes] : [] };
    setSnapshot(optimistic); setSavingFor(key, true); setErrorFor(key);
    try {
      await adapter.setHabitLog({ habitId, date: forDate, state, causes, clientMutationId: mutationFor(key) });
      clearMutation(key);
      await refreshSnapshot(); setToast({ message: withUndo ? savedLabel : "실행을 취소했습니다", undo: withUndo ? () => { const prior = previous.habitLogs[key]; void saveHabit(habitId, prior?.state ?? "unknown", prior?.causes ?? [], forDate, false); } : undefined });
    } catch (error) {
      setSnapshot(previous); setErrorFor(key, messageForError(error));
    } finally { setSavingFor(key, false); }
  };

  const toggleHabit = (habit: Habit) => saveHabit(habit.id, selectedLog(habit.id).state === "success" ? "unknown" : "success");

  const saveTask = async (draft: TaskDraft) => {
    const previous = clone(snapshot), key = draft.id ?? "new-task", mutationId = mutationFor(key);
    setSavingFor(key, true); setErrorFor(key);
    const optimistic = clone(snapshot);
    if (draft.id) optimistic.tasks = optimistic.tasks.map((task) => task.id === draft.id ? { ...task, title: draft.title, dueDate: draft.dueDate ?? null, priority: Boolean(draft.priority), status: draft.status ?? task.status, repeat: draft.repeat ?? task.repeat } : task);
    else optimistic.tasks.unshift({ id: `pending-${mutationId}`, title: draft.title, dueDate: draft.dueDate ?? null, priority: Boolean(draft.priority), status: draft.status ?? "open", completedOn: null, source: draft.source ?? "30-day experiment", createdAt: now, repeat: draft.repeat ?? "none", projectId: lifeContext.project?.id ?? null });
    setSnapshot(optimistic);
    try {
      if (draft.id) {
        const existing = snapshot.tasks.find((task) => task.id === draft.id);
        const recurring = (draft.repeat ?? existing?.repeat ?? "none") !== "none";
        if (recurring) {
          const definitionPatch: TaskPatch = { ...draft };
          delete definitionPatch.status;
          await adapter.updateTask(draft.id, definitionPatch, mutationId);
          if (draft.status !== undefined && draft.status !== existing?.status) await adapter.setTaskInstance(draft.id, date, draft.status, crypto.randomUUID());
        } else await adapter.updateTask(draft.id, draft as TaskPatch, mutationId);
      }
      else await adapter.createTask({ ...draft, projectId: lifeContext.project?.id ?? null, clientMutationId: mutationId });
      clearMutation(key);
      await refreshSnapshot(); setTaskSheet({ open: false }); if (!draft.id && draft.source === "빠른 추가") setQuickTaskTitle(""); setToast({ message: savedLabel });
    } catch (error) { setSnapshot(previous); setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const toggleTask = async (task: Task) => {
    const previous = clone(snapshot), key = task.id, nextStatus = task.status === "completed" ? "open" : "completed";
    const optimistic = clone(snapshot);
    optimistic.tasks = optimistic.tasks.map((item) => item.id === task.id ? { ...item, status: nextStatus, completedOn: nextStatus === "completed" ? date : null } : item);
    setSnapshot(optimistic); setSavingFor(key, true); setErrorFor(key);
    try {
      if (task.repeat !== "none") await adapter.setTaskInstance(task.id, date, nextStatus, mutationFor(`task-instance:${task.id}:${date}`));
      else await adapter.updateTask(task.id, { status: nextStatus }, mutationFor(`task:${task.id}`));
      clearMutation(task.repeat !== "none" ? `task-instance:${task.id}:${date}` : `task:${task.id}`); await refreshSnapshot(date);
      setToast({ message: savedLabel, undo: () => { void updateTaskStatus(task.id, task.status); } });
    } catch (error) { setSnapshot(previous); setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const updateTaskStatus = async (id: string, status: Task["status"]) => {
    const task = snapshot.tasks.find((item) => item.id === id);
    try { if (task?.repeat !== "none") await adapter.setTaskInstance(id, date, status, mutationFor(`task-instance:${id}:${date}`)); else await adapter.updateTask(id, { status }, mutationFor(`task:${id}`)); clearMutation(task?.repeat !== "none" ? `task-instance:${id}:${date}` : `task:${id}`); await refreshSnapshot(date); setToast({ message: "실행을 취소했습니다" }); }
    catch (error) { setErrorFor(id, messageForError(error)); }
  };

  const saveHabitDefinition = async (value: { id?: string; name: string; description: string; slot: Habit["slot"]; repeat: NonNullable<Habit["repeat"]>; projectId: string | null }) => {
    const mutationId = crypto.randomUUID();
    try {
      if (value.id) await adapter.updateHabit(value.id, value, mutationId);
      else await adapter.createHabit(value, mutationId);
      await refreshSnapshot(); setToast({ message: savedLabel });
    } catch (error) { setSnapshotError(messageForError(error)); }
  };

  const deactivateHabit = async (habit: Habit) => {
    if (!window.confirm(`“${habit.name}” 습관을 비활성화할까요? 기존 기록은 보존됩니다.`)) return;
    try { await adapter.updateHabit(habit.id, { active: false }, crypto.randomUUID()); await refreshSnapshot(); setToast({ message: "습관을 비활성화했습니다. 기록은 보존됩니다." }); }
    catch (error) { setSnapshotError(messageForError(error)); }
  };

  const saveWeeklyReflection = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekStart = addCalendarDays(date, -((day + 6) % 7));
    const reflection: WeeklyReflection = { weekStart, goal: String(values.goal ?? ""), achievements: String(values.achievements ?? ""), failures: String(values.failures ?? ""), nextActions: String(values.nextActions ?? ""), freeText: String(values.freeText ?? "") };
    setWeeklySaving(true); setWeeklyError("");
    try { await adapter.saveWeeklyReflection(reflection, crypto.randomUUID()); await refreshSnapshot(); setToast({ message: savedLabel }); }
    catch (error) { setWeeklyError(messageForError(error)); }
    finally { setWeeklySaving(false); }
  };

  const deleteTask = async (task: Task) => {
    const previous = clone(snapshot);
    setSnapshot((current) => ({ ...current, tasks: current.tasks.filter((item) => item.id !== task.id) })); setSavingFor(task.id, true);
    try {
      await adapter.deleteTask(task.id, mutationFor(`delete:${task.id}`)); clearMutation(`delete:${task.id}`); await refreshSnapshot(); setTaskSheet({ open: false });
      setToast({ message: "과제를 삭제했습니다", undo: () => { void adapter.createTask({ title: task.title, dueDate: task.dueDate, priority: task.priority, status: task.status, source: task.source, clientMutationId: crypto.randomUUID() }).then(() => refreshSnapshot()); } });
    } catch (error) { setSnapshot(previous); setErrorFor(task.id, messageForError(error)); }
    finally { setSavingFor(task.id, false); }
  };

  const setReflectionField = (field: "answer" | "freeText", value: string, index = reflectionStep) => {
    if (date > today) return;
    const next = clone(reflection);
    if (field === "answer") next.answers[index] = value; else next.freeText = value;
    setDrafts((current) => ({ ...current, [date]: next }));
  };

  const saveReflection = async () => {
    const previous = savedReflections[date], key = `reflection:${date}`;
    setSavingFor(key, true); setErrorFor(key);
    try {
      const result = await adapter.saveReflection(date, reflection, mutationFor(key)); clearMutation(key);
      setSavedReflections((current) => ({ ...current, [date]: result }));
      setDrafts((current) => { const next = { ...current }; delete next[date]; return next; });
      setToast({ message: savedLabel, undo: () => { if (previous) void adapter.saveReflection(date, previous, crypto.randomUUID()); setSavedReflections((current) => ({ ...current, ...(previous ? { [date]: previous } : {}) })); setDrafts((current) => ({ ...current, [date]: reflection })); } });
    } catch (error) { setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const addTomorrowTask = () => {
    const idea = reflection.answers[5]?.trim();
    if (idea) void saveTask({ title: idea, dueDate: addCalendarDays(date, 1), source: "회고에서 추가" });
  };

  const saveDecisionField = async (id: string, field: keyof Decision, value: string) => {
    const key = `decision:${id}:${field}`; setSavingFor(key, true); setErrorFor(key);
    try {
      const saved = await adapter.saveDecision(id, { [field]: value } as Partial<Omit<Decision, "id">>, mutationFor(key)); clearMutation(key);
      setSnapshot((current) => ({ ...current, decisions: current.decisions.map((item) => item.id === id ? saved : item) })); setToast({ message: savedLabel });
    } catch (error) { setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const displayDate = useMemo(() => new Date(`${date}T00:00:00.000Z`).toLocaleDateString("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "long" }), [date]);
  const priorityTask = snapshot.tasks.find((task) => task.priority && task.status === "open");
  const todayTasks = snapshot.tasks.filter((task) => task.status === "completed" ? task.completedOn === date : task.status === "open" && (task.isScheduled && task.repeat !== "none" || task.priority || task.dueDate !== null && task.dueDate <= date));
  const filteredTasks = snapshot.tasks.filter((task) => task.status === taskFilter);
  const tasksOverdue = filteredTasks.filter((task) => task.status === "open" && task.dueDate !== null && task.dueDate < today);
  const tasksToday = filteredTasks.filter((task) => task.status === "open" && task.dueDate === today);
  const tasksUpcoming = filteredTasks.filter((task) => task.status === "open" && (task.dueDate === null || task.dueDate > today));

  const renderHabitRows = (habits = snapshot.habits) => <div className="divide-y divide-white/8">{habits.map((habit) => <HabitRow key={habit.id} habit={habit} date={date} value={selectedLog(habit.id)} saving={Boolean(saving[logKey(habit.id, date)])} error={errors[logKey(habit.id, date)]} disabled={date > today} onOneTap={() => toggleHabit(habit)} onOpen={() => setHabitSheet({ open: true, habit })} onRetry={() => void saveHabit(habit.id, selectedLog(habit.id).state, selectedLog(habit.id).causes)} />)}</div>;
  const renderTaskRows = (tasks: Task[]) => tasks.length ? <div className="divide-y divide-white/8">{tasks.map((task) => <TaskRow key={task.id} task={task} today={today} saving={Boolean(saving[task.id])} error={errors[task.id]} onToggle={() => void toggleTask(task)} onEdit={() => setTaskSheet({ open: true, task })} onRetry={() => void toggleTask(task)} />)}</div> : <p className="rounded-2xl border border-dashed border-white/15 p-5 text-sm text-muted-foreground">이 그룹에 과제가 없습니다.</p>;

  const recentDates = (length: number, end = date) => Array.from({ length }, (_, index) => addCalendarDays(end, index - length + 1));
  const allLogsForMetric = Object.fromEntries(snapshot.habits.map((habit) => [habit.id, Object.fromEntries(recentDates(30).map((day) => [day, snapshot.habitLogs[logKey(habit.id, day)]?.state ?? "unknown"]))]));
  const activeDates = recentDates(insightWindow);
  const metrics = snapshot.habits.map((habit) => ({ habit, metric: habitMetrics(allLogsForMetric, habit.id, activeDates, insightWindow) }));
  const readinessTarget = insightWindow === 7 ? 3 : 10;
  const minimumRecordedDays = metrics.length ? Math.min(...metrics.map(({ metric }) => metric.recordedDays)) : 0;
  const readyMetrics = metrics.filter(({ metric }) => metric.ready && metric.successRate !== null && metric.recordRate !== null);
  const averageSuccess = readyMetrics.length ? readyMetrics.reduce((sum, { metric }) => sum + (metric.successRate ?? 0), 0) / readyMetrics.length : null;
  const averageRecord = readyMetrics.length ? readyMetrics.reduce((sum, { metric }) => sum + (metric.recordRate ?? 0), 0) / readyMetrics.length : null;
  const countedTasks = snapshot.tasks.filter((task) => task.status !== "on_hold");
  const completedTasks = countedTasks.filter((task) => task.status === "completed").length;
  const taskCompletionRate = countedTasks.length ? completedTasks / countedTasks.length : null;
  const causes = Object.values(snapshot.habitLogs).flatMap((value) => value.causes).reduce<Record<string, number>>((counts, cause) => { counts[cause] = (counts[cause] ?? 0) + 1; return counts; }, {});
  const todayHabitCount = snapshot.habits.filter((habit) => selectedLog(habit.id).state === "success").length;
  const todayTaskCount = snapshot.tasks.filter((task) => task.status === "completed" && task.completedOn === date).length;
  const todayTaskTotal = snapshot.tasks.filter((task) => task.status !== "on_hold").length;
  const weeklyReviewDates = recentDates(7);
  const weeklyStart = addCalendarDays(date, -( (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 ));
  const weeklyRecord = snapshot.weeklyReflections?.[weeklyStart];
  const weeklyReflectionDays = weeklyReviewDates.filter((day) => Boolean(savedReflections[day])).length;
  const linkedTasks = snapshot.tasks.filter((task) => task.projectId && task.projectId === lifeContext.project?.id);
  const modeAction = activeMode === "morning"
    ? priorityTask ? <Button type="button" onClick={() => void toggleTask(priorityTask)} className="min-h-12">최우선 할 일 완료</Button> : <Button type="button" onClick={() => setTaskSheet({ open: true, prefill: { priority: true } })} className="min-h-12">최우선 할 일 정하기</Button>
    : <Button type="button" onClick={() => changeSection("reflection")} className="min-h-12">{drafts[date] ? `회고 이어 쓰기 · ${reflection.answers.filter(Boolean).length}/6` : "회고 시작 · 3분"}</Button>;

  return <main data-pos-theme="dark" className="pos-screen min-h-screen bg-[#07101f] pb-24 text-slate-100">
    <div className="mx-auto max-w-5xl px-4 pb-12 pt-4 sm:px-7 lg:px-10">
      <header className="sticky top-0 z-30 -mx-4 mb-3 flex min-h-[60px] flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#07101f]/90 px-4 py-2 backdrop-blur-xl sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/life" aria-label="나의 삶으로 돌아가기" className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"><ArrowLeft size={18} /></Link>
          <div className="min-w-0"><h1 className="truncate text-lg font-semibold sm:text-xl">첫 30일 실험</h1><p className="truncate text-sm text-muted-foreground">10년 계획 · {dayText} 진행 중</p></div>
        </div>
        <div className="flex items-center gap-2"><span role="status" className={`rounded-full border px-3 py-1 text-xs ${snapshotError ? "border-rose-300/25 bg-rose-300/10 text-rose-100" : "border-emerald-300/25 bg-emerald-300/10 text-emerald-100"}`}>{snapshotLoading ? "불러오는 중" : snapshotError ? "연결 오류" : "D1 저장"}</span><Button type="button" variant="ghost" aria-label="기록 새로고침" onClick={() => { setSnapshotLoading(true); void refreshSnapshot().catch((error) => setSnapshotError(messageForError(error))).finally(() => setSnapshotLoading(false)); }} className="size-11 p-0"><RefreshCw aria-hidden="true" /></Button></div>
      </header>
      <div aria-label="실험 진행률" className="-mx-4 mb-3 h-[3px] bg-white/10 sm:-mx-7 lg:-mx-10"><div className="h-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, ((dayInfo.dayN ?? (date < "2026-11-06" ? 0 : 30)) / 30) * 100))}%` }} /></div>
      {(["today", "habits", "reflection"] as SectionId[]).includes(section) && <DateBar date={date} today={today} dayLabel={dayText} onChange={changeDate} startDate="2026-11-06" endDate="2026-12-05" />}
      <div className="mt-3"><SectionTabs active={section} onSelect={changeSection} /></div>
      {date !== today && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-sm text-amber-100"><span>지난 날짜 기록을 수정하는 중입니다.</span><button type="button" onClick={() => changeDate(today)} className="min-h-11 px-2 font-semibold underline underline-offset-4">오늘로 이동</button></div>}
      {snapshotLoading && <p role="status" className="mt-3 rounded-xl border border-white/10 bg-card px-3 py-2 text-sm text-muted-foreground">기록을 불러오는 중…</p>}
      {snapshotError && <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300/25 bg-rose-300/10 px-3 py-2 text-sm text-rose-100"><span>{snapshotError}</span><Button type="button" variant="outline" className="min-h-11" onClick={() => { setSnapshotLoading(true); void refreshSnapshot().catch((error) => setSnapshotError(messageForError(error))).finally(() => setSnapshotLoading(false)); }}>다시 시도</Button></div>}
      {snapshot.source === "persistent" && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-card px-3 py-2"><span className="text-sm text-muted-foreground">10년 목표 · {lifeContext.goal?.title ?? "연결된 목표 없음"}</span><label className="sr-only" htmlFor="personal-os-project-link">연결된 30일 프로젝트</label><select id="personal-os-project-link" value={lifeContext.project?.id ?? ""} disabled={snapshotLoading || lifeContext.projects.length === 0} onChange={async (event) => { const projectId = event.target.value || null; const key = "experiment-project-link"; setSavingFor(key, true); setErrorFor(key); try { await adapter.linkProject(projectId, mutationFor(key)); clearMutation(key); await refreshSnapshot(); setToast({ message: "프로젝트 연결을 저장했습니다" }); } catch (error) { setErrorFor(key, messageForError(error)); } finally { setSavingFor(key, false); } }} className="min-h-11 min-w-0 max-w-full flex-1 rounded-lg border border-white/10 bg-background px-2 text-sm"><option value="">30일 프로젝트 연결</option>{lifeContext.projects.map((project) => <option key={project.id} value={project.id}>{project.title}{project.goalTitle ? ` · ${project.goalTitle}` : ""}</option>)}</select>{lifeContext.projects.length === 0 && <Link href="/life" className="min-h-11 inline-flex items-center text-sm text-primary underline underline-offset-4">Life에서 프로젝트 만들기</Link>}{lifeContext.project && <span className="text-xs text-muted-foreground">{lifeContext.project.status}</span>}{errors["experiment-project-link"] && <p role="alert" className="basis-full text-sm text-rose-200">{errors["experiment-project-link"]}</p>}</div>}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={section} initial={reducedMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -3 }} transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }} className="mt-4 space-y-4">
          {section === "today" && <>
            <Panel title="오늘의 초점" subtitle={`${displayDate} · ${activeMode === "morning" ? "아침 모드" : "저녁 모드"}`} icon={<Sparkles size={17} />} action={<div className="flex items-center gap-1" role="group" aria-label="화면 모드"><button type="button" aria-pressed={activeMode === "morning"} onClick={() => setModeOverride("morning")} className="min-h-11 rounded-xl border border-white/10 px-3 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">아침</button><button type="button" aria-pressed={activeMode === "evening"} onClick={() => setModeOverride("evening")} className="min-h-11 rounded-xl border border-white/10 px-3 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">저녁</button><button type="button" onClick={() => setModeOverride(null)} aria-label="시간 기준 자동 전환" className="min-h-11 rounded-xl px-2 text-xs text-muted-foreground">자동</button></div>}>
              <div className="mb-4"><div className="flex flex-wrap items-end justify-between gap-3"><p className="text-[32px] font-bold tabular-nums">{dayInfo.phase === "active" ? `Day ${dayInfo.dayN} / 30` : dayText}</p><p className="text-sm text-muted-foreground">습관 {todayHabitCount}/{snapshot.habits.length} · 할 일 {todayTaskCount}/{todayTaskTotal}</p></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" aria-label="오늘 진행률"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(((todayHabitCount + todayTaskCount) / Math.max(1, snapshot.habits.length + todayTaskTotal)) * 100)}%` }} /></div></div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4"><div className="min-w-0"><p className="text-sm text-muted-foreground">{activeMode === "morning" ? "최우선 할 일" : "오늘의 회고"}</p><p className="mt-1 break-words font-semibold">{activeMode === "morning" ? priorityTask?.title ?? "오늘의 초점을 정해 보세요." : drafts[date] ? "기록하던 회고가 있어요." : "오늘을 정리하고 내일을 준비해요."}</p></div>{modeAction}</div>
            </Panel>
            {activeMode === "morning" ? <>
              <Panel title="아침 습관" subtitle="기상과 하루 시작 루틴" action={<StateLegend />}>{renderHabitRows(snapshot.habits.filter((habit) => habit.slot === "morning"))}</Panel>
              <Panel title="오늘의 할 일" subtitle="기한이 지난 과제도 완료 전까지 열린 상태로 둡니다." action={<Button type="button" variant="ghost" className="min-h-11" onClick={() => setTaskSheet({ open: true })}><Plus size={16} /> 추가</Button>}>{renderTaskRows(todayTasks)}</Panel>
              <Panel title="종일 · 저녁 습관" subtitle="하루 중 확인할 습관" action={<StateLegend />}>{renderHabitRows(snapshot.habits.filter((habit) => habit.slot !== "morning"))}</Panel>
            </> : <>
              <Panel title="남은 습관" subtitle="아직 미확인인 항목" action={<StateLegend />}>{renderHabitRows(snapshot.habits.filter((habit) => selectedLog(habit.id).state === "unknown"))}</Panel>
              <Panel title="기록한 습관" subtitle="완료·실패·해당 없음으로 기록한 항목" action={<StateLegend />}>{renderHabitRows(snapshot.habits.filter((habit) => selectedLog(habit.id).state !== "unknown"))}</Panel>
              <Panel title="오늘의 할 일" subtitle="기한이 지난 과제도 완료 전까지 열린 상태로 둡니다." action={<Button type="button" variant="ghost" className="min-h-11" onClick={() => setTaskSheet({ open: true })}><Plus size={16} /> 추가</Button>}>{renderTaskRows(todayTasks)}</Panel>
            </>}
          </>}

          {section === "tasks" && <Panel title="할 일" subtitle="완료, 보류, 기한, 최우선 상태를 직접 관리합니다." action={<Button type="button" variant="outline" className="min-h-11" onClick={() => setTaskSheet({ open: true })}><Plus size={16} /> 기한·반복을 정해서 추가</Button>}>
            <form className="mb-4 flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); if (quickTaskTitle.trim()) { setTaskFilter("open"); void saveTask({ title: quickTaskTitle.trim(), dueDate: today, source: "빠른 추가", repeat: "none" }); } }}><label className="sr-only" htmlFor="quick-task-title">오늘 할 일 빠른 추가</label><input id="quick-task-title" value={quickTaskTitle} onChange={(event) => setQuickTaskTitle(event.target.value)} placeholder="오늘 할 일 빠르게 추가" maxLength={160} className="min-h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-background px-3 text-base" /><Button type="submit" disabled={!quickTaskTitle.trim()} className="min-h-12">추가</Button></form>
            <div className="mb-4 grid grid-cols-3 gap-2" role="group" aria-label="과제 상태">
              {([["open", "진행 중"], ["on_hold", "보류"], ["completed", "완료"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={taskFilter === value} onClick={() => setTaskFilter(value)} className="min-h-11 rounded-xl border border-white/10 px-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">{label}<span className="ml-1 text-xs text-muted-foreground">{snapshot.tasks.filter((task) => task.status === value).length}</span></button>)}
            </div>
            {taskFilter === "open" ? <div className="space-y-4">
              <section aria-labelledby="tasks-overdue"><h3 id="tasks-overdue" className="mb-2 font-semibold">기한 초과</h3>{renderTaskRows(tasksOverdue)}</section>
              <section aria-labelledby="tasks-today"><h3 id="tasks-today" className="mb-2 font-semibold">오늘</h3>{renderTaskRows(tasksToday)}</section>
              <section aria-labelledby="tasks-upcoming"><h3 id="tasks-upcoming" className="mb-2 font-semibold">예정</h3>{renderTaskRows(tasksUpcoming)}</section>
            </div> : renderTaskRows(filteredTasks)}
          </Panel>}

          {section === "habits" && <Panel title="습관" subtitle="미확인은 실패가 아니에요. 날짜를 선택해 지난 기록을 수정할 수 있습니다. 비활성화해도 기존 기록은 보존됩니다." action={<StateLegend />}>
            <HabitEditor projects={lifeContext.projects} onSave={(value) => void saveHabitDefinition(value)} />
            <div className="space-y-3">{snapshot.habits.map((habit) => <HabitRecordCard key={habit.id} habit={habit} date={date} value={selectedLog(habit.id)} streak={successStreak(allLogsForMetric, habit.id, recentDates(30))} week={recentDates(7).map((day) => ({ date: day, state: selectedLog(habit.id, day).state, disabled: day > today || day < "2026-11-06" }))} saving={Boolean(saving[logKey(habit.id, date)])} error={errors[logKey(habit.id, date)]} futureDisabled={date > today} onChooseDate={changeDate} onState={(state) => void saveHabit(habit.id, state, state === "failure" ? selectedLog(habit.id).causes : [])} onCause={(cause) => { const current = selectedLog(habit.id); const next = current.causes.includes(cause) ? current.causes.filter((item) => item !== cause) : [...current.causes, cause]; void saveHabit(habit.id, "failure", next); }} onRetry={() => void saveHabit(habit.id, selectedLog(habit.id).state, selectedLog(habit.id).causes)}><HabitEditor habit={habit} projects={lifeContext.projects} onSave={(value) => void saveHabitDefinition(value)} onDeactivate={() => void deactivateHabit(habit)} /></HabitRecordCard>)}</div>
          </Panel>}

          {section === "reflection" && <>
            <div role="group" aria-label="회고 유형" className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-card p-1"><button type="button" aria-pressed={reflectionView === "daily"} onClick={() => setReflectionView("daily")} className="min-h-11 rounded-xl px-3 aria-pressed:bg-primary/10 aria-pressed:text-primary">오늘의 회고</button><button type="button" aria-pressed={reflectionView === "decision"} onClick={() => setReflectionView("decision")} className="min-h-11 rounded-xl px-3 aria-pressed:bg-primary/10 aria-pressed:text-primary">결정 기록</button></div>
            {reflectionView === "daily" && <>
            {date > today && <p className="rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-sm text-amber-100">미래 날짜에서는 회고를 입력할 수 없습니다.</p>}
            <Panel title={`일일 회고 · ${displayDate}`} subtitle="질문마다 한 단계씩 기록합니다. 초안은 이 기기에 보관됩니다." action={<span role="status" className="text-xs text-muted-foreground">{savedReflections[date] ? "저장됨" : drafts[date] ? "기기 초안" : "초안 없음"}</span>}>
              <div className="space-y-5">
                <div role="progressbar" aria-label="회고 진행" aria-valuemin={1} aria-valuemax={7} aria-valuenow={reflectionStep + 1} className="grid grid-cols-7 gap-1.5">{Array.from({ length: 7 }, (_, index) => <span key={index} className={`h-2 rounded-full ${index <= reflectionStep ? "bg-primary" : "bg-white/15"}`} />)}</div>
                {reflectionStep < 6 ? <>
                  <div className="text-sm text-muted-foreground">질문 {reflectionStep + 1}/6</div>
                  <label className="block"><span className="text-base font-semibold">{reflectionStep + 1}. {REFLECTION_QUESTIONS[reflectionStep]}</span><textarea disabled={date > today} value={reflection.answers[reflectionStep] ?? ""} onChange={(event) => setReflectionField("answer", event.target.value)} rows={5} className="mt-2 min-h-36 w-full rounded-2xl border border-white/15 bg-background p-3 text-base leading-6 disabled:opacity-50" placeholder="떠오르는 내용을 적어 보세요." /></label>
                  <div className="flex flex-wrap justify-between gap-2"><Button type="button" variant="outline" disabled={reflectionStep === 0} onClick={() => setReflectionStep((value) => Math.max(0, value - 1))} className="min-h-11"><ChevronLeft size={16} /> 이전</Button><div className="flex gap-2">{!reflection.answers[reflectionStep]?.trim() && <Button type="button" variant="ghost" onClick={() => setReflectionStep((value) => Math.min(6, value + 1))} className="min-h-11">건너뛰기</Button>}{reflection.answers[reflectionStep]?.trim() && <Button type="button" disabled={date > today} onClick={() => setReflectionStep((value) => Math.min(6, value + 1))} className="min-h-11">{reflectionStep === 5 ? "마무리" : "다음"} <ChevronRight size={16} /></Button>}</div></div>
                </> : <>
                  <h3 className="text-lg font-semibold">마무리</h3>
                  <div className="space-y-3 rounded-2xl border border-white/10 p-4">{REFLECTION_QUESTIONS.map((question, index) => <button type="button" key={question} onClick={() => setReflectionStep(index)} className="block min-h-11 w-full text-left"><span className="text-sm font-semibold text-muted-foreground">{index + 1}. {question}</span><span className="mt-1 block whitespace-pre-wrap text-base">{reflection.answers[index] || "건너뜀"}</span></button>)}</div>
                  <label className="block text-base font-medium">자유 일기<textarea disabled={date > today} value={reflection.freeText} onChange={(event) => setReflectionField("freeText", event.target.value)} rows={5} className="mt-2 min-h-36 w-full rounded-2xl border border-white/15 bg-background p-3 text-base leading-6 disabled:opacity-50" placeholder="추가로 남기고 싶은 내용을 적어 주세요." /></label>
                  <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!reflection.answers[5]?.trim()} onClick={addTomorrowTask} className="min-h-11">6번 답을 내일 할 일로 추가</Button><Button type="button" variant="outline" onClick={() => setReflectionStep(5)} className="min-h-11">이전</Button></div>
                  <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => void saveReflection()} disabled={date > today || Boolean(saving[`reflection:${date}`])} className="min-h-12">{saving[`reflection:${date}`] ? "회고 저장 중…" : "회고 저장"}</Button><span role="status" className="self-center text-sm text-muted-foreground">{saving[`reflection:${date}`] ? "저장 중…" : errors[`reflection:${date}`] ? "저장 실패 · 초안 유지" : savedReflections[date] ? "저장됨" : drafts[date] ? "초안 · 저장 안 됨" : "작성 전"}</span>{errors[`reflection:${date}`] && <p role="alert" className="self-center text-base text-rose-200">{errors[`reflection:${date}`]}</p>}</div>
                </>}
              </div>
            </Panel>
            </>}
            {reflectionView === "decision" && <Panel title="결정 기록" subtitle="여섯 항목은 직접 기록하며, 해석은 별도 기록으로 비워 둡니다.">
              {snapshot.decisions.map((decision) => { const filled = DECISION_FIELDS.filter(({ key }) => Boolean(String(decision[key] ?? "").trim())).length; return <div key={decision.id} className="divide-y divide-white/10 rounded-2xl border border-white/10 px-4"><div className="py-3"><h3 className="font-semibold">삼성디스플레이 → Lam Research Field Process Engineer</h3><p className="mt-1 text-sm text-muted-foreground">작성 {filled}/6</p></div>{DECISION_FIELDS.map(({ key, label, placeholder }) => { const open = Boolean(decisionOpen[`${decision.id}:${key}`]); return <div key={key} className="py-2"><button type="button" aria-expanded={open} onClick={() => setDecisionOpen((current) => ({ ...current, [`${decision.id}:${key}`]: !open }))} className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left font-semibold"><span>{label}</span><span className="text-xs font-normal text-muted-foreground">{decision[key].trim() ? "작성됨" : "작성 전"}</span></button>{open && <label className="block text-base text-muted-foreground"><span className="sr-only">{label}</span><textarea defaultValue={decision[key]} onBlur={(event) => { if (event.target.value !== decision[key]) void saveDecisionField(decision.id, key, event.target.value); }} placeholder={placeholder} rows={3} className="mt-2 min-h-24 w-full rounded-xl border border-white/15 bg-background p-3 text-base text-foreground" /><span className="mt-2 block text-xs text-amber-200">{saving[`decision:${decision.id}:${key}`] ? "반영 중" : errors[`decision:${decision.id}:${key}`] ?? ""}</span></label>}</div>; })}<div className="py-3"><h3 className="font-semibold">해석 · 별도 기록</h3><p className="mt-1 text-sm text-muted-foreground">아직 해석하지 않았습니다.</p></div></div>; })}
              {snapshot.decisions.length === 0 && <p className="text-base text-muted-foreground">결정 기록이 없습니다.</p>}
            </Panel>}
          </>}
          {section === "insights" && <>
            <Panel title="Needs Attention" subtitle="실제 저장된 미완료 작업과 프로젝트 상태에서 가져옵니다. 이메일은 연결되지 않은 상태이며 샘플 메일은 표시하지 않습니다.">
              <div className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100" role="status">Gmail 연동: 연결되지 않음 · 기존 OAuth/Gmail API 경로가 이 저장소에 없어 메일함을 조회할 수 없습니다.</div>
              {snapshot.tasks.filter((task) => task.status === "open" && (task.priority || (task.dueDate !== null && task.dueDate < today))).map((task) => <article key={task.id} className="flex flex-wrap items-center gap-3 border-b border-white/8 py-3"><div className="min-w-0 flex-1"><p className="font-medium">{task.title}</p><p className="text-sm text-muted-foreground">{task.dueDate && task.dueDate < today ? `기한 초과 · ${task.dueDate}` : "최우선 작업"}</p></div><Button type="button" variant="outline" className="min-h-11" onClick={() => setTaskSheet({ open: true, task })}>검토</Button><Button type="button" className="min-h-11" onClick={() => void toggleTask(task)}>완료</Button></article>)}
              {lifeContext.projects.filter((project) => project.status === "paused").map((project) => <article key={project.id} className="flex items-center gap-3 border-b border-white/8 py-3"><div className="min-w-0 flex-1"><p className="font-medium">프로젝트 검토 · {project.title}</p><p className="text-sm text-muted-foreground">현재 보류 상태</p></div><Link href="/life" className="inline-flex min-h-11 items-center rounded-xl border border-white/10 px-3 text-sm">프로젝트 열기</Link></article>)}
              {!snapshot.tasks.some((task) => task.status === "open" && (task.priority || (task.dueDate !== null && task.dueDate < today))) && !lifeContext.projects.some((project) => project.status === "paused") && <p className="py-3 text-sm text-muted-foreground">현재 검토가 필요한 작업이나 보류 프로젝트가 없습니다.</p>}
            </Panel>
            <Panel title="실험 인사이트" subtitle="저장된 기록만 계산하며, 미기록은 실패로 계산하지 않습니다." action={<div className="flex gap-1" role="group" aria-label="인사이트 기간">{([7, 30] as const).map((days) => <button key={days} type="button" aria-pressed={insightWindow === days} onClick={() => setInsightWindow(days)} className="min-h-11 rounded-xl px-3 text-sm aria-pressed:bg-primary/10 aria-pressed:text-primary">{days}일</button>)}</div>}>
              <p className="mb-4 text-base text-muted-foreground">성공률 = 완료 ÷ (완료+실패) · 기록률 = (완료+실패+해당 없음) ÷ 전체 날짜</p>
              <div className="mb-4 grid grid-cols-2 gap-3"><article className="rounded-2xl border border-white/10 p-4"><p className="text-sm text-muted-foreground">평균 성공률</p><p className="mt-1 text-2xl font-bold">{averageSuccess === null ? "준비 중" : `${Math.round(averageSuccess * 100)}%`}</p></article><article className="rounded-2xl border border-white/10 p-4"><p className="text-sm text-muted-foreground">평균 기록률</p><p className="mt-1 text-2xl font-bold">{averageRecord === null ? "준비 중" : `${Math.round(averageRecord * 100)}%`}</p></article></div>
              {averageSuccess === null && <div className="mb-3"><p className="text-sm text-muted-foreground">{Math.max(0, readinessTarget - minimumRecordedDays)}일 더 기록하면 지표가 열려요 · {minimumRecordedDays}/{readinessTarget}</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="인사이트 준비 진행" aria-valuemin={0} aria-valuemax={readinessTarget} aria-valuenow={Math.min(readinessTarget, minimumRecordedDays)}><div className="h-full bg-primary" style={{ width: `${Math.min(100, (minimumRecordedDays / readinessTarget) * 100)}%` }} /></div></div>}
              <div className="space-y-3">{metrics.map(({ habit, metric }) => <article key={habit.id} className="rounded-2xl border border-white/10 p-3"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><p className="truncate text-base font-semibold">{habit.name}</p><p className="mt-1 text-sm text-muted-foreground">완료 {metric.successCount} · 실패 {metric.failureCount} · N/A {metric.notApplicableCount} · 미확인 {metric.unknownCount}</p></div><div className="text-right">{metric.ready ? <><p className="font-semibold">성공 {Math.round((metric.successRate ?? 0) * 100)}%</p><p className="text-sm text-muted-foreground">기록 {Math.round((metric.recordRate ?? 0) * 100)}%</p></> : <p className="max-w-28 text-sm text-muted-foreground">데이터 준비 중</p>}<p className="text-sm text-primary">연속 {successStreak(allLogsForMetric, habit.id, recentDates(30))}일</p></div></div>
                <h3 className="mt-3 mb-2 text-sm font-semibold">최근 30일 · 15일 × 2주</h3><div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1" aria-hidden="true">{recentDates(30).map((day) => { const state = snapshot.habitLogs[logKey(habit.id, day)]?.state ?? "unknown"; const outside = day < "2026-11-06" || day > "2026-12-05"; const cls = state === "success" ? "rounded-sm bg-[var(--pos-state-success-fill)]" : state === "failure" ? "rounded-sm border-2 border-[var(--pos-state-failure-line)] bg-[var(--pos-state-failure-weak)]" : state === "not_applicable" ? "grid place-items-center bg-transparent" : "rounded-sm border border-dashed border-[var(--pos-state-unknown)]"; return <span key={day} title={`${day}: ${STATE_LABEL(state)}`} className={`relative aspect-square min-w-0 ${cls} ${outside ? "opacity-30" : ""}`}>{state === "failure" && <span className="absolute inset-0 grid place-items-center text-[10px] leading-none text-[var(--pos-state-failure-text)]">×</span>}{state === "not_applicable" && <span className="size-1.5 rounded-full bg-[var(--pos-state-na-text)]" />}</span>; })}</div><p className="sr-only">{habit.name} 최근 30일 요약: {recentDates(30).map((day) => `${day} ${STATE_LABEL(snapshot.habitLogs[logKey(habit.id, day)]?.state ?? "unknown")}`).join(", ")}</p>
              </article>)}</div>
            </Panel>
            <Panel title="실패 원인" subtitle="직접 선택해 두 번 이상 기록한 원인만 보여줍니다.">{Object.entries(causes).filter(([, count]) => count >= 2).length ? <ul className="space-y-2">{Object.entries(causes).filter(([, count]) => count >= 2).sort((a, b) => b[1] - a[1]).map(([cause, count]) => <li key={cause} className="flex justify-between rounded-xl bg-white/[.025] p-3"><span>{cause}</span><span>{count}회</span></li>)}</ul> : <p className="text-sm text-muted-foreground">반복된 원인이 아직 없습니다.</p>}</Panel>
            <Panel title="과제 진행" subtitle="완료되지 않은 과제는 기한이 지나도 미완료 상태로 남습니다."><p className="text-2xl font-bold">{taskCompletionRate === null ? "데이터 준비 중" : `${Math.round(taskCompletionRate * 100)}%`}</p><p className="mt-1 text-sm text-muted-foreground">{completedTasks}/{countedTasks.length} 완료 · 보류 제외</p></Panel>
            {lifeContext.project && <Panel title="프로젝트 진행" subtitle={`10년 목표 · ${lifeContext.goal?.title ?? "목표 연결 없음"}`}><p className="font-semibold">{lifeContext.project.title}</p><p className="mt-1 text-sm text-muted-foreground">상태: {lifeContext.project.status} · 연결 과제 {linkedTasks.filter((task) => task.status === "completed").length}/{linkedTasks.length} 완료</p></Panel>}
            <Panel title="주간 회고" subtitle={`${weeklyReviewDates[0]} – ${weeklyReviewDates.at(-1)} · 자동 요약 없이 직접 기록하며 계정에 저장됩니다.`}>
              <p className="mb-3 text-sm text-muted-foreground">일일 회고 {weeklyReflectionDays}/7일 · 완료 작업 {snapshot.tasks.filter((task) => task.status === "completed" && task.completedOn && weeklyReviewDates.includes(task.completedOn)).length}개 · 습관 기록 {Object.keys(snapshot.habitLogs).filter((key) => weeklyReviewDates.some((day) => key.endsWith(`:${day}`))).length}건</p>
              <form className="space-y-3" onSubmit={(event) => void saveWeeklyReflection(event)}>
                {[{ key: "goal", label: "주간 목표" }, { key: "achievements", label: "주요 성취" }, { key: "failures", label: "실패 원인" }, { key: "nextActions", label: "다음 주 개선 행동" }, { key: "freeText", label: "직접 작성 회고" }].map(({ key, label }) => <label key={key} className="block text-sm font-medium">{label}<textarea name={key} defaultValue={weeklyRecord?.[key as keyof WeeklyReflection] ?? ""} maxLength={12000} rows={key === "freeText" ? 5 : 3} className="mt-1.5 min-h-20 w-full rounded-xl border border-white/15 bg-background p-3 text-base" /></label>)}
                {weeklyError && <p role="alert" className="text-sm text-rose-200">{weeklyError} · 입력은 유지되어 다시 저장할 수 있습니다.</p>}
                <div className="flex items-center gap-3"><Button type="submit" disabled={weeklySaving} className="min-h-11">{weeklySaving ? "저장 중…" : "주간 회고 저장"}</Button>{weeklyRecord && <span className="text-sm text-muted-foreground">저장된 회고</span>}</div>
              </form>
            </Panel>
            <Panel title="회고에서 발견한 회피" subtitle="원문을 요약하거나 해석하지 않고 그대로 보여 줍니다.">{Object.entries(savedReflections).filter(([, item]) => item.answers[3]?.trim()).sort(([a], [b]) => b.localeCompare(a)).slice(0, 5).map(([day, item]) => <p key={day} className="border-b border-white/8 py-3 text-sm"><span className="mr-2 text-muted-foreground">{day}</span>{item.answers[3]}</p>)}</Panel>
            <Panel title="근거 기반 리뷰" subtitle="회고 원문에서 다음 행동을 직접 정할 수 있습니다.">{Object.entries(savedReflections).filter(([, item]) => item.answers[5]?.trim()).sort(([a], [b]) => b.localeCompare(a)).slice(0, 3).map(([day, item]) => <article key={day} className="border-b border-white/8 py-3 last:border-0"><p className="text-sm text-muted-foreground">{day} · 6번 답</p><p className="my-2 whitespace-pre-wrap text-base">{item.answers[5]}</p><Button type="button" variant="outline" className="min-h-11" onClick={() => setTaskSheet({ open: true, prefill: { title: item.answers[5], dueDate: addCalendarDays(day, 1), source: `회고 ${day}`, priority: false, repeat: "none" } })}>다음 행동 만들기</Button></article>)}{!Object.values(savedReflections).some((item) => item.answers[5]?.trim()) && <p className="text-sm text-muted-foreground">회고 6번 답을 저장하면 원문 근거를 바탕으로 다음 행동을 만들 수 있습니다.</p>}</Panel>
          </>}
        </motion.div>
      </AnimatePresence>
      <footer className="mt-8 border-t border-white/10 pt-4 text-xs text-muted-foreground">습관·할 일·회고·결정 기록은 계정에 저장됩니다. 회고 미저장 초안은 이 기기에 보관됩니다.</footer>
    </div>

    <HabitStateSheet key={`${habitSheet.habit?.id ?? "none"}-${date}-${habitSheet.open}-${selectedLog(habitSheet.habit?.id ?? "").state}`} habit={habitSheet.habit} value={habitSheet.habit ? selectedLog(habitSheet.habit.id) : { state: "unknown", causes: [] }} open={habitSheet.open} saving={habitSheet.habit ? Boolean(saving[logKey(habitSheet.habit.id, date)]) : false} onOpenChange={(open) => setHabitSheet((current) => ({ ...current, open }))} onSave={(state, causes) => { if (!habitSheet.habit) return; void saveHabit(habitSheet.habit.id, state, causes); setHabitSheet((current) => ({ ...current, open: false })); }} />
    <TaskSheet key={`${taskSheet.open}-${taskSheet.task?.id ?? "new"}`} open={taskSheet.open} initial={taskSheet.task} prefill={taskSheet.prefill} startDate="2026-11-06" endDate="2026-12-05" dirty={Boolean(taskSheet.dirty)} onDirtyChange={(dirty) => setTaskSheet((current) => ({ ...current, dirty }))} error={errors[taskSheet.task?.id ?? "new-task"]} onOpenChange={(open) => setTaskSheet((current) => ({ ...current, open }))} onSave={(draft) => void saveTask(draft)} onDelete={taskSheet.task ? () => void deleteTask(taskSheet.task!) : undefined} busy={Boolean(saving[taskSheet.task?.id ?? "new-task"])} />
    <Toast message={toast?.message ?? ""} undo={Boolean(toast?.undo)} onUndo={toast?.undo} onClose={() => setToast(null)} />
    <MobileNav active="life" />
  </main>;
}

function Panel({ title, subtitle, action, icon, children }: { title: string; subtitle?: string; action?: ReactNode; icon?: ReactNode; children: ReactNode }) {
  return <section className="rounded-3xl border border-white/10 bg-card p-4 shadow-sm sm:p-5"><header className="mb-4 flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="flex items-center gap-2 font-semibold">{icon && <span className="text-primary">{icon}</span>}{title}</h2>{subtitle && <p className="mt-1 text-sm leading-6 text-muted-foreground">{subtitle}</p>}</div>{action}</header>{children}</section>;
}
