"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, LoaderCircle, Plus } from "lucide-react";
import * as M from "@/lib/personal-os/model.mjs";
import { createHttpAdapter, describeApiError, parseFaultSpec } from "@/lib/personal-os/http-adapter.mjs";
import ExperimentSettings from "./experiment-settings";
import { cx, HabitRow, Segmented, TaskRow, TaskSheet, ToastBar } from "./ui";
import { DecisionPanel, HabitsWeekGrid, InsightsPanel, ReflectionPanel, reflectionStatusText } from "./views";
import {
  HABIT_STATE_META, parseTab, TAB_OPTIONS,
  type Decision, type Habit, type HabitLog, type HabitState, type Reflection, type RowStatus, type SheetState,
  type Snapshot, type Tab, type Task, type TaskDraft, type TaskFilter, type TextSaveStatus, type Toast,
} from "./types";

type Adapter = ReturnType<typeof createHttpAdapter>;
type ErrorInfo = ReturnType<typeof describeApiError>;
type Props = { draftScope: string; today: string; initialTab: Tab; initialDate: string; hour: number; signInHref: string };

const HABITS = M.HABITS as unknown as Habit[];
// Live drafts use their own prefix so leftover DEMO drafts are never offered as real text.
const DRAFT_PREFIX = "personal-os:live:";
// Local-only failure reproduction (inactive in production builds). In DevTools:
//   localStorage.setItem("personal-os:fault", "writes:500")   // network | 400 | 401 | 404 | 409 | 500, "writes:" = saves only
//   localStorage.removeItem("personal-os:fault")
const FAULT_KEY = "personal-os:fault";
const UNDO_MS = 5000;
const SAVED_MS = 1500;

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `m-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function localFault(method: string) {
  if (process.env.NODE_ENV === "production") return null;
  let spec: string | null = null;
  try { spec = window.localStorage.getItem(FAULT_KEY); } catch { /* storage unavailable */ }
  return parseFaultSpec(spec)?.(method) ?? null;
}
function readLocal<T>(scope: string, key: string): T | null {
  try { const raw = window.localStorage.getItem(DRAFT_PREFIX + scope + ":" + key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function writeLocal(scope: string, key: string, value: unknown) {
  try {
    if (value == null) window.localStorage.removeItem(DRAFT_PREFIX + scope + ":" + key);
    else window.localStorage.setItem(DRAFT_PREFIX + scope + ":" + key, JSON.stringify(value));
  } catch { /* storage unavailable: draft stays in memory only */ }
}
function readLocalReflections(scope: string): Record<string, Reflection> {
  const drafts: Record<string, Reflection> = {};
  try {
    const prefix = `${DRAFT_PREFIX}${scope}:reflection:`;
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      const day = key?.startsWith(prefix) ? key.slice(prefix.length) : null;
      if (!day || !M.isIsoDate(day)) continue;
      const value = readLocal<Reflection>(scope, `reflection:${day}`);
      if (value) drafts[day] = M.normalizeReflection(value) as Reflection;
    }
  } catch { /* storage unavailable */ }
  return drafts;
}
function omit<T>(record: Record<string, T>, key: string) {
  const next = { ...record };
  delete next[key];
  return next;
}

export default function PersonalOs({ draftScope, today: initialToday, initialTab, initialDate, hour, signInHref }: Props) {
  const [today, setToday] = useState(initialToday);
  const fetchSequence = useRef(0);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [adapter] = useState<Adapter>(() => createHttpAdapter({ fault: localFault }));
  const [habits, setHabits] = useState<Habit[]>(HABITS);
  const [experiment, setExperiment] = useState(M.EXPERIMENT);
  const minDate: string = M.firstNavigableDate(experiment);

  // ---- snapshot (kept in a ref too, so rollbacks always use the latest value) ----
  const snapRef = useRef<Snapshot | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<ErrorInfo | null>(null);
  const update = useCallback((fn: (s: Snapshot) => Snapshot) => {
    if (!snapRef.current) return;
    snapRef.current = fn(snapRef.current);
    setSnapshot(snapRef.current);
  }, []);
  const [reflectionDrafts, setReflectionDrafts] = useState<Record<string, Reflection>>({});
  const [decisionDraft, setDecisionDraft] = useState<Decision | null>(null);
  const fetchSnapshot = useCallback((selectedDate?: string) => {
    const sequence = ++fetchSequence.current;
    adapter.load(selectedDate).then(
      (data) => {
        if (sequence !== fetchSequence.current) return;
        snapRef.current = data as Snapshot;
        setSnapshot(data as Snapshot);
        const session = adapter.getSession();
        if (session?.today) setToday(session.today);
        if (session?.habits) setHabits(session.habits as Habit[]);
        if (session?.period) setExperiment(session.period as typeof M.EXPERIMENT);
        // Restore unsaved local drafts (browser only) after the data arrives.
        setReflectionDrafts(readLocalReflections(draftScope));
        setDecisionDraft(readLocal<Decision>(draftScope, "decision"));
        setLoadState("ready");
        setLoadError(null);
      },
      (error) => {
        if (sequence !== fetchSequence.current) return;
        const info = describeApiError(error);
        // A failed refresh keeps the data already on screen instead of blanking it.
        if (snapRef.current) { setLoadState("ready"); setLoadError(info); return; }
        setLoadError(info);
        setLoadState("error");
      },
    );
  }, [adapter, draftScope]);
  useEffect(() => { fetchSnapshot(initialDate); }, [fetchSnapshot, initialDate]);
  const load = () => { setLoadState("loading"); fetchSnapshot(date); };

  // ---- timers, live region, toast ----
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const [live, setLive] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const toastSeq = useRef(0);
  const showToast = (text: string, undo?: () => void, tone?: Toast["tone"]) => {
    const id = ++toastSeq.current;
    setToast({ id, text, undo, tone });
    later(() => setToast((current) => (current?.id === id ? null : current)), UNDO_MS);
    return id;
  };

  // ---- navigation (tab + date in the URL) ----
  const [tab, setTab] = useState<Tab>(initialTab);
  const [date, setDate] = useState<string>(initialDate);
  const [expanded, setExpanded] = useState<string | null>(null);
  const writeUrl = (nextTab: Tab, nextDate: string, mode: "push" | "replace") => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", nextTab);
    if (nextDate === today) url.searchParams.delete("date"); else url.searchParams.set("date", nextDate);
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
  };
  const changeTab = (next: Tab) => { setTab(next); setExpanded(null); writeUrl(next, date, "replace"); };
  const changeDate = (next: string, focusHabit: string | null = null) => {
    const clamped: string = M.clampDate(next, minDate, today);
    setDate(clamped);
    setExpanded(focusHabit);
    if (clamped !== date) { writeUrl(tab, clamped, "push"); fetchSnapshot(clamped); }
  };
  useEffect(() => {
    const onPop = () => {
      const params = new URL(window.location.href).searchParams;
      const nextDate = params.get("date");
      setTab(parseTab(params.get("tab")));
      setDate(nextDate && M.isIsoDate(nextDate) ? M.clampDate(nextDate, minDate, today) : today);
      setExpanded(null);
      setSheet(null);
      fetchSnapshot(nextDate && M.isIsoDate(nextDate) ? M.clampDate(nextDate, minDate, today) : today);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [minDate, today, fetchSnapshot]);

  // Keep focused / scrolled-to elements out from under the sticky header (WCAG 2.4.11).
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const apply = () => { root.style.scrollPaddingTop = `${header.getBoundingClientRect().height + 12}px`; };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(header);
    return () => { observer.disconnect(); root.style.scrollPaddingTop = ""; };
  }, [loadState]);

  // ---- optimistic mutation with row-level status, revert and retry ----
  const [rows, setRows] = useState<Record<string, RowStatus>>({});
  const setRow = (key: string, status?: RowStatus) => setRows((current) => (status ? { ...current, [key]: status } : omit(current, key)));
  // 401 → sign-in link (retry cannot help), 400/404 → reload (the row is stale or invalid),
  // network/409/500 → retry with the same clientMutationId so the server deduplicates it.
  const errorRow = (key: string, info: ErrorInfo, retry: () => void): RowStatus => ({
    kind: "error",
    message: info.message,
    retry: info.retryable ? retry : undefined,
    signInHref: info.signIn ? signInHref : undefined,
    reload: !info.retryable && !info.signIn ? () => { setRow(key); load(); } : undefined,
  });
  function runMutation(key: string, apply: (s: Snapshot) => Snapshot, revert: (s: Snapshot) => Snapshot, call: (mutationId: string) => Promise<unknown>, label: string, onDone?: () => void, mutationId = newId()) {
    if (rows[key]?.kind === "saving") return;
    update(apply);
    setRow(key, { kind: "saving" });
    call(mutationId).then(
      () => {
        setRow(key, { kind: "saved" });
        setLive(`${label} 저장됨`);
        later(() => setRows((current) => (current[key]?.kind === "saved" ? omit(current, key) : current)), SAVED_MS);
        onDone?.();
      },
      (error) => {
        update(revert);
        const info = describeApiError(error);
        setRow(key, errorRow(key, info, () => runMutation(key, apply, revert, call, label, onDone, mutationId)));
        setLive(`${label} 저장 실패. ${info.message}`);
      },
    );
  }

  // ---- habits ----
  const withLog = (key: string, log: HabitLog) => (s: Snapshot): Snapshot => {
    const habitLogs = { ...s.habitLogs };
    if (log.state === "unknown") delete habitLogs[key]; else habitLogs[key] = log;
    return { ...s, habitLogs };
  };
  function setHabit(habit: Habit, day: string, next: HabitState, causes?: string[], isUndo = false) {
    const current = snapRef.current;
    if (!current) return;
    const key: string = M.habitLogKey(habit.id, day);
    const prev = M.getHabitLog(current.habitLogs, habit.id, day) as HabitLog;
    const prevLog: HabitLog = { state: prev.state, causes: prev.causes ?? [] };
    const nextLog: HabitLog = { state: next, causes: next === "failure" ? causes ?? (prev.state === "failure" ? prevLog.causes : []) : [] };
    if (prevLog.state === nextLog.state && JSON.stringify(prevLog.causes) === JSON.stringify(nextLog.causes)) return;
    runMutation(
      `habit:${key}`, withLog(key, nextLog), withLog(key, prevLog),
      (mutationId) => adapter.setHabitLog({ habitId: habit.id, date: day, state: next, causes: nextLog.causes, clientMutationId: mutationId }),
      habit.name,
      () => { if (!isUndo && causes === undefined) showToast(`${habit.name} · ${HABIT_STATE_META[next].label}`, () => setHabit(habit, day, prevLog.state, prevLog.causes, true)); },
    );
  }
  function toggleCause(habit: Habit, day: string, cause: string) {
    const log = M.getHabitLog(snapRef.current?.habitLogs ?? {}, habit.id, day) as HabitLog;
    const causes = log.causes.includes(cause) ? log.causes.filter((item) => item !== cause) : [...log.causes, cause];
    setHabit(habit, day, "failure", causes);
  }

  // ---- tasks ----
  const patchLocal = (id: string, patch: Partial<Task>) => (s: Snapshot): Snapshot => ({ ...s, tasks: s.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)) });
  function toggleTask(task: Task) {
    const done = task.status === "completed";
    const patch: Partial<Task> = done ? { status: "open", completedOn: null } : { status: "completed", completedOn: date };
    const before: Partial<Task> = { status: task.status, completedOn: task.completedOn };
    runMutation(`task:${task.id}`, patchLocal(task.id, patch), patchLocal(task.id, before), (mutationId) => adapter.updateTask(task.id, patch, mutationId), task.title, () =>
      showToast(`${task.title} · ${done ? "완료 취소" : "완료"}`, () =>
        runMutation(`task:${task.id}`, patchLocal(task.id, before), patchLocal(task.id, patch), (mutationId) => adapter.updateTask(task.id, before, mutationId), task.title)));
  }
  /** Resolves to null on success, or the failure description (the temp row is already removed). */
  function createTask(input: { title: string; dueDate: string | null; priority?: boolean; status?: Task["status"] }): Promise<ErrorInfo | null> {
    const tempId = `tmp-${newId()}`;
    const temp: Task = { id: tempId, title: input.title, status: input.status ?? "open", dueDate: input.dueDate, priority: Boolean(input.priority), source: "30일 실험", completedOn: input.status === "completed" ? date : null };
    update((s) => ({ ...s, tasks: [temp, ...s.tasks] }));
    setRow(`task:${tempId}`, { kind: "saving" });
    return adapter.createTask({ ...input, clientMutationId: mutationIdFor(`create:${input.title}`, input) }).then(
      (created) => {
        const task = created as Task;
        delete pendingText.current[`create:${input.title}`];
        update((s) => ({ ...s, tasks: s.tasks.map((item) => (item.id === tempId ? task : item)) }));
        setRow(`task:${tempId}`);
        setRow(`task:${task.id}`, { kind: "saved" });
        later(() => setRows((current) => (current[`task:${task.id}`]?.kind === "saved" ? omit(current, `task:${task.id}`) : current)), SAVED_MS);
        setLive(`${task.title} 추가됨`);
        return null;
      },
      (error) => {
        const info = describeApiError(error);
        update((s) => ({ ...s, tasks: s.tasks.filter((item) => item.id !== tempId) }));
        setRow(`task:${tempId}`);
        setLive(`${input.title} 추가 실패. ${info.message}`);
        return info;
      },
    );
  }
  const loginHint = (info: ErrorInfo) => (info.signIn ? " 로그인이 만료되었습니다 — 다시 로그인한 뒤 시도해 주세요." : info.retryable ? " 다시 시도해 주세요." : " 새로 불러온 뒤 다시 시도해 주세요.");
  const [quick, setQuick] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  async function submitQuick() {
    const title = quick.trim();
    if (!title) return;
    setQuick("");
    setQuickError(null);
    const failure = await createTask({ title, dueDate: date });
    if (failure) { setQuick((current) => current || title); setQuickError(`과제를 추가하지 못했습니다. 입력을 되돌려 두었습니다.${loginHint(failure)}`); }
  }
  const [filter, setFilter] = useState<TaskFilter>("open");

  // ---- task sheet ----
  const openSheet = (task?: Task) => {
    window.history.pushState({ ...window.history.state, personalOsSheet: true }, "", window.location.href);
    setSheet(task
    ? { mode: "edit", taskId: task.id, draft: { title: task.title, dueDate: task.dueDate, status: task.status, priority: task.priority }, saving: false, error: null }
    : { mode: "new", taskId: null, draft: { title: quick.trim(), dueDate: date, status: "open", priority: false }, saving: false, error: null });
  };
  const closeSheet = () => { setSheet(null); if (window.history.state?.personalOsSheet) window.history.back(); };
  function saveSheet() {
    if (!sheet) return;
    const { draft } = sheet;
    setSheet({ ...sheet, saving: true, error: null });
    const fail = (error: unknown) => {
      const info = describeApiError(error);
      setSheet((current) => current && { ...current, saving: false, error: `저장하지 못했습니다 (${info.reason}).` });
    };
    if (sheet.mode === "new") {
      adapter.createTask({ title: draft.title, dueDate: draft.dueDate, priority: draft.priority, status: draft.status, clientMutationId: mutationIdFor("sheet:new", draft) }).then((created) => {
        update((s) => ({ ...s, tasks: [created as Task, ...s.tasks] }));
        if (draft.title.trim() === quick.trim()) setQuick("");
        closeSheet();
        delete pendingText.current["sheet:new"];
        showToast(`${draft.title.trim()} · 추가됨`);
      }, fail);
      return;
    }
    const existing = snapRef.current?.tasks.find((task) => task.id === sheet.taskId);
    const patch = { title: draft.title, dueDate: draft.dueDate, status: draft.status, priority: draft.priority, completedOn: draft.status === "completed" ? existing?.completedOn ?? date : null };
    adapter.updateTask(sheet.taskId!, patch, mutationIdFor(`sheet:${sheet.taskId}`, patch)).then((saved) => {
      update((s) => ({ ...s, tasks: s.tasks.map((task) => (task.id === sheet.taskId ? (saved as Task) : task)) }));
      closeSheet();
      delete pendingText.current[`sheet:${sheet.taskId}`];
      setLive("과제 저장됨");
    }, fail);
  }
  function deleteTask() {
    const current = snapRef.current;
    if (!sheet?.taskId || !current) return;
    const index = current.tasks.findIndex((task) => task.id === sheet.taskId);
    const task = current.tasks[index];
    if (!task) return;
    closeSheet();
    update((s) => ({ ...s, tasks: s.tasks.filter((item) => item.id !== task.id) }));
    const restore = () => update((s) => { const tasks = [...s.tasks]; tasks.splice(Math.min(index, tasks.length), 0, task); return { ...s, tasks }; });
    let undone = false;
    showToast(`${task.title} · 삭제됨`, () => { undone = true; restore(); });
    // Server delete happens only after the undo window closes.
    later(() => {
      if (undone) return;
      adapter.deleteTask(task.id, newId()).catch((error) => {
        const info = describeApiError(error);
        // 404: the task is already gone on the server, so the delete outcome is what the user wanted.
        if (info.status === 404) return;
        restore();
        showToast(`삭제하지 못해 과제를 되살렸습니다 (${info.reason}).`, undefined, "error");
      });
    }, UNDO_MS);
  }

  // ---- reflection (local draft + explicit save) ----
  const [reflectionTab, setReflectionTab] = useState<"daily" | "decision">("daily");
  const [reflectionStatus, setReflectionStatus] = useState<Record<string, TextSaveStatus>>({});
  const [reflectionError, setReflectionError] = useState<Record<string, ErrorInfo>>({});
  // A retry of the exact same text reuses its clientMutationId (contract: retries keep their UUID);
  // edited text is a new user action and gets a new one.
  const pendingText = useRef<Record<string, { body: string; id: string }>>({});
  const mutationIdFor = (slot: string, value: unknown) => {
    const body = JSON.stringify(value);
    const pending = pendingText.current[slot];
    if (pending && pending.body === body) return pending.id;
    const id = newId();
    pendingText.current[slot] = { body, id };
    return id;
  };
  const savedReflection = snapshot?.reflections[date];
  const reflectionDraft = (reflectionDrafts[date] ?? M.normalizeReflection(savedReflection)) as Reflection;
  const reflectionDirty: boolean = M.isReflectionDirty(reflectionDraft, savedReflection);
  function editReflection(patch: Partial<Reflection>) {
    const next = { ...reflectionDraft, ...patch };
    setReflectionDrafts((current) => ({ ...current, [date]: next }));
    writeLocal(draftScope, `reflection:${date}`, next);
  }
  function saveReflection() {
    const day = date;
    const value = reflectionDraft;
    setReflectionStatus((current) => ({ ...current, [day]: "saving" }));
    adapter.saveReflection(day, value, mutationIdFor(`reflection:${day}`, value)).then((saved) => {
      delete pendingText.current[`reflection:${day}`];
      setReflectionError((current) => omit(current, day));
      update((s) => ({ ...s, reflections: { ...s.reflections, [day]: saved as Reflection } }));
      setReflectionDrafts((current) => {
        // Keep anything typed while the request was in flight.
        if (current[day] && JSON.stringify(M.normalizeReflection(current[day])) !== JSON.stringify(saved)) return current;
        writeLocal(draftScope, `reflection:${day}`, null);
        return omit(current, day);
      });
      setReflectionStatus((current) => ({ ...current, [day]: "saved" }));
      setLive("회고 저장됨");
    }, (error) => {
      const info = describeApiError(error);
      setReflectionError((current) => ({ ...current, [day]: info }));
      setReflectionStatus((current) => ({ ...current, [day]: "error" }));
      setLive(`회고 저장 실패 (${info.reason}). 초안은 이 기기에 남아 있습니다`);
    });
  }

  const [decisionStatus, setDecisionStatus] = useState<TextSaveStatus>("idle");
  const [decisionError, setDecisionError] = useState<ErrorInfo | null>(null);
  const savedDecision = snapshot?.decision ?? (M.emptyDecision() as Decision);
  const decisionValue = decisionDraft ?? savedDecision;
  const decisionDirty = JSON.stringify({ ...M.emptyDecision(), ...decisionValue }) !== JSON.stringify({ ...M.emptyDecision(), ...savedDecision });
  function editDecision(key: string, value: string) {
    const next = { ...decisionValue, [key]: value };
    setDecisionDraft(next);
    writeLocal(draftScope, "decision", next);
  }
  function saveDecision() {
    const value = decisionValue;
    setDecisionStatus("saving");
    adapter.saveDecision(value, mutationIdFor("decision", value)).then((result) => {
      delete pendingText.current.decision;
      setDecisionError(null);
      const saved = (result as { decision: Decision; savedAt: string });
      update((s) => ({ ...s, decision: saved.decision, decisionSavedAt: saved.savedAt }));
      setDecisionDraft((current) => {
        if (current && JSON.stringify(current) !== JSON.stringify(value)) return current;
        writeLocal(draftScope, "decision", null);
        return null;
      });
      setDecisionStatus("saved");
      setLive("결정 일지 저장됨");
    }, (error) => {
      const info = describeApiError(error);
      setDecisionError(info);
      setDecisionStatus("error");
      setLive(`결정 일지 저장 실패 (${info.reason}). 초안은 이 기기에 남아 있습니다`);
    });
  }

  // Never silently drop unsaved text.
  const anyDirty = reflectionDirty || decisionDirty || Object.entries(reflectionDrafts).some(([day, draft]) => M.isReflectionDirty(draft, snapshot?.reflections[day]));
  useEffect(() => {
    if (!anyDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [anyDirty]);

  // ---- insights ----
  const [range, setRange] = useState<7 | 30>(7);
  const insights = useMemo(() => snapshot
    ? M.computeInsights({ habits, logs: snapshot.habitLogs, tasks: snapshot.tasks, reflections: snapshot.reflections, endDate: today, range, experiment })
    : null, [snapshot, today, range, habits, experiment]);

  // ---- derived view data ----
  const phase = M.experimentDay(date, experiment) as { phase: "before" | "active" | "ended"; dayN: number | null; daysUntil?: number };
  const window_ = M.timeWindow(hour) as "morning" | "day" | "evening";
  const isToday = date === today;
  const dueLabel = (task: Task) => {
    if (!task.dueDate) return "기한 없음";
    if (task.dueDate === today) return "오늘";
    if (task.dueDate === M.addDays(today, 1)) return "내일";
    return M.formatShortDate(task.dueDate);
  };

  if (loadState === "loading" && !snapshot) {
    return <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-400" role="status"><LoaderCircle aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />불러오는 중…</div>;
  }
  if (loadState === "error" || !snapshot) {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-md rounded-3xl border border-rose-300/20 bg-rose-400/[.05] p-5 text-rose-100">
        <p className="font-semibold">실험 데이터를 불러오지 못했습니다</p>
        {loadError && <p className="mt-1 text-sm text-rose-200/80">{loadError.signIn ? "로그인이 만료되었습니다. 다시 로그인하면 기록이 그대로 보입니다." : loadError.status === 0 ? "네트워크 연결을 확인해 주세요." : loadError.reason}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {loadError?.signIn
            ? <a href={signInHref} className="inline-flex min-h-11 items-center rounded-xl border border-rose-200/30 px-4 text-sm font-bold">다시 로그인</a>
            : <button type="button" onClick={load} className="min-h-11 rounded-xl border border-rose-200/30 px-4 text-sm font-bold">다시 시도</button>}
        </div>
      </div>
    );
  }

  const logs = snapshot.habitLogs;
  const dayTasks: Task[] = tab === "today" ? M.tasksForDay(snapshot.tasks, date, today) : M.filterTasks(snapshot.tasks, filter, today);
  const counts = M.taskCounts(snapshot.tasks, today) as Record<TaskFilter, number>;
  const habitStates = habits.map((habit) => M.getHabitState(logs, habit.id, date) as HabitState);
  const unknownCount = habitStates.filter((state) => state === "unknown").length;
  const doneCount = habitStates.filter((state) => state === "success").length;
  const morningChecked = habits.filter((habit, index) => habit.slot === "morning" && habitStates[index] !== "unknown").length;
  const failedHabits = habits.filter((_, index) => habitStates[index] === "failure").map((habit) => habit.name);
  const priorityTask = snapshot.tasks.find((task) => task.priority && task.status !== "completed");
  const reflectionState = reflectionStatusText(reflectionStatus[date] ?? "idle", reflectionDirty, Boolean(savedReflection));
  const reflectionFilled: number = M.reflectionFilledCount(reflectionDraft);
  const showTasks = tab === "today" || tab === "tasks";
  const showHabits = tab === "today" || tab === "habits";
  const dueOptions: Array<{ value: string | null; label: string }> = [{ value: date, label: isToday ? "오늘" : M.formatShortDate(date) }, { value: M.addDays(date, 1), label: isToday ? "내일" : M.formatShortDate(M.addDays(date, 1)) }, { value: null, label: "기한 없음" }];
  if (sheet && sheet.draft.dueDate && !dueOptions.some((option) => option.value === sheet.draft.dueDate)) dueOptions.unshift({ value: sheet.draft.dueDate, label: M.formatShortDate(sheet.draft.dueDate) });

  const taskSection = showTasks && (
    <section aria-labelledby="tasks-heading" className="space-y-2">
      <div className="flex items-baseline justify-between px-1">
        <h2 id="tasks-heading" className="text-[15px] font-bold">{tab === "today" ? (isToday ? "오늘 할 일" : `${M.formatShortDate(date)} 할 일`) : "과제"}</h2>
        {tab === "today" && <span className="text-xs text-slate-400">{dayTasks.filter((task) => task.status !== "completed").length}개 남음{counts.overdue ? ` · 기한 초과 ${counts.overdue}` : ""}</span>}
      </div>
      {tab === "tasks" && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="과제 필터">
          {([["open", "진행 중"], ["overdue", "기한 초과"], ["on_hold", "보류"], ["completed", "완료"]] as Array<[TaskFilter, string]>).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={cx("min-h-11 shrink-0 rounded-full border px-3 text-[13px] font-semibold transition-colors duration-150 motion-reduce:transition-none", filter === value ? "border-cyan-400 bg-cyan-400/14 text-cyan-100" : "border-white/14 text-slate-300 hover:bg-white/5")}>{label} {counts[value]}</button>
          ))}
        </div>
      )}
      <form className="flex gap-1.5" onSubmit={(event) => { event.preventDefault(); void submitQuick(); }}>
        <label htmlFor="quick-add" className="sr-only">빠른 과제 추가</label>
        <input
          id="quick-add"
          value={quick}
          onChange={(event) => { setQuick(event.target.value); if (quickError) setQuickError(null); }}
          placeholder={`+ 과제 추가 (Enter · 기한 ${isToday ? "오늘" : M.formatShortDate(date)})`}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-dashed border-slate-700 bg-transparent px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-300 focus-visible:outline-none"
        />
        <button type="button" onClick={() => openSheet()} aria-label="세부 정보와 함께 과제 추가" className="grid h-11 w-11 place-items-center rounded-xl border border-white/12 text-slate-300 hover:bg-white/5"><Plus aria-hidden className="h-4 w-4" /></button>
      </form>
      {quickError && <p role="alert" className="px-1 text-xs text-rose-300">{quickError}</p>}
      <ul className="overflow-hidden rounded-3xl border border-white/7 bg-[#0b1729]">
        {dayTasks.map((task) => (
          <TaskRow key={task.id} title={task.title} source={task.priorityLevel === "critical" ? `${task.source} · Critical` : task.source} dueLabel={dueLabel(task)} status={task.status} priority={task.priority} overdueDays={M.overdueDays(task, today)} rowStatus={rows[`task:${task.id}`]} onToggle={() => toggleTask(task)} onEdit={() => openSheet(task)} />
        ))}
        {dayTasks.length === 0 && <li className="px-4 py-5 text-sm text-slate-400">{tab === "today" ? "이 날짜의 할 일이 없습니다. 위에서 바로 추가할 수 있어요." : "이 조건의 과제가 없습니다."}</li>}
      </ul>
    </section>
  );

  const habitSection = showHabits && (
    <section aria-labelledby="habits-heading" className="space-y-2">
      <div className="flex items-baseline justify-between px-1">
        <h2 id="habits-heading" className="text-[15px] font-bold">습관{!isToday && ` · ${M.formatShortDate(date)}`}</h2>
        <span className="text-xs text-slate-400">완료 {doneCount} · 미확인 {unknownCount} / {habits.length}</span>
      </div>
      <ul className="overflow-hidden rounded-3xl border border-white/7 bg-[#0b1729]">
        {habits.map((habit, index) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            log={M.getHabitLog(logs, habit.id, date) as HabitLog}
            streak={M.streakBefore(logs, habit.id, date)}
            expanded={expanded === habit.id}
            status={rows[`habit:${M.habitLogKey(habit.id, date)}`]}
            onTap={() => setHabit(habit, date, M.nextOneTapState(habitStates[index]) as HabitState)}
            onToggleExpand={() => setExpanded((current) => (current === habit.id ? null : habit.id))}
            onPick={(state) => setHabit(habit, date, state)}
            onToggleCause={(cause) => toggleCause(habit, date, cause)}
          />
        ))}
      </ul>
    </section>
  );

  return (
    <div className="pb-6">
      <div ref={headerRef} className="sticky top-0 z-40 -mx-4 border-b border-white/8 bg-[#091426]/92 px-4 pb-3 pt-2 backdrop-blur-lg sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href="/life#projects" className="inline-flex min-h-11 items-center gap-1 rounded-xl pr-2 text-sm text-slate-400 hover:text-slate-100"><ArrowLeft aria-hidden className="h-4 w-4" />나의 삶</Link>
          <p className="min-w-0 flex-1 truncate text-sm font-bold"><span className="hidden text-slate-400 sm:inline">{M.EXPERIMENT.goalTitle} · </span>{M.EXPERIMENT.title}</p>
        </div>
        <div className="mt-1 flex items-center gap-1">
          <button type="button" aria-label="이전 날짜" disabled={date <= minDate} onClick={() => changeDate(M.addDays(date, -1))} className="grid h-11 w-11 place-items-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-30"><ChevronLeft aria-hidden className="h-5 w-5" /></button>
          <div className="flex-1 text-center">
            <p className="text-[17px] font-extrabold tabular-nums">{M.dayLabel(date, experiment)}</p>
            <label className="relative inline-flex cursor-pointer items-center text-xs text-slate-400 hover:text-slate-200">
              {M.formatKoreanDate(date)}{isToday && " · 오늘"}
              <input type="date" aria-label="날짜 선택" min={minDate} max={today} value={date} onChange={(event) => { if (M.isIsoDate(event.target.value)) changeDate(event.target.value); }} className="absolute inset-0 cursor-pointer opacity-0" />
            </label>
          </div>
          <button type="button" aria-label="다음 날짜" disabled={date >= today} onClick={() => changeDate(M.addDays(date, 1))} className="grid h-11 w-11 place-items-center rounded-xl text-slate-300 hover:bg-white/5 disabled:opacity-30"><ChevronRight aria-hidden className="h-5 w-5" /></button>
        </div>
        <div className="mt-1"><Segmented<Tab> label="Personal OS 섹션" options={TAB_OPTIONS} value={tab} onChange={changeTab} /></div>
      </div>

      {!isToday && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-300/25 bg-amber-300/[.08] py-1.5 pl-4 pr-1.5 text-[13px] text-amber-200">
          <span className="flex-1">{M.formatKoreanDate(date)} 기록 수정 중</span>
          <button type="button" onClick={() => changeDate(today)} className="min-h-11 rounded-xl border border-amber-300/45 px-3 font-bold hover:bg-amber-300/10">오늘로</button>
        </div>
      )}
      {phase.phase === "before" && <p className="mt-3 rounded-2xl border border-dashed border-slate-600 px-4 py-3 text-[13px] text-slate-300">실험 시작 전 준비 기간입니다 (D-{phase.daysUntil}). 기록은 남길 수 있지만 7일·30일 통계에는 포함되지 않습니다.</p>}
      {phase.phase === "ended" && <p className="mt-3 rounded-2xl border border-dashed border-cyan-300/30 px-4 py-3 text-[13px] text-slate-300">첫 30일 실험이 끝났습니다. Insights에서 30일 리뷰를 확인하세요.</p>}

      {loadError && <p role="alert" className="mt-3 rounded-xl border border-rose-300/30 p-3 text-sm text-rose-200">새로 불러오지 못했습니다 ({loadError.reason}). 기존 값은 유지됩니다. <button type="button" onClick={load} className="min-h-11 underline">다시 불러오기</button></p>}
      <div className="mt-4 space-y-4">
        {tab === "today" && isToday && phase.phase === "active" && (
          <section aria-label="지금 할 일" className="rounded-3xl border border-cyan-300/18 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,.08),transparent_45%),#0b1729] p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-xs font-bold tracking-[.06em] text-cyan-300">{window_ === "evening" ? "저녁 3분" : window_ === "morning" ? "아침 1분" : "낮 · 빠른 실행"}</p>
              <p className="text-xs text-slate-400">{window_ === "evening" ? "남은 습관 → 회고" : window_ === "morning" ? "우선순위 → 아침 습관" : "체크하고 계속하기"}</p>
            </div>
            {window_ === "evening" ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <p className="flex-1 text-[15px]">미확인 습관 {unknownCount}개 · 회고 {reflectionFilled}/6<span className="mt-0.5 block text-[13px] text-slate-400">실패도 기록입니다. 이유는 선택 사항이에요.</span></p>
                <button type="button" onClick={() => { setReflectionTab("daily"); changeTab("reflection"); }} className="min-h-11 rounded-xl bg-cyan-400 px-4 text-[13px] font-extrabold text-[#07101f]">회고 쓰기</button>
              </div>
            ) : (
              <p className="mt-2 text-[15px]">{priorityTask ? `★ ${priorityTask.title}` : "최우선 과제를 하나 정해 보세요 (⋯ → 최우선 지정)"}<span className="mt-0.5 block text-[13px] text-slate-400">아침 습관 {morningChecked}/2 기록됨</span></p>
            )}
          </section>
        )}

        {tab === "today" ? (
          <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr] lg:items-start [&>*]:min-w-0">
            <div className={cx("space-y-4", window_ === "evening" && isToday && "lg:order-2")}>{taskSection}</div>
            <div className={cx("space-y-4", window_ === "evening" && isToday && "order-first lg:order-1")}>
              {habitSection}
              <button type="button" onClick={() => { setReflectionTab("daily"); changeTab("reflection"); }} className="flex min-h-16 w-full items-center gap-3 rounded-3xl border border-dashed border-violet-300/45 bg-violet-300/[.06] px-4 py-3 text-left">
                <span className="flex-1"><span className="block text-[15px] font-bold">{isToday ? (window_ === "evening" ? "저녁 회고 쓰기" : "오늘 회고") : `${M.formatShortDate(date)} 회고`}</span><span className={cx("block text-xs", reflectionState.tone)}>{reflectionState.text} · {reflectionFilled}/6</span></span>
                <ArrowRight aria-hidden className="h-5 w-5 text-violet-300" />
              </button>
            </div>
          </div>
        ) : null}

        {tab === "tasks" && <>{taskSection}<ExperimentSettings mode="tasks" adapter={adapter} habits={habits} today={today} onSaved={load} /></>}
        {tab === "habits" && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr] lg:items-start [&>*]:min-w-0">
            <HabitsWeekGrid habits={habits} logs={logs} selected={date} today={today} minDate={minDate} onPick={(day, habitId) => changeDate(day, habitId)} />
            <div className="space-y-3">{habitSection}<ExperimentSettings mode="habits" adapter={adapter} habits={habits} today={today} onSaved={load} /></div>
          </div>
        )}

        {tab === "reflection" && (
          <div className="mx-auto max-w-2xl space-y-3">
            <Segmented<"daily" | "decision"> label="회고 종류" value={reflectionTab} onChange={setReflectionTab} options={[{ value: "daily", label: "일일 회고" }, { value: "decision", label: "결정 일지" }]} />
            {reflectionTab === "daily" ? (
              <ReflectionPanel
                date={date}
                draft={reflectionDraft}
                dirty={reflectionDirty}
                hasSaved={Boolean(savedReflection)}
                status={reflectionStatus[date] ?? "idle"}
                failedHabits={failedHabits}
                onEdit={editReflection}
                onSave={saveReflection}
                onTomorrowTask={async (title) => { const failure = await createTask({ title, dueDate: M.addDays(date, 1) }); showToast(failure ? `과제를 추가하지 못했습니다 (${failure.reason}).${loginHint(failure)}` : `${M.formatShortDate(M.addDays(date, 1))} 과제로 추가됨`, undefined, failure ? "error" : "default"); }}
                errorText={reflectionError[date] ? reflectionError[date].reason : null}
                signInHref={reflectionError[date]?.signIn ? signInHref : null}
              />
            ) : (
              <DecisionPanel draft={decisionValue} dirty={decisionDirty} hasSaved={Boolean(snapshot.decisionSavedAt)} status={decisionStatus} errorText={decisionError?.reason ?? null} signInHref={decisionError?.signIn ? signInHref : null} onEdit={editDecision} onSave={saveDecision} />
            )}
          </div>
        )}

        {tab === "insights" && insights && (
          <div className="mx-auto max-w-2xl">
            <InsightsPanel habits={habits} insights={insights} range={range} onRange={setRange} today={today} onCreateAction={(title) => createTask({ title, dueDate: M.addDays(today, 1) }).then((failure) => failure === null)} />
          </div>
        )}
      </div>


      {sheet && <TaskSheet sheet={sheet} dueOptions={dueOptions} onChange={(patch: Partial<TaskDraft>) => setSheet((current) => current && { ...current, draft: { ...current.draft, ...patch }, error: null })} onClose={closeSheet} onSave={saveSheet} onDelete={deleteTask} />}
      <ToastBar toast={toast} onUndo={() => { toast?.undo?.(); setToast(null); }} onDismiss={() => setToast(null)} />
      <div aria-live="polite" className="sr-only">{live}</div>
    </div>
  );
}
