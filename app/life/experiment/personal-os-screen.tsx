"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import MobileNav from "@/app/components/mobile-nav";
import { addCalendarDays, experimentDay, isIsoDate, kstDateKey, todayMode, type TodayMode } from "@/lib/personal-os/kst";
import { habitMetrics, successStreak } from "@/lib/personal-os/metrics";
import { createDemoAdapter } from "@/lib/personal-os/demo-adapter";
import type { Decision, Habit, HabitState, PersonalOsAdapter, Reflection, Snapshot, Task, TaskPatch } from "@/lib/personal-os/types";
import { DateBar, HabitRow, HabitStateSheet, HabitWeek, SectionTabs, StateLegend, TaskRow, TaskSheet, Toast, type SectionId, type TaskDraft } from "./parts";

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
const newMutationId = () => crypto.randomUUID();
const clone = <T,>(value: T): T => structuredClone(value);
const logKey = (habit: string, date: string) => `${habit}:${date}`;
const blankReflection = (): Reflection => ({ answers: REFLECTION_QUESTIONS.map(() => ""), freeText: "" });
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
  const [adapter] = useState<PersonalOsAdapter>(() => createDemoAdapter(initialNow));
  const [snapshot, setSnapshot] = useState<Snapshot>(() => adapter.getInitialSnapshot());
  const [section, setSection] = useState<SectionId>(initialSection);
  const [date, setDate] = useState(isIsoDate(initialDate) ? initialDate! : today);
  const [modeOverride, setModeOverride] = useState<TodayMode | null>(null);
  const [now, setNow] = useState(initialNow);
  const [savedReflections, setSavedReflections] = useState<Record<string, Reflection>>({});
  const [drafts, setDrafts] = useState<Record<string, Reflection>>(() => readDrafts());
  const [reflectionSteps, setReflectionSteps] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);
  const [taskSheet, setTaskSheet] = useState<{ open: boolean; task?: Task; dirty?: boolean }>({ open: false });
  const [habitSheet, setHabitSheet] = useState<{ open: boolean; habit: Habit | null }>({ open: false, habit: null });
  const [taskFilter, setTaskFilter] = useState<"open" | "on_hold" | "completed">("open");
  const [insightWindow, setInsightWindow] = useState<7 | 30>(7);

  const reflection = savedReflections[date] ?? drafts[date] ?? blankReflection();
  const reflectionStep = reflectionSteps[date] ?? 0;
  const setReflectionStep = (next: number | ((value: number) => number)) => setReflectionSteps((current) => ({ ...current, [date]: typeof next === "function" ? next(current[date] ?? 0) : next }));

  useEffect(() => {
    try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch { /* draft remains in memory */ }
  }, [drafts]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeMode = todayMode(now, modeOverride);
  const dayInfo = experimentDay(date);
  const dayText = dayInfo.phase === "active" ? `Day ${dayInfo.dayN}/30` : dayInfo.phase === "before" ? `시작까지 ${dayInfo.daysUntil}일` : "30일 실험 종료";
  const selectedLog = useCallback((habit: string, forDate = date): { state: HabitState; causes: string[] } => {
    const entry = snapshot.habitLogs[logKey(habit, forDate)];
    return entry ?? { state: "unknown" as const, causes: [] as string[] };
  }, [date, snapshot.habitLogs]);

  const refreshSnapshot = useCallback(async () => setSnapshot(await adapter.getSnapshot()), [adapter]);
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
    if (!isIsoDate(next) || next > today || next < "2026-11-03") return;
    setDate(next);
    const url = new URL(window.location.href);
    url.searchParams.set("pt", section);
    if (next === today) url.searchParams.delete("date"); else url.searchParams.set("date", next);
    window.history.pushState(null, "", url);
  };

  const saveHabit = async (habitId: string, state: HabitState, causes: string[] = [], forDate = date) => {
    const key = logKey(habitId, forDate), previous = clone(snapshot);
    const optimistic = clone(snapshot);
    if (state === "unknown") delete optimistic.habitLogs[key];
    else optimistic.habitLogs[key] = { state, causes: state === "failure" ? [...causes] : [] };
    setSnapshot(optimistic); setSavingFor(key, true); setErrorFor(key);
    try {
      await adapter.setHabitLog({ habitId, date: forDate, state, causes, clientMutationId: newMutationId() });
      await refreshSnapshot(); setToast({ message: "반영됨 · Demo" });
    } catch (error) {
      setSnapshot(previous); setErrorFor(key, messageForError(error));
    } finally { setSavingFor(key, false); }
  };

  const toggleHabit = (habit: Habit) => saveHabit(habit.id, selectedLog(habit.id).state === "success" ? "unknown" : "success");

  const saveTask = async (draft: TaskDraft) => {
    const previous = clone(snapshot), mutationId = newMutationId(), key = draft.id ?? "new-task";
    setSavingFor(key, true); setErrorFor(key);
    const optimistic = clone(snapshot);
    if (draft.id) optimistic.tasks = optimistic.tasks.map((task) => task.id === draft.id ? { ...task, title: draft.title, dueDate: draft.dueDate ?? null, priority: Boolean(draft.priority), status: draft.status ?? task.status } : task);
    else optimistic.tasks.unshift({ id: `demo-pending-${mutationId}`, title: draft.title, dueDate: draft.dueDate ?? null, priority: Boolean(draft.priority), status: draft.status ?? "open", completedOn: null, source: draft.source ?? "30-day experiment", createdAt: Date.now() });
    setSnapshot(optimistic);
    try {
      if (draft.id) await adapter.updateTask(draft.id, draft as TaskPatch, mutationId);
      else await adapter.createTask({ ...draft, clientMutationId: mutationId });
      await refreshSnapshot(); setTaskSheet({ open: false }); setToast({ message: "반영됨 · Demo" });
    } catch (error) { setSnapshot(previous); setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const toggleTask = async (task: Task) => {
    const previous = clone(snapshot), key = task.id, nextStatus = task.status === "completed" ? "open" : "completed";
    const optimistic = clone(snapshot);
    optimistic.tasks = optimistic.tasks.map((item) => item.id === task.id ? { ...item, status: nextStatus, completedOn: nextStatus === "completed" ? date : null } : item);
    setSnapshot(optimistic); setSavingFor(key, true); setErrorFor(key);
    try {
      await adapter.updateTask(task.id, { status: nextStatus }, newMutationId()); await refreshSnapshot();
      setToast({ message: "반영됨 · Demo", undo: () => { void updateTaskStatus(task.id, task.status); } });
    } catch (error) { setSnapshot(previous); setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const updateTaskStatus = async (id: string, status: Task["status"]) => {
    try { await adapter.updateTask(id, { status }, newMutationId()); await refreshSnapshot(); setToast({ message: "실행을 취소했습니다 · Demo" }); }
    catch (error) { setErrorFor(id, messageForError(error)); }
  };

  const deleteTask = async (task: Task) => {
    const previous = clone(snapshot);
    setSnapshot((current) => ({ ...current, tasks: current.tasks.filter((item) => item.id !== task.id) })); setSavingFor(task.id, true);
    try {
      await adapter.deleteTask(task.id, newMutationId()); await refreshSnapshot(); setTaskSheet({ open: false });
      setToast({ message: "과제를 삭제했습니다 · Demo", undo: () => { void adapter.createTask({ title: task.title, dueDate: task.dueDate, priority: task.priority, status: task.status, source: task.source, clientMutationId: newMutationId() }).then(refreshSnapshot); } });
    } catch (error) { setSnapshot(previous); setErrorFor(task.id, messageForError(error)); }
    finally { setSavingFor(task.id, false); }
  };

  const setReflectionField = (field: "answer" | "freeText", value: string, index = reflectionStep) => {
    const next = clone(reflection);
    if (field === "answer") next.answers[index] = value; else next.freeText = value;
    setDrafts((current) => ({ ...current, [date]: next }));
  };

  const saveReflection = async () => {
    const previous = savedReflections[date], key = `reflection:${date}`;
    setSavingFor(key, true); setErrorFor(key);
    try {
      const result = await adapter.saveReflection(date, reflection, newMutationId());
      setSavedReflections((current) => ({ ...current, [date]: result }));
      setDrafts((current) => { const next = { ...current }; delete next[date]; return next; });
      setToast({ message: "반영됨 · Demo", undo: () => { if (previous) void adapter.saveReflection(date, previous, newMutationId()); setSavedReflections((current) => ({ ...current, ...(previous ? { [date]: previous } : {}) })); setDrafts((current) => ({ ...current, [date]: reflection })); } });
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
      const saved = await adapter.saveDecision(id, { [field]: value } as Partial<Omit<Decision, "id">>, newMutationId());
      setSnapshot((current) => ({ ...current, decisions: current.decisions.map((item) => item.id === id ? saved : item) })); setToast({ message: "반영됨 · Demo" });
    } catch (error) { setErrorFor(key, messageForError(error)); }
    finally { setSavingFor(key, false); }
  };

  const displayDate = useMemo(() => new Date(`${date}T00:00:00.000Z`).toLocaleDateString("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "long" }), [date]);
  const overdueTasks = snapshot.tasks.filter((task) => task.status === "open" && task.dueDate !== null && task.dueDate < today);
  const priorityTask = snapshot.tasks.find((task) => task.priority && task.status === "open") ?? overdueTasks[0] ?? snapshot.tasks.find((task) => task.status === "open");
  const todayTasks = snapshot.tasks.filter((task) => task.status === "completed" ? task.completedOn === date : task.status === "open" && (task.priority || task.dueDate !== null && task.dueDate <= date));
  const filteredTasks = snapshot.tasks.filter((task) => task.status === taskFilter);
  const tasksOverdue = filteredTasks.filter((task) => task.status === "open" && task.dueDate !== null && task.dueDate < today);
  const tasksToday = filteredTasks.filter((task) => task.status === "open" && task.dueDate === today);
  const tasksUpcoming = filteredTasks.filter((task) => task.status === "open" && (task.dueDate === null || task.dueDate > today));

  const renderHabitRows = (habits = snapshot.habits) => <div className="divide-y divide-white/8">{habits.map((habit) => <HabitRow key={habit.id} habit={habit} date={date} value={selectedLog(habit.id)} streak={successStreak(allLogsForMetric, habit.id, activeDates)} saving={Boolean(saving[logKey(habit.id, date)])} error={errors[logKey(habit.id, date)]} onOneTap={() => toggleHabit(habit)} onOpen={() => setHabitSheet({ open: true, habit })} onRetry={() => void saveHabit(habit.id, selectedLog(habit.id).state, selectedLog(habit.id).causes)} />)}</div>;
  const renderTaskRows = (tasks: Task[]) => tasks.length ? <div className="divide-y divide-white/8">{tasks.map((task) => <TaskRow key={task.id} task={task} today={today} saving={Boolean(saving[task.id])} error={errors[task.id]} onToggle={() => void toggleTask(task)} onEdit={() => setTaskSheet({ open: true, task })} onRetry={() => void toggleTask(task)} />)}</div> : <p className="rounded-2xl border border-dashed border-white/15 p-5 text-sm text-muted-foreground">이 그룹에 과제가 없습니다.</p>;

  const recentDates = (length: number) => Array.from({ length }, (_, index) => addCalendarDays(date, index - length + 1));
  const allLogsForMetric = Object.fromEntries(snapshot.habits.map((habit) => [habit.id, Object.fromEntries(recentDates(30).map((day) => [day, snapshot.habitLogs[logKey(habit.id, day)]?.state ?? "unknown"]))]));
  const activeDates = recentDates(insightWindow);
  const metrics = snapshot.habits.map((habit) => ({ habit, metric: habitMetrics(allLogsForMetric, habit.id, activeDates, insightWindow) }));
  const readyMetrics = metrics.filter(({ metric }) => metric.ready && metric.successRate !== null && metric.recordRate !== null);
  const averageSuccess = readyMetrics.length ? readyMetrics.reduce((sum, { metric }) => sum + (metric.successRate ?? 0), 0) / readyMetrics.length : null;
  const averageRecord = readyMetrics.length ? readyMetrics.reduce((sum, { metric }) => sum + (metric.recordRate ?? 0), 0) / readyMetrics.length : null;
  const readyDays = new Set(activeDates.flatMap((day) => snapshot.habits.some((habit) => snapshot.habitLogs[logKey(habit.id, day)]) ? [day] : []));
  const completedTasks = snapshot.tasks.filter((task) => task.status === "completed").length;
  const taskCompletionRate = snapshot.tasks.length ? completedTasks / snapshot.tasks.length : null;
  const causes = Object.values(snapshot.habitLogs).flatMap((value) => value.causes).reduce<Record<string, number>>((counts, cause) => { counts[cause] = (counts[cause] ?? 0) + 1; return counts; }, {});

  return <main data-pos-theme="dark" className="pos-screen min-h-screen bg-[#07101f] pb-24 text-slate-100">
    <div className="mx-auto max-w-5xl px-4 pb-12 pt-4 sm:px-7 lg:px-10">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/life" aria-label="나의 삶으로 돌아가기" className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/5"><ArrowLeft size={18} /></Link>
          <div className="min-w-0"><p className="text-xs font-semibold tracking-[.15em] text-primary">PERSONAL OS · DEMO</p><h1 className="truncate text-lg font-semibold sm:text-xl">10년 계획 · 첫 30일 실험</h1></div>
        </div>
        <Badge variant="outline" className="min-h-8 border-amber-300/30 bg-amber-300/10 px-3 text-amber-100">DEMO · 새로고침 시 초기화</Badge>
      </header>

      <section aria-label="실험 진행" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-card p-4">
        <div><p className="text-sm text-muted-foreground">{displayDate} · Asia/Seoul</p><p className="mt-1 text-xl font-bold">{dayText}</p></div>
        <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">오늘 보기</span><button type="button" aria-pressed={activeMode === "morning"} onClick={() => setModeOverride("morning")} className="min-h-11 rounded-xl border border-white/10 px-3 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">아침</button><button type="button" aria-pressed={activeMode === "evening"} onClick={() => setModeOverride("evening")} className="min-h-11 rounded-xl border border-white/10 px-3 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">저녁</button><button type="button" onClick={() => setModeOverride(null)} aria-label="시간 기준 자동 전환" className="min-h-11 rounded-xl px-2 text-xs text-muted-foreground">자동</button></div>
      </section>

      <DateBar date={date} today={today} dayLabel={dayText} onChange={changeDate} />
      <div className="mt-3"><SectionTabs active={section} onSelect={changeSection} /></div>
      {date !== today && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-sm text-amber-100"><span>지난 날짜 기록을 수정하는 중입니다.</span><button type="button" onClick={() => changeDate(today)} className="min-h-11 px-2 font-semibold underline underline-offset-4">오늘로 이동</button></div>}
      <p className="mt-3 rounded-xl border border-amber-200/15 bg-amber-100/[.04] px-3 py-2 text-sm text-amber-50/90">Demo · 이 화면에서 바꾼 내용은 서버에 저장되지 않습니다.</p>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={section} initial={reducedMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -3 }} transition={{ duration: reducedMotion ? 0 : 0.18, ease: "easeOut" }} className="mt-4 space-y-4">
          {section === "today" && <>
            <Panel title="오늘의 초점" subtitle={activeMode === "morning" ? "작은 한 걸음부터 시작해요." : "오늘을 정리하고 내일을 준비해요."} icon={<Sparkles size={17} />}>
              {priorityTask ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4"><div className="min-w-0"><p className="text-xs text-muted-foreground">최우선 데모 과제</p><p className="mt-1 break-words font-semibold">{priorityTask.title}</p></div><Button type="button" onClick={() => void toggleTask(priorityTask)} className="min-h-12">{priorityTask.status === "completed" ? "완료 취소" : "완료 표시"}</Button></div> : <p className="text-sm text-muted-foreground">열린 과제가 없습니다. 아래에서 데모 과제를 추가해 보세요.</p>}
            </Panel>
            {activeMode === "morning" ? <>
              <Panel title="오늘의 할 일" subtitle="기한이 지난 과제도 완료 전까지 열린 상태로 둡니다." action={<Button type="button" variant="ghost" className="min-h-11" onClick={() => setTaskSheet({ open: true })}><Plus size={16} /> 추가</Button>}>{renderTaskRows(todayTasks)}</Panel>
              <Panel title="오늘의 습관" subtitle={`${snapshot.habits.filter((habit) => selectedLog(habit.id).state === "unknown").length}개 미확인`} action={<StateLegend />}>{renderHabitRows()}</Panel>
              <Panel title="오늘의 회고" subtitle="여섯 질문의 첫 답을 적어 보세요." action={<Button type="button" variant="outline" className="min-h-11" onClick={() => changeSection("reflection")}>회고 열기 <ArrowRight size={15} /></Button>}><p className="text-base text-muted-foreground">초안은 이 기기에 보관됩니다. 서버 저장은 아직 제공되지 않습니다.</p></Panel>
            </> : <>
              <Panel title="오늘의 회고" subtitle="하루를 돌아보고 내일의 변화를 정리해요." action={<Button type="button" variant="outline" className="min-h-11" onClick={() => changeSection("reflection")}>회고 열기 <ArrowRight size={15} /></Button>}><p className="text-base text-muted-foreground">초안은 이 기기에 보관됩니다. 서버 저장은 아직 제공되지 않습니다.</p></Panel>
              <Panel title="오늘의 습관" subtitle={`${snapshot.habits.filter((habit) => selectedLog(habit.id).state === "unknown").length}개 미확인`} action={<StateLegend />}>{renderHabitRows()}</Panel>
              <Panel title="오늘의 할 일" subtitle="기한이 지난 과제도 완료 전까지 열린 상태로 둡니다." action={<Button type="button" variant="ghost" className="min-h-11" onClick={() => setTaskSheet({ open: true })}><Plus size={16} /> 추가</Button>}>{renderTaskRows(todayTasks)}</Panel>
            </>}
          </>}

          {section === "tasks" && <Panel title="할 일" subtitle="완료, 보류, 기한, 최우선 상태를 직접 관리합니다." action={<Button type="button" className="min-h-11" onClick={() => setTaskSheet({ open: true })}><Plus size={16} /> 새 과제</Button>}>
            <div className="mb-4 grid grid-cols-3 gap-2" role="group" aria-label="과제 상태">
              {([["open", "진행 중"], ["on_hold", "보류"], ["completed", "완료"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={taskFilter === value} onClick={() => setTaskFilter(value)} className="min-h-11 rounded-xl border border-white/10 px-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">{label}<span className="ml-1 text-xs text-muted-foreground">{snapshot.tasks.filter((task) => task.status === value).length}</span></button>)}
            </div>
            {taskFilter === "open" ? <div className="space-y-4">
              <section aria-labelledby="tasks-overdue"><h3 id="tasks-overdue" className="mb-2 font-semibold">기한 초과</h3>{renderTaskRows(tasksOverdue)}</section>
              <section aria-labelledby="tasks-today"><h3 id="tasks-today" className="mb-2 font-semibold">오늘</h3>{renderTaskRows(tasksToday)}</section>
              <section aria-labelledby="tasks-upcoming"><h3 id="tasks-upcoming" className="mb-2 font-semibold">예정</h3>{renderTaskRows(tasksUpcoming)}</section>
            </div> : renderTaskRows(filteredTasks)}
          </Panel>}

          {section === "habits" && <>
            <Panel title="습관 기록" subtitle="원형 버튼은 완료와 미확인만 전환합니다. 실패는 상태 선택에서 기록합니다." action={<StateLegend />}>{renderHabitRows()}</Panel>
            <Panel title="최근 7일" subtitle="표의 칸을 선택하면 해당 날짜 상태를 바꿀 수 있습니다."><HabitWeek date={date} today={today} onChoose={changeDate} /></Panel>
          </>}

          {section === "reflection" && <>
            <Panel title={`일일 회고 · ${displayDate}`} subtitle="질문마다 한 단계씩 기록합니다. 초안은 이 기기에 보관됩니다." action={<span role="status" className="text-xs text-amber-200">{savedReflections[date] ? "반영됨 · Demo" : drafts[date] ? "기기 초안" : "초안 없음"}</span>}>
              <div className="space-y-5">
                <div role="progressbar" aria-label="회고 진행" aria-valuemin={1} aria-valuemax={7} aria-valuenow={reflectionStep + 1} className="grid grid-cols-7 gap-1.5">{Array.from({ length: 7 }, (_, index) => <span key={index} className={`h-2 rounded-full ${index <= reflectionStep ? "bg-primary" : "bg-white/15"}`} />)}</div>
                {reflectionStep < 6 ? <>
                  <div className="text-sm text-muted-foreground">질문 {reflectionStep + 1}/6</div>
                  <label className="block"><span className="text-base font-semibold">{reflectionStep + 1}. {REFLECTION_QUESTIONS[reflectionStep]}</span><textarea value={reflection.answers[reflectionStep] ?? ""} onChange={(event) => setReflectionField("answer", event.target.value)} rows={5} className="mt-2 min-h-36 w-full rounded-2xl border border-white/15 bg-background p-3 text-base leading-6" placeholder="떠오르는 내용을 적어 보세요." /></label>
                  <div className="flex flex-wrap justify-between gap-2"><Button type="button" variant="outline" disabled={reflectionStep === 0} onClick={() => setReflectionStep((value) => Math.max(0, value - 1))} className="min-h-11"><ChevronLeft size={16} /> 이전</Button><div className="flex gap-2"><Button type="button" variant="ghost" onClick={() => setReflectionStep((value) => Math.min(6, value + 1))} className="min-h-11">건너뛰기</Button><Button type="button" onClick={() => setReflectionStep((value) => Math.min(6, value + 1))} className="min-h-11">{reflectionStep === 5 ? "마무리" : "다음"} <ChevronRight size={16} /></Button></div></div>
                </> : <>
                  <h3 className="text-lg font-semibold">마무리</h3>
                  <div className="space-y-3 rounded-2xl border border-white/10 p-4">{REFLECTION_QUESTIONS.map((question, index) => <div key={question}><p className="text-sm font-semibold text-muted-foreground">{index + 1}. {question}</p><p className="mt-1 whitespace-pre-wrap text-base">{reflection.answers[index] || "건너뜀"}</p></div>)}</div>
                  <label className="block text-base font-medium">자유 일기<textarea value={reflection.freeText} onChange={(event) => setReflectionField("freeText", event.target.value)} rows={5} className="mt-2 min-h-36 w-full rounded-2xl border border-white/15 bg-background p-3 text-base leading-6" placeholder="추가로 남기고 싶은 내용을 적어 주세요." /></label>
                  <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!reflection.answers[5]?.trim()} onClick={addTomorrowTask} className="min-h-11">6번 답을 내일 할 일로 추가</Button><Button type="button" variant="outline" onClick={() => setReflectionStep(5)} className="min-h-11">이전</Button></div>
                  <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => void saveReflection()} disabled={Boolean(saving[`reflection:${date}`])} className="min-h-12">{saving[`reflection:${date}`] ? "반영 중…" : "회고 마무리 · Demo"}</Button>{errors[`reflection:${date}`] && <p role="alert" className="self-center text-base text-rose-200">{errors[`reflection:${date}`]}</p>}</div>
                </>}
              </div>
            </Panel>
            <Panel title="결정 기록" subtitle="여섯 항목은 직접 기록하며, 자동 해석은 생성하지 않습니다.">
              {snapshot.decisions.map((decision) => { const filled = DECISION_FIELDS.filter(({ key }) => Boolean(String(decision[key] ?? "").trim())).length; return <div key={decision.id} className="divide-y divide-white/10 rounded-2xl border border-white/10 px-4"><div className="py-3"><h3 className="font-semibold">{decision.title}</h3><p className="mt-1 text-sm text-muted-foreground">작성 {filled}/6</p></div>{DECISION_FIELDS.map(({ key, label, placeholder }) => <details key={key} className="py-3"><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-2 font-semibold"><span>{label}</span><span className="text-xs font-normal text-muted-foreground">{decision[key].trim() ? "작성됨" : "작성 전"}</span></summary><label className="block text-base text-muted-foreground"><span className="sr-only">{label}</span><textarea defaultValue={decision[key]} onBlur={(event) => { if (event.target.value !== decision[key]) void saveDecisionField(decision.id, key, event.target.value); }} placeholder={placeholder} rows={3} className="mt-2 min-h-24 w-full rounded-xl border border-white/15 bg-background p-3 text-base text-foreground" /></label><p className="mt-2 text-xs text-amber-200">{saving[`decision:${decision.id}:${key}`] ? "반영 중" : errors[`decision:${decision.id}:${key}`] ?? ""}</p></details>)}<div className="py-3"><h3 className="font-semibold">해석</h3><p className="mt-1 text-sm text-muted-foreground">아직 해석하지 않았습니다.</p></div></div>; })}
              {snapshot.decisions.length === 0 && <p className="text-base text-muted-foreground">결정 기록이 없습니다.</p>}
            </Panel>
          </>}
          {section === "insights" && <>
            <Panel title="실험 인사이트" subtitle="미기록은 실패로 계산하지 않습니다." action={<div className="flex gap-1" role="group" aria-label="인사이트 기간">{([7, 30] as const).map((days) => <button key={days} type="button" aria-pressed={insightWindow === days} onClick={() => setInsightWindow(days)} className="min-h-11 rounded-xl px-3 text-sm aria-pressed:bg-primary/10 aria-pressed:text-primary">{days}일</button>)}</div>}>
              <p className="mb-4 text-base text-muted-foreground">성공률 = 완료 ÷ (완료+실패) · 기록률 = (완료+실패+해당 없음) ÷ 전체 날짜</p>
              <div className="mb-4 grid grid-cols-2 gap-3"><article className="rounded-2xl border border-white/10 p-4"><p className="text-sm text-muted-foreground">평균 성공률</p><p className="mt-1 text-2xl font-bold">{averageSuccess === null ? "준비 중" : `${Math.round(averageSuccess * 100)}%`}</p></article><article className="rounded-2xl border border-white/10 p-4"><p className="text-sm text-muted-foreground">평균 기록률</p><p className="mt-1 text-2xl font-bold">{averageRecord === null ? "준비 중" : `${Math.round(averageRecord * 100)}%`}</p></article></div>
              <p className="mb-3 text-sm text-muted-foreground">준비 기준: 7일 보기에서 기록 3일 이상, 30일 보기에서 기록 10일 이상 · 현재 기록 날짜 {readyDays.size}/{insightWindow}</p>
              <div className="space-y-3">{metrics.map(({ habit, metric }) => <article key={habit.id} className="rounded-2xl border border-white/10 p-3"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><p className="truncate text-base font-semibold">{habit.name}</p><p className="mt-1 text-sm text-muted-foreground">완료 {metric.successCount} · 실패 {metric.failureCount} · N/A {metric.notApplicableCount} · 미확인 {metric.unknownCount}</p></div><div className="text-right">{metric.ready ? <><p className="font-semibold">성공 {Math.round((metric.successRate ?? 0) * 100)}%</p><p className="text-sm text-muted-foreground">기록 {Math.round((metric.recordRate ?? 0) * 100)}%</p></> : <p className="max-w-28 text-sm text-muted-foreground">데이터 준비 중</p>}<p className="text-sm text-primary">연속 {successStreak(allLogsForMetric, habit.id, recentDates(30))}일</p></div></div>
                <h3 className="mt-3 mb-2 text-sm font-semibold">최근 30일</h3><div className="overflow-x-auto pb-1"><div className="grid w-max grid-cols-[repeat(15,44px)] gap-1" role="group" aria-label={`${habit.name} 최근 30일 습관 기록`}>{recentDates(30).map((day) => { const state = snapshot.habitLogs[logKey(habit.id, day)]?.state ?? "unknown"; return <button key={day} type="button" onClick={() => { changeDate(day); changeSection("habits"); }} title={day} aria-label={`${habit.name}, ${day}, 상태 ${state === "success" ? "완료" : state === "failure" ? "실패" : state === "not_applicable" ? "해당 없음" : "미확인"}. 날짜 이동`} className={`grid size-11 place-items-center rounded-xl border text-sm font-bold ${state === "success" ? "border-primary bg-[var(--pos-state-success-bg)] text-[var(--pos-state-success-ink)]" : state === "failure" ? "border-destructive bg-[var(--pos-state-failure-bg)] text-[var(--pos-state-failure-ink)]" : state === "not_applicable" ? "border-[var(--pos-state-na-bg)] bg-[var(--pos-state-na-bg)] text-[var(--pos-state-na-ink)]" : "border-dashed border-white/20 text-slate-500"}`}><span aria-hidden="true">{state === "success" ? "✓" : state === "failure" ? "×" : state === "not_applicable" ? "–" : "○"}</span></button>; })}</div></div>
              </article>)}</div>
            </Panel>
            <Panel title="실패 원인" subtitle="직접 선택해 기록한 원인만 집계합니다.">{Object.keys(causes).length ? <ul className="space-y-2">{Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([cause, count]) => <li key={cause} className="flex justify-between rounded-xl bg-white/[.025] p-3"><span>{cause}</span><span>{count}회</span></li>)}</ul> : <p className="text-sm text-muted-foreground">아직 기록된 원인이 없습니다.</p>}</Panel>
            <Panel title="과제 진행" subtitle="완료되지 않은 과제는 기한이 지나도 미완료 상태로 남습니다."><p className="text-2xl font-bold">{taskCompletionRate === null ? "데이터 준비 중" : `${Math.round(taskCompletionRate * 100)}%`}</p><p className="mt-1 text-sm text-muted-foreground">{completedTasks}/{snapshot.tasks.length} 완료</p></Panel>
            <Panel title="회고에서 발견한 회피" subtitle="원문을 요약하거나 해석하지 않고 그대로 보여 줍니다.">{Object.entries(savedReflections).filter(([, item]) => item.answers[3]?.trim()).sort(([a], [b]) => b.localeCompare(a)).slice(0, 5).map(([day, item]) => <p key={day} className="border-b border-white/8 py-3 text-sm"><span className="mr-2 text-muted-foreground">{day}</span>{item.answers[3]}</p>)}</Panel>
          </>}
        </motion.div>
      </AnimatePresence>
      <footer className="mt-8 border-t border-white/10 pt-4 text-xs text-muted-foreground">Demo adapter · 메모리 반영만 수행합니다. 새로고침하면 데이터가 초기화됩니다.</footer>
    </div>

    <HabitStateSheet key={`${habitSheet.habit?.id ?? "none"}-${date}-${habitSheet.open}-${selectedLog(habitSheet.habit?.id ?? "").state}`} habit={habitSheet.habit} value={habitSheet.habit ? selectedLog(habitSheet.habit.id) : { state: "unknown", causes: [] }} open={habitSheet.open} saving={habitSheet.habit ? Boolean(saving[logKey(habitSheet.habit.id, date)]) : false} onOpenChange={(open) => setHabitSheet((current) => ({ ...current, open }))} onSave={(state, causes) => { if (!habitSheet.habit) return; void saveHabit(habitSheet.habit.id, state, causes); setHabitSheet((current) => ({ ...current, open: false })); }} />
    <TaskSheet key={`${taskSheet.open}-${taskSheet.task?.id ?? "new"}`} open={taskSheet.open} initial={taskSheet.task} dirty={Boolean(taskSheet.dirty)} onDirtyChange={(dirty) => setTaskSheet((current) => ({ ...current, dirty }))} error={errors[taskSheet.task?.id ?? "new-task"]} onOpenChange={(open) => setTaskSheet((current) => ({ ...current, open }))} onSave={(draft) => void saveTask(draft)} onDelete={taskSheet.task ? () => void deleteTask(taskSheet.task!) : undefined} busy={Boolean(saving[taskSheet.task?.id ?? "new-task"])} />
    <Toast message={toast?.message ?? ""} undo={Boolean(toast?.undo)} onUndo={toast?.undo} onClose={() => setToast(null)} />
    <MobileNav active="life" />
  </main>;
}

function Panel({ title, subtitle, action, icon, children }: { title: string; subtitle?: string; action?: ReactNode; icon?: ReactNode; children: ReactNode }) {
  return <section className="rounded-3xl border border-white/10 bg-card p-4 shadow-sm sm:p-5"><header className="mb-4 flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="flex items-center gap-2 font-semibold">{icon && <span className="text-primary">{icon}</span>}{title}</h2>{subtitle && <p className="mt-1 text-sm leading-6 text-muted-foreground">{subtitle}</p>}</div>{action}</header>{children}</section>;
}
