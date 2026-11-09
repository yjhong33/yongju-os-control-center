"use client";
import {radioKeys} from "./radio-keys";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import AppShell from "../app-shell";
import { Toast } from "../feedback";
import { useTabSwipe } from "../tab-swipe";
import * as M from "@/lib/personal-os/model.mjs";
import { describeApiError } from "@/lib/personal-os/http-adapter.mjs";
import { DEFAULT_TASK_SOURCE } from "@/lib/personal-os/experiment-content.mjs";
import { createAdapter } from "./data-source";
import { HabitRow, Sheet, TaskRow, WeekGrid, longDate, shortDate } from "./parts";
import { DecisionPanel, HabitSheetBody, InsightsPanel, RecurrencePanel, ReflectionPanel, TaskSheetBody, WeeklyReflectionCard, textStatus, type TaskDraft } from "./panels";
import {
  HABIT_STATE_META, TABS, parseTab,
  type Decision, type ErrorInfo, type Habit, type HabitLog, type HabitSlot, type HabitState, type PersonalOsAdapter, type RecurrenceRule, type Reflection,
  describeRule, type RowStatus, type Snapshot, type Tab, type Task, type TaskFilter, type TaskPatch, type TextSaveStatus,
} from "./types";

const DRAFT_PREFIX = "personal-os:live-draft:";
const UNDO_MS = 5000;
const SAVED_MS = 1400;
const newId = () => crypto.randomUUID();
const omit = <T,>(record: Record<string, T>, key: string) => { const next = { ...record }; delete next[key]; return next; };

function readDraft<T>(scope: string, key: string): T | null { try { const raw = localStorage.getItem(DRAFT_PREFIX + scope + ":" + key); return raw ? JSON.parse(raw) as T : null; } catch { return null; } }
function writeDraft(scope: string, key: string, value: unknown) { try { if (value == null) localStorage.removeItem(DRAFT_PREFIX + scope + ":" + key); else localStorage.setItem(DRAFT_PREFIX + scope + ":" + key, JSON.stringify(value)); } catch { /* storage off: draft stays in memory */ } }
function readReflectionDrafts(scope: string): Record<string, Reflection> {
  const out: Record<string, Reflection> = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? "";
      const day = key.startsWith(`${DRAFT_PREFIX}${scope}:reflection:`) ? key.slice(`${DRAFT_PREFIX}${scope}:reflection:`.length) : "";
      if (!M.isIsoDate(day)) continue;
      const value = readDraft<Reflection>(scope, `reflection:${day}`);
      if (value) out[day] = M.normalizeReflection(value) as Reflection;
    }
  } catch { /* storage off */ }
  return out;
}

type SheetState =
  | { kind: "task"; mode: "new" | "edit"; taskId: string | null; draft: TaskDraft; saving: boolean; error: string | null }
  | { kind: "habit"; habitId: string | null; saving: boolean; error: string | null };
type ReflectionKind = "daily" | "decision";
const parseKind = (value: string | null): ReflectionKind => (value === "decision" ? "decision" : "daily");
type ToastState = { id: number; text: string; undo?: () => void };
type TaskSort = "smart" | "due" | "newest";
/** smart = model order (top priority, overdue, then due date); due = due date, no date last; newest = API order (newest first). */
function sortList(filtered: Task[], all: Task[], sort: TaskSort): Task[] {
  if (sort === "smart") return filtered;
  if (sort === "due") return [...filtered].sort((a, b) => (a.dueDate ?? "9999-99-99").localeCompare(b.dueDate ?? "9999-99-99"));
  const ids = new Set(filtered.map(t => t.id));
  return all.filter(t => ids.has(t.id));
}

/**
 * Personal OS · first 30-day experiment (/projects/experiment). Curlio v2 shell and tokens; 5 Korean tabs like a project
 * detail (pt= in the URL, swipe between tabs). Every change is optimistic with a row-level Saving → Saved, and a failure
 * restores the previous value and offers the action that can help. Reflection and decision text are saved explicitly and
 * kept as a device draft until the server confirms.
 */
export default function PersonalOsScreen({ onBack, projectTitles = [] }: { onBack?: () => void; projectTitles?: string[] }) {
  const [today, setToday] = useState(() => M.kstToday(new Date()) as string);
  const [period, setPeriod] = useState(M.EXPERIMENT);
  const [draftScope, setDraftScope] = useState("");
  const hour = useMemo(() => M.kstHour(new Date()) as number, []);
  const minDate = M.firstNavigableDate(period) as string;
  const [adapter] = useState<PersonalOsAdapter>(() => createAdapter());
  const signInHref = typeof window === "undefined" ? "/auth/login" : `/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`;

  // ---- URL state: pt (tab) and date ----
  const readUrl = useCallback(() => {
    const params = new URL(window.location.href).searchParams;
    const day = params.get("date");
    return { tab: parseTab(params.get("pt")), date: day && M.isIsoDate(day) ? M.clampDate(day, minDate, today) as string : today, kind: parseKind(params.get("kind")) };
  }, [minDate, today]);
  const [tab, setTab] = useState<Tab>(() => readUrl().tab);
  const [date, setDate] = useState<string>(() => readUrl().date);
  const [reflectionKind, setReflectionKind] = useState<ReflectionKind>(() => readUrl().kind);
  const dateLoad = useRef(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const writeUrl = (nextTab: Tab, nextDate: string, mode: "push" | "replace", nextKind: ReflectionKind = reflectionKind) => {
    const url = new URL(window.location.href);
    url.searchParams.set("pt", nextTab);
    // kind=decision deep-links the Decision journal inside 회고; it is dropped on other tabs.
    if (nextTab === "reflection" && nextKind === "decision") url.searchParams.set("kind", "decision"); else url.searchParams.delete("kind");
    if (nextDate === today) url.searchParams.delete("date"); else url.searchParams.set("date", nextDate);
    if (mode === "push") window.history.pushState(null, "", url); else window.history.replaceState(window.history.state, "", url);
  };
  const changeTab = (next: Tab) => { if (next === tab) return; setTab(next); setExpanded(null); writeUrl(next, date, "replace"); };
  const changeDate = (next: string, focusHabit: string | null = null) => {
    const clamped = M.clampDate(next, minDate, today) as string;
    setDate(clamped); setExpanded(focusHabit);
    const ticket = ++dateLoad.current;
    adapter.load(clamped).then(data => { if(ticket !== dateLoad.current) return; snapRef.current=data; setSnapshot(data); }, () => { if(ticket === dateLoad.current) showToast("Couldn’t load this date. Try refreshing."); });
    if (clamped !== date) writeUrl(tab, clamped, "push");
  };
  useEffect(() => {
    const onPop = () => { const u = readUrl(); setTab(u.tab); setDate(u.date); setReflectionKind(u.kind); setExpanded(null); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [readUrl]);

  // ---- data ----
  const snapRef = useRef<Snapshot | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<ErrorInfo | null>(null);
  const [reflectionDrafts, setReflectionDrafts] = useState<Record<string, Reflection>>({});
  const [decisionDraft, setDecisionDraft] = useState<Decision | null>(null);
  const update = useCallback((fn: (s: Snapshot) => Snapshot) => { if (!snapRef.current) return; snapRef.current = fn(snapRef.current); setSnapshot(snapRef.current); }, []);

  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const [live, setLive] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const showToast = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now() + Math.random(), text, undo }), [setToast]);

  const fetchAll = useCallback(() => {
    Promise.all([adapter.load(), adapter.getHabits()]).then(async ([initial, list]) => {
      const meta = adapter.getSession();
      if (!meta) throw new Error("Missing server metadata");
      setToday(meta.today); setPeriod(meta.period); setDraftScope(meta.projectId);
      const selected = new URL(window.location.href).searchParams.get("date");
      const selectedDate = selected && M.isIsoDate(selected) ? M.clampDate(selected, M.firstNavigableDate(meta.period), meta.today) as string : meta.today;
      const data = selectedDate === meta.today ? initial : await adapter.load(selectedDate);
      setDate(selectedDate);
      snapRef.current = data; setSnapshot(data); setHabits([...list].sort((a, b) => a.order - b.order));
      setReflectionDrafts(readReflectionDrafts(meta.projectId)); setDecisionDraft(readDraft<Decision>(meta.projectId, "decision"));
      setLoadState("ready"); setLoadError(null);
    }).catch(error => {
      const info = describeApiError(error) as ErrorInfo;
      // A failed refresh keeps what is already on screen.
      if (snapRef.current) { setLoadState("ready"); showToast(`Couldn’t refresh (${info.reason}).`); return; }
      setLoadError(info); setLoadState("error");
    });
  }, [adapter, showToast]);
  useEffect(() => { fetchAll(); }, [fetchAll]);
  const reload = () => { setLoadState(s => (s === "error" ? "loading" : s)); fetchAll(); };

  // ---- optimistic mutation with row status ----
  const [rows, setRows] = useState<Record<string, RowStatus>>({});
  const setRow = (key: string, status?: RowStatus) => setRows(cur => (status ? { ...cur, [key]: status } : omit(cur, key)));
  const errorRow = (key: string, info: ErrorInfo, retry: () => void): RowStatus => ({
    kind: "error", message: info.message,
    retry: info.retryable ? retry : undefined,
    signInHref: info.signIn ? signInHref : undefined,
    reload: !info.retryable && !info.signIn ? () => { setRow(key); reload(); } : undefined,
  });
  function runMutation(key: string, apply: (s: Snapshot) => Snapshot, revert: (s: Snapshot) => Snapshot, call: (mutationId: string) => Promise<unknown>, label: string, onDone?: () => void, mutationId = newId()) {
    update(apply);
    setRow(key, { kind: "saving" });
    call(mutationId).then(() => {
      setRow(key, { kind: "saved" }); setLive(`${label} saved`);
      later(() => setRows(cur => (cur[key]?.kind === "saved" ? omit(cur, key) : cur)), SAVED_MS);
      onDone?.();
    }, error => {
      update(revert);
      const info = describeApiError(error) as ErrorInfo;
      // A retry keeps the same clientMutationId so the server can deduplicate it.
      setRow(key, errorRow(key, info, () => runMutation(key, apply, revert, call, label, onDone, mutationId)));
      setLive(`${label} not saved. ${info.message}`);
    });
  }

  // ---- habits ----
  const withLog = (key: string, log: HabitLog) => (s: Snapshot): Snapshot => {
    const habitLogs = { ...s.habitLogs };
    if (log.state === "unknown") delete habitLogs[key]; else habitLogs[key] = log;
    return { ...s, habitLogs };
  };
  function setHabit(habit: Habit, day: string, next: HabitState, causes?: string[], isUndo = false) {
    const current = snapRef.current; if (!current) return;
    const key = M.habitLogKey(habit.id, day) as string;
    const prev = M.getHabitLog(current.habitLogs, habit.id, day) as HabitLog;
    const prevLog: HabitLog = { state: prev.state, causes: prev.causes ?? [] };
    const nextLog: HabitLog = { state: next, causes: next === "failure" ? causes ?? (prev.state === "failure" ? prevLog.causes : []) : [] };
    if (prevLog.state === nextLog.state && JSON.stringify(prevLog.causes) === JSON.stringify(nextLog.causes)) return;
    runMutation(`habit:${key}`, withLog(key, nextLog), withLog(key, prevLog),
      mid => adapter.setHabitLog({ habitId: habit.id, date: day, state: next, causes: nextLog.causes, clientMutationId: mid }), habit.short,
      () => { if (!isUndo && causes === undefined) showToast(`${habit.short} · ${HABIT_STATE_META[next].label}`, () => setHabit(habit, day, prevLog.state, prevLog.causes, true)); });
  }
  const toggleCause = (habit: Habit, day: string, cause: string) => {
    const log = M.getHabitLog(snapRef.current?.habitLogs ?? {}, habit.id, day) as HabitLog;
    setHabit(habit, day, "failure", log.causes.includes(cause) ? log.causes.filter(c => c !== cause) : [...log.causes, cause]);
  };

  // ---- tasks ----
  const patchLocal = (id: string, patch: Partial<Task>) => (s: Snapshot): Snapshot => ({ ...s, tasks: s.tasks.map(t => (t.id === id ? { ...t, ...patch } : t)) });
  function toggleTask(task: Task) {
    const done = task.status === "completed";
    const patch: TaskPatch = done ? { status: "open", completedOn: null } : { status: "completed", completedOn: date };
    const before: TaskPatch = { status: task.status, completedOn: task.completedOn };
    runMutation(`task:${task.id}`, patchLocal(task.id, patch), patchLocal(task.id, before), mid => adapter.updateTask(task.id, patch, mid), task.title, () =>
      showToast(`${task.title} · ${done ? "reopened" : "done"}`, () => runMutation(`task:${task.id}`, patchLocal(task.id, before), patchLocal(task.id, patch), mid => adapter.updateTask(task.id, before, mid), task.title)));
  }
  /** null on success; the failure description otherwise (the temporary row is already gone). */
  function createTask(input: { title: string; dueDate: string | null; priority?: boolean; status?: Task["status"] }): Promise<ErrorInfo | null> {
    const tempId = `tmp-${newId()}`;
    const temp: Task = { id: tempId, title: input.title, status: input.status ?? "open", dueDate: input.dueDate, priority: Boolean(input.priority), source: DEFAULT_TASK_SOURCE, completedOn: input.status === "completed" ? date : null };
    update(s => ({ ...s, tasks: [temp, ...s.tasks] }));
    setRow(`task:${tempId}`, { kind: "saving" });
    const mid = mutationIdFor("task:quick", input);
    return adapter.createTask({ ...input, clientMutationId: mid }).then(task => {
      if(pendingText.current["task:quick"]?.id===mid) delete pendingText.current["task:quick"];
      update(s => ({ ...s, tasks: s.tasks.filter(t=>t.id!==task.id).map(t => (t.id === tempId ? task : t)) }));
      setRow(`task:${tempId}`); setRow(`task:${task.id}`, { kind: "saved" });
      later(() => setRows(cur => (cur[`task:${task.id}`]?.kind === "saved" ? omit(cur, `task:${task.id}`) : cur)), SAVED_MS);
      setLive(`${task.title} added`);
      return null;
    }, error => {
      const info = describeApiError(error) as ErrorInfo;
      update(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== tempId) }));
      setRow(`task:${tempId}`); setLive(`${input.title} not added. ${info.message}`);
      return info;
    });
  }
  const hint = (info: ErrorInfo) => (info.signIn ? " Sign in again, then try." : info.retryable ? " Try again." : " Reload, then try again.");
  const [quick, setQuick] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  async function submitQuick() {
    const title = quick.trim(); if (!title) return;
    setQuick(""); setQuickError(null);
    const failure = await createTask({ title, dueDate: date });
    if (failure) { setQuick(cur => cur || title); setQuickError(`Couldn’t add the task (${failure.reason}). Your text is back in the box.${hint(failure)}`); }
  }
  const [filter, setFilter] = useState<TaskFilter>("open");
  const [sort, setSort] = useState<TaskSort>("smart");

  // ---- sheets ----
  // Opening a sheet adds a history entry, so the browser/Android Back closes the sheet first (flow E′) instead of
  // changing the date or leaving the page. Closing it from the UI goes back over that entry.
  const [sheet, setSheetState] = useState<SheetState | null>(null);
  const sheetRef = useRef<SheetState | null>(null);
  const setSheet = (next: SheetState | null | ((cur: SheetState | null) => SheetState | null)) => setSheetState(cur => { const value = typeof next === "function" ? next(cur) : next; sheetRef.current = value; return value; });
  const openSheet = (value: SheetState) => {
    if (!(window.history.state as { posSheet?: boolean } | null)?.posSheet) window.history.pushState({ ...(window.history.state ?? {}), posSheet: true }, "", window.location.href);
    setSheet(value);
  };
  /** Close without restoring anything (after a save), and drop the sheet's history entry. */
  const dismissSheet = () => {
    sheetRef.current = null; setSheet(null);
    if ((window.history.state as { posSheet?: boolean } | null)?.posSheet) window.history.back();
  };
  /** A typed new-task title is not thrown away: it goes back into the quick-add box. */
  const keepTypedTitle = (value: SheetState | null) => {
    if (value?.kind === "task" && value.mode === "new" && value.draft.title.trim()) { const title = value.draft.title; setQuick(cur => (cur.trim() ? cur : title)); }
  };
  const closeSheet = () => { keepTypedTitle(sheetRef.current); dismissSheet(); };
  useEffect(() => {
    const onPopSheet = () => { if (sheetRef.current) { keepTypedTitle(sheetRef.current); sheetRef.current = null; setSheetState(null); } };
    window.addEventListener("popstate", onPopSheet);
    return () => window.removeEventListener("popstate", onPopSheet);
  }, []);
  const openTaskSheet = (task?: Task, repeat: TaskDraft["repeat"] = "never") => { if (task?.recurrenceId && rules === null) loadRules(); openTaskSheetNow(task, repeat); };
  const openTaskSheetNow = (task: Task | undefined, repeat: TaskDraft["repeat"]) => openSheet(task
    ? { kind: "task", mode: "edit", taskId: task.id, draft: { title: task.title, dueDate: task.dueDate, status: task.status, priority: task.priority, source: task.source, repeat: "never", weekdays: [] }, saving: false, error: null }
    : { kind: "task", mode: "new", taskId: null, draft: { title: quick.trim(), dueDate: date, status: "open", priority: false, source: DEFAULT_TASK_SOURCE, repeat, weekdays: [new Date(`${date}T00:00:00Z`).getUTCDay()] }, saving: false, error: null });
  const openRepeatSheet = () => openTaskSheet(undefined, "daily");
  function saveTaskSheet() {
    if (sheet?.kind !== "task") return;
    const { draft } = sheet;
    setSheet({ ...sheet, saving: true, error: null });
    const fail = (error: unknown) => { const info = describeApiError(error) as ErrorInfo; setSheet(cur => cur && { ...cur, saving: false, error: `Couldn’t save (${info.reason}).` }); };
    if (sheet.mode === "new" && draft.repeat !== "never") {
      const startDate = draft.dueDate ?? date;
      const input = { title: draft.title.trim(), frequency: draft.repeat, interval: 1, startDate, priority: draft.priority, ...(draft.repeat === "weekly" ? { weekdays: draft.weekdays } : {}) };
      adapter.createRecurrence(input, mutationIdFor("rule:sheet", input)).then(rule => {
        delete pendingText.current["rule:sheet"];
        setRules(cur => [...(cur ?? []).filter(r => r.id !== rule.id), rule]); setQuick(""); dismissSheet();
        showToast(`${rule.title} · repeats ${describeRule(rule).toLowerCase()}`);
        // The server creates the selected day's task when the day is opened, so reload it to show that task.
        if (M.recurrenceMatches(rule, date)) adapter.load(date).then(data => { snapRef.current = data; setSnapshot(data); }, () => showToast("Rule saved. Refresh to see today’s task."));
      }, fail);
      return;
    }
    if (sheet.mode === "new") {
      adapter.createTask({ title: draft.title.trim(), dueDate: draft.dueDate, priority: draft.priority, status: draft.status, source: draft.source, clientMutationId: mutationIdFor("task:sheet", draft) }).then(task => {
        delete pendingText.current["task:sheet"];
        update(s => ({ ...s, tasks: [task, ...s.tasks.filter(t=>t.id!==task.id)] })); setQuick(""); dismissSheet(); showToast(`${task.title} · added`);
      }, fail);
      return;
    }
    const existing = snapRef.current?.tasks.find(t => t.id === sheet.taskId);
    const patch: TaskPatch = { title: draft.title.trim(), dueDate: draft.dueDate, status: draft.status, priority: draft.priority, source: draft.source, completedOn: draft.status === "completed" ? existing?.completedOn ?? date : null };
    adapter.updateTask(sheet.taskId!, patch, mutationIdFor(`task:sheet:${sheet.taskId}`, patch)).then(saved => {
      update(s => ({ ...s, tasks: s.tasks.map(t => (t.id === saved.id ? saved : t)) })); dismissSheet(); setLive("Task saved");
    }, fail);
  }
  function deleteTask() {
    if (sheet?.kind !== "task" || !sheet.taskId || !snapRef.current) return;
    const index = snapRef.current.tasks.findIndex(t => t.id === sheet.taskId);
    const task = snapRef.current.tasks[index]; if (!task) return;
    dismissSheet();
    update(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== task.id) }));
    const restore = () => update(s => { const tasks = [...s.tasks]; tasks.splice(Math.min(index, tasks.length), 0, task); return { ...s, tasks }; });
    let undone = false;
    showToast(`${task.title} · deleted`, () => { undone = true; restore(); });
    // The server delete is sent only after the undo window closes.
    later(() => {
      if (undone) return;
      adapter.deleteTask(task.id, newId()).catch(error => {
        const info = describeApiError(error) as ErrorInfo;
        if (info.status === 404) return; // already gone on the server
        restore(); showToast(`Couldn’t delete ${task.title} (${info.reason}), so it’s back.`);
      });
    }, UNDO_MS);
  }
  function saveHabitSheet(name: string, slot: HabitSlot) {
    if (sheet?.kind !== "habit") return;
    setSheet({ ...sheet, saving: true, error: null });
    if (sheet.habitId) {
      const patch = { name, slot };
      adapter.updateHabit(sheet.habitId, patch, mutationIdFor(`habit:${sheet.habitId}`, patch)).then(habit => {
        delete pendingText.current[`habit:${habit.id}`];
        setHabits(list => list.map(h => (h.id === habit.id ? habit : h))); dismissSheet(); setLive(`${habit.name} saved`); showToast(`${habit.name} · saved`);
      }, error => { const info = describeApiError(error) as ErrorInfo; setSheet(cur => cur && { ...cur, saving: false, error: `Couldn’t save the habit (${info.reason}).` }); });
      return;
    }
    adapter.createHabit({ name, slot, order: habits.length, clientMutationId: mutationIdFor("habit:new", { name, slot }) }).then(habit => {
      delete pendingText.current["habit:new"];
      setHabits(list => [...list.filter(h=>h.id!==habit.id), habit]); dismissSheet(); showToast(`${habit.name} · added`);
    }, error => { const info = describeApiError(error) as ErrorInfo; setSheet(cur => cur && { ...cur, saving: false, error: `Couldn’t add the habit (${info.reason}).` }); });
  }

  // ---- reflection & decision (explicit save, device draft) ----
  const changeKind = (next: ReflectionKind) => { setReflectionKind(next); writeUrl("reflection", date, "replace", next); };
  const [reflectionStatus, setReflectionStatus] = useState<Record<string, TextSaveStatus>>({});
  const [reflectionError, setReflectionError] = useState<Record<string, ErrorInfo>>({});
  const pendingText = useRef<Record<string, { body: string; id: string }>>({});
  const mutationIdFor = (slot: string, value: unknown) => {
    const body = JSON.stringify(value), pending = pendingText.current[slot];
    if (pending && pending.body === body) return pending.id; // same text = retry of the same request
    const id = newId(); pendingText.current[slot] = { body, id }; return id;
  };
  const savedReflection = snapshot?.reflections[date];
  const reflectionDraft = (reflectionDrafts[date] ?? M.normalizeReflection(savedReflection)) as Reflection;
  const reflectionDirty = M.isReflectionDirty(reflectionDraft, savedReflection) as boolean;
  const editReflection = (patch: Partial<Reflection>) => { const next = { ...reflectionDraft, ...patch }; setReflectionDrafts(cur => ({ ...cur, [date]: next })); writeDraft(draftScope, `reflection:${date}`, next); };
  function saveReflection() {
    const day = date, value = reflectionDraft;
    setReflectionStatus(cur => ({ ...cur, [day]: "saving" }));
    adapter.saveReflection(day, value, mutationIdFor(`reflection:${day}`, value)).then(saved => {
      delete pendingText.current[`reflection:${day}`];
      setReflectionError(cur => omit(cur, day));
      update(s => ({ ...s, reflections: { ...s.reflections, [day]: saved } }));
      setReflectionDrafts(cur => {
        if (cur[day] && JSON.stringify(M.normalizeReflection(cur[day])) !== JSON.stringify(saved)) return cur; // typed while saving
        writeDraft(draftScope, `reflection:${day}`, null); return omit(cur, day);
      });
      setReflectionStatus(cur => ({ ...cur, [day]: "saved" })); setLive("Reflection saved");
    }, error => {
      const info = describeApiError(error) as ErrorInfo;
      setReflectionError(cur => ({ ...cur, [day]: info })); setReflectionStatus(cur => ({ ...cur, [day]: "error" }));
      setLive(`Reflection not saved (${info.reason}). The draft is kept on this device.`);
    });
  }
  const [decisionStatus, setDecisionStatus] = useState<TextSaveStatus>("idle");
  const [decisionError, setDecisionError] = useState<ErrorInfo | null>(null);
  const savedDecision = snapshot?.decision ?? (M.emptyDecision() as Decision);
  const decisionValue = decisionDraft ?? savedDecision;
  const decisionDirty = JSON.stringify({ ...M.emptyDecision(), ...decisionValue }) !== JSON.stringify({ ...M.emptyDecision(), ...savedDecision });
  const editDecision = (key: string, value: string) => { const next = { ...decisionValue, [key]: value }; setDecisionDraft(next); writeDraft(draftScope, "decision", next); };
  function saveDecision() {
    const value = decisionValue;
    setDecisionStatus("saving");
    adapter.saveDecision(value, mutationIdFor("decision", value)).then(result => {
      delete pendingText.current.decision; setDecisionError(null);
      update(s => ({ ...s, decision: result.decision, decisionSavedAt: result.savedAt }));
      setDecisionDraft(cur => { if (cur && JSON.stringify(cur) !== JSON.stringify(value)) return cur; writeDraft(draftScope, "decision", null); return null; });
      setDecisionStatus("saved"); setLive("Decision journal saved");
    }, error => { const info = describeApiError(error) as ErrorInfo; setDecisionError(info); setDecisionStatus("error"); setLive(`Decision journal not saved (${info.reason}). The draft is kept.`); });
  }
  const anyDirty = reflectionDirty || decisionDirty || Object.entries(reflectionDrafts).some(([day, d]) => M.isReflectionDirty(d, snapshot?.reflections[day]));
  useEffect(() => {
    if (!anyDirty) return;
    const guard = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [anyDirty]);

  // ---- repeat rules (templates) ----
  const [rules, setRules] = useState<RecurrenceRule[] | null>(null);
  const [rulesFailed, setRulesFailed] = useState(false);
  const [ruleBusy, setRuleBusy] = useState<Record<string, boolean>>({});
  const [ruleErrors, setRuleErrors] = useState<Record<string, string>>({});
  const loadRules = useCallback(() => {
    setRulesFailed(false);
    adapter.getRecurrences().then(list => setRules(list), () => setRulesFailed(true));
  }, [adapter]);
  useEffect(() => { if (tab === "tasks" && rules === null && loadState === "ready") loadRules(); }, [tab, rules, loadState, loadRules]);
  function toggleRule(rule: RecurrenceRule) {
    const patch = { active: !rule.active };
    setRuleBusy(cur => ({ ...cur, [rule.id]: true })); setRuleErrors(cur => omit(cur, rule.id));
    adapter.updateRecurrence(rule.id, patch, mutationIdFor(`rule:${rule.id}`, patch)).then(saved => {
      delete pendingText.current[`rule:${rule.id}`];
      setRules(cur => (cur ?? []).map(r => (r.id === saved.id ? saved : r)));
      setLive(`${saved.title} ${saved.active ? "resumed" : "paused"}`);
      if (saved.active && M.recurrenceMatches(saved, date)) adapter.load(date).then(data => { snapRef.current = data; setSnapshot(data); }, () => undefined);
    }, error => {
      const info = describeApiError(error) as ErrorInfo;
      setRuleErrors(cur => ({ ...cur, [rule.id]: `Couldn’t ${rule.active ? "pause" : "resume"} (${info.reason}). Nothing changed — try again.` }));
    }).finally(() => setRuleBusy(cur => omit(cur, rule.id)));
  }

  // ---- insights ----
  const [range, setRange] = useState<7 | 30>(7);
  const insights = useMemo(() => (snapshot ? M.computeInsights({ habits, logs: snapshot.habitLogs, tasks: snapshot.tasks, reflections: snapshot.reflections, endDate: today, range }) : null), [snapshot, habits, today, range]);

  // ---- tabs: keyboard + swipe (same behaviour as project detail tabs) ----
  const bar = useRef<HTMLDivElement>(null), panels = useRef<HTMLDivElement>(null);
  const tabIndex = TABS.findIndex(t => t.key === tab);
  const swipe = useTabSwipe(panels, sheet === null, dir => { const next = TABS[tabIndex + dir]; if (next) changeTab(next.key); }, dir => Boolean(TABS[tabIndex + dir]));
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowRight: tabIndex + 1, ArrowLeft: tabIndex - 1, Home: 0, End: TABS.length - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = TABS[Math.max(0, Math.min(TABS.length - 1, keys[e.key]))];
    changeTab(next.key); document.getElementById(`pos-tab-${next.key}`)?.focus();
  };
  useLayoutEffect(() => {
    const head = bar.current, btn = document.getElementById(`pos-tab-${tab}`);
    if (head && btn) head.scrollTo({ left: Math.max(0, btn.offsetLeft - (head.clientWidth - btn.offsetWidth) / 2), behavior: "instant" });
  }, [tab, loadState]);

  // ---- render ----
  const title = `${M.EXPERIMENT.goalTitle} · ${M.EXPERIMENT.title}`;
  const head = <header className="v2-page-head v2-pos-head">
    {/* In-place back: this screen shares the /projects shell, so a plain router link would keep it mounted. */}
    <a href="/projects" className="v2-back" onClick={e => { if (!onBack || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onBack(); }}><ChevronLeft size={18} aria-hidden="true" />Projects</a>
    <div className="v2-pos-title-row">
      <h1 className="v2-h1" lang="ko">{title}</h1>
    </div>
  </header>;

  if (loadState === "loading" && !snapshot) return <AppShell active="projects" newTask={false}>{head}<p role="status" className="v2-meta">Loading the experiment…</p></AppShell>;
  if (!snapshot) return <AppShell active="projects" newTask={false}>{head}
    <div role="alert" className="v2-alert v2-alert-danger v2-pos-alert"><span>
      Couldn’t load the experiment{loadError ? ` (${loadError.reason})` : ""}. {loadError?.signIn ? "Sign in again and your records will be there." : "Saved records are safe."}
    </span></div>
    <div className="v2-quick-row">{loadError?.signIn ? <a className="v2-btn v2-btn-primary" href={signInHref}>Sign in again</a> : <button type="button" className="v2-btn v2-btn-primary" onClick={reload}>Try again</button>}</div>
  </AppShell>;

  const logs = snapshot.habitLogs;
  const isToday = date === today;
  const phase = M.experimentDay(date, period) as { phase: "before" | "active" | "ended"; dayN: number | null; daysUntil?: number };
  const window_ = M.timeWindow(hour) as "morning" | "day" | "evening";
  const states = habits.map(h => M.getHabitState(logs, h.id, date) as HabitState);
  const doneCount = states.filter(s => s === "success").length;
  const unknownCount = states.filter(s => s === "unknown").length;
  const morningHabits = habits.filter(h => h.slot === "morning");
  const morningLogged = habits.filter((h, i) => h.slot === "morning" && states[i] !== "unknown").length;
  const missedNames = habits.filter((_, i) => states[i] === "failure").map(h => h.name);
  const priorityTask = snapshot.tasks.find(t => t.priority && t.status !== "completed");
  const dayTasks = M.tasksForDay(snapshot.tasks, date, today) as Task[];
  const filtered = M.filterTasks(snapshot.tasks, filter, today) as Task[];
  const listTasks = sortList(filtered, snapshot.tasks, sort);
  const counts = M.taskCounts(snapshot.tasks, today) as Record<TaskFilter, number>;
  const reflState = textStatus(reflectionStatus[date] ?? "idle", reflectionDirty, Boolean(savedReflection));
  const reflFilled = M.reflectionFilledCount(reflectionDraft) as number;
  const savedDays = Object.keys(snapshot.reflections).filter(day => M.reflectionFilledCount(snapshot.reflections[day]) > 0 || snapshot.reflections[day].freeText.trim()).sort().reverse().slice(0, 14);
  const openReflection = (kind: ReflectionKind = "daily") => { setReflectionKind(kind); setTab("reflection"); setExpanded(null); writeUrl("reflection", date, "replace", kind); };
  const dueOptions: Array<{ value: string | null; label: string }> = [
    { value: date, label: isToday ? "Today" : shortDate(date) }, { value: M.addDays(date, 1) as string, label: isToday ? "Tomorrow" : shortDate(M.addDays(date, 1) as string) }, { value: null, label: "No date" },
  ];
  if (sheet?.kind === "task" && sheet.draft.dueDate && !dueOptions.some(o => o.value === sheet.draft.dueDate)) dueOptions.unshift({ value: sheet.draft.dueDate, label: shortDate(sheet.draft.dueDate) });

  const sheetTask = sheet?.kind === "task" && sheet.taskId ? snapshot.tasks.find(t => t.id === sheet.taskId) : undefined;
  const sheetRule = sheetTask?.recurrenceId ? rules?.find(r => r.id === sheetTask.recurrenceId) ?? null : null;
  const habitList = <section className="v2-pos-sec" aria-labelledby="pos-habits-h">
    <div className="v2-pos-sec-head">
      <h2 id="pos-habits-h" className="v2-h2">{isToday ? "Habits" : `Habits · ${shortDate(date)}`}</h2>
      <span className="v2-meta v2-num">{doneCount} done · {unknownCount} not logged / {habits.length}</span>
    </div>
    <ul className="v2-panel v2-pos-list">{habits.map((habit, i) => <HabitRow key={habit.id} habit={habit}
      log={M.getHabitLog(logs, habit.id, date) as HabitLog} streak={M.streakBefore(logs, habit.id, date) as number}
      expanded={expanded === habit.id} status={rows[`habit:${M.habitLogKey(habit.id, date)}`]}
      onTap={() => setHabit(habit, date, M.nextOneTapState(states[i]) as HabitState)}
      onToggleExpand={() => setExpanded(cur => (cur === habit.id ? null : habit.id))}
      onPick={state => setHabit(habit, date, state)} onToggleCause={cause => toggleCause(habit, date, cause)}
      onEdit={() => openSheet({ kind: "habit", habitId: habit.id, saving: false, error: null })} />)}</ul>
  </section>;

  const taskQuickAdd = <>
    <form className="v2-pos-inline" onSubmit={e => { e.preventDefault(); if (!(e.nativeEvent as unknown as { isComposing?: boolean }).isComposing) void submitQuick(); }}>
      <label htmlFor="pos-quick" className="v2-sr-only">Quick add a task</label>
      <input id="pos-quick" className="v2-control v2-pos-quick" lang="ko" value={quick} placeholder={`Add a task · due ${isToday ? "today" : shortDate(date)}`}
        onChange={e => { setQuick(e.target.value); if (quickError) setQuickError(null); }} />
      <button type="button" className="v2-icon-btn v2-pos-boxed" aria-label="Add a task with details" onClick={() => openTaskSheet()}><Plus size={18} aria-hidden="true" /></button>
    </form>
    {quickError && <p role="alert" className="v2-meta v2-pos-danger-text" style={{ margin: 0 }}>{quickError}</p>}
  </>;

  const panelFor = (key: Tab) => {
    if (key === "today") return <div className="v2-pos-today">
      {isToday && phase.phase === "active" && <section className="v2-panel v2-pos-now" aria-label="Now">
        <div className="v2-pos-sec-head"><span className="v2-section-label">{window_ === "evening" ? "Evening · 3 min" : window_ === "morning" ? "Morning · 1 min" : "During the day"}</span>
          <span className="v2-meta">{window_ === "evening" ? "Habits left → reflection" : "Priority → habits"}</span></div>
        {window_ === "evening"
          ? <><p className="v2-body" style={{ margin: 0 }}>{unknownCount} habits not logged · reflection {reflFilled}/6</p><span className="v2-meta">Missed is a record too. Reasons are optional.</span>
            <button type="button" className="v2-btn v2-btn-primary" onClick={() => openReflection()}>Write reflection</button></>
          : <><p className="v2-body" lang="ko" style={{ margin: 0 }}>{priorityTask ? `★ ${priorityTask.title}` : "Pick one top priority (⋯ → Top priority)"}</p>
            <span className="v2-meta">{window_ === "morning" ? `Morning habits logged ${morningLogged}/${morningHabits.length}` : `${doneCount} of ${habits.length} habits done`}</span></>}
      </section>}
      <div className="v2-pos-cols">
        <div className="v2-pos-col">{habitList}
          <button type="button" className="v2-panel v2-pos-reflect-cta" onClick={() => openReflection()}>
            <span className="v2-row-main"><b className="v2-row-title">{isToday ? (window_ === "evening" ? "Write tonight’s reflection" : "Today’s reflection") : `Reflection · ${shortDate(date)}`}</b>
              <span className="v2-pos-tone" data-tone={reflState.tone}>{reflState.text} · {reflFilled}/6</span></span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
        <section className="v2-pos-col v2-pos-sec" aria-labelledby="pos-day-tasks-h">
          <div className="v2-pos-sec-head"><h2 id="pos-day-tasks-h" className="v2-h2">{isToday ? "Today’s tasks" : `Tasks · ${shortDate(date)}`}</h2>
            <span className="v2-meta">{dayTasks.filter(t => t.status !== "completed").length} left{counts.overdue ? ` · ${counts.overdue} overdue` : ""}</span></div>
          {taskQuickAdd}
          {dayTasks.length ? <ul className="v2-panel v2-pos-list">{dayTasks.map(t => <TaskRow key={t.id} task={t} today={today} status={rows[`task:${t.id}`]} onToggle={() => toggleTask(t)} onEdit={() => openTaskSheet(t)} />)}</ul>
            : <p className="v2-empty">Nothing due on this day.</p>}
        </section>
      </div>
    </div>;
    if (key === "tasks") return <section className="v2-pos-sec" aria-labelledby="pos-tasks-h">
      <h2 id="pos-tasks-h" className="v2-sr-only">Tasks</h2>
      <div role="group" aria-label="Filter tasks" className="v2-chips v2-pos-filters">
        {([["open", "Open"], ["overdue", "Overdue"], ["on_hold", "On hold"], ["completed", "Done"]] as Array<[TaskFilter, string]>).map(([value, label]) =>
          <button key={value} type="button" className="v2-pos-chip" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} <span className="v2-num">{counts[value]}</span></button>)}
      </div>
      <label className="v2-pos-sort"><span className="v2-meta">Sort</span>
        <select className="v2-control" value={sort} onChange={e => setSort(e.target.value as TaskSort)}>
          <option value="smart">Top priority & overdue first</option><option value="due">Due date</option><option value="newest">Recently added</option>
        </select>
      </label>
      {taskQuickAdd}
      {listTasks.length ? <ul className="v2-panel v2-pos-list">{listTasks.map(t => <TaskRow key={t.id} task={t} today={today} status={rows[`task:${t.id}`]} onToggle={() => toggleTask(t)} onEdit={() => openTaskSheet(t)} />)}</ul>
        : <p className="v2-empty">No tasks in this filter.</p>}
      <p className="v2-meta" style={{ margin: 0 }}>Overdue tasks stay open until you change them.</p>
      <RecurrencePanel rules={rules} loadFailed={rulesFailed} busy={ruleBusy} errors={ruleErrors} onToggle={toggleRule} onReload={loadRules} onAdd={openRepeatSheet} />
    </section>;
    if (key === "habits") return <div className="v2-pos-cols">
      <div className="v2-pos-col"><WeekGrid habits={habits} logs={logs} selected={date} today={today} minDate={minDate} onPick={(day, habitId) => changeDate(day, habitId)} /></div>
      <div className="v2-pos-col">{habitList}
        <button type="button" className="v2-btn v2-pos-wide" onClick={() => openSheet({ kind: "habit", habitId: null, saving: false, error: null })}><Plus size={16} aria-hidden="true" />Add a habit</button></div>
    </div>;
    if (key === "reflection") return <div className="v2-pos-narrow">
      <div role="radiogroup" onKeyDown={radioKeys} aria-label="Reflection type" className="v2-seg v2-pos-seg">
        <button type="button" role="radio" aria-checked={reflectionKind === "daily"} className="v2-seg-btn" onClick={() => changeKind("daily")}>Daily reflection</button>
        <button type="button" role="radio" aria-checked={reflectionKind === "decision"} className="v2-seg-btn" onClick={() => changeKind("decision")}>Decision journal</button>
      </div>
      {reflectionKind === "daily" && savedDays.length > 0 && <div className="v2-pos-saved-days" role="group" aria-label="Days with a saved reflection">
        <span className="v2-meta">Saved</span>
        {savedDays.map(day => <button key={day} type="button" className="v2-pos-chip" aria-pressed={day === date} onClick={() => changeDate(day)}>{shortDate(day)}</button>)}
      </div>}
      {reflectionKind === "daily"
        ? <ReflectionPanel date={date} draft={reflectionDraft} dirty={reflectionDirty} hasSaved={Boolean(savedReflection)} status={reflectionStatus[date] ?? "idle"}
          errorReason={reflectionError[date]?.reason ?? null} signInHref={reflectionError[date]?.signIn ? signInHref : null} missedHabits={missedNames}
          onEdit={editReflection} onSave={saveReflection}
          onTomorrowTask={async t => { const next = M.addDays(date, 1) as string; const failure = await createTask({ title: t, dueDate: next }); showToast(failure ? `Couldn’t add the task (${failure.reason}).${hint(failure)}` : `Added for ${shortDate(next)}`); }} />
        : <DecisionPanel draft={decisionValue} dirty={decisionDirty} hasSaved={Boolean(snapshot.decisionSavedAt)} status={decisionStatus}
          errorReason={decisionError?.reason ?? null} signInHref={decisionError?.signIn ? signInHref : null} onEdit={editDecision} onSave={saveDecision} />}
    </div>;
    const mondayOffset = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
    const weekStart = M.addDays(date, -mondayOffset) as string;
    const reviewDays = Array.from({ length: 7 }, (_, index) => M.addDays(weekStart, index) as string).filter(day => day <= today);
    const completedThisWeek = snapshot.tasks.filter(task => task.status === "completed" && task.completedOn && reviewDays.includes(task.completedOn)).length;
    const loggedHabitsThisWeek = Object.keys(snapshot.habitLogs).filter(key => reviewDays.some(day => key.endsWith(`:${day}`))).length;
    const dailyReflectionsThisWeek = reviewDays.filter(day => savedDays.includes(day)).length;
    const reviewSummary = `${dailyReflectionsThisWeek}/${reviewDays.length} daily reflections · ${completedThisWeek} tasks completed · ${loggedHabitsThisWeek} habit records`;
    return insights && <div className="v2-pos-narrow"><InsightsPanel habits={habits} insights={insights as never} range={range} onRange={setRange} onCreateAction={t => createTask({ title: t, dueDate: M.addDays(today, 1) as string }).then(f => f === null)} />
      <WeeklyReflectionCard key={weekStart} adapter={adapter} weekStart={weekStart} summary={reviewSummary} /></div>;
  };

  return <AppShell active="projects" newTask={false}>
    {head}
    <div className="v2-pos-sticky">
      <div className="v2-pos-date">
        <button type="button" className="v2-icon-btn" aria-label="Previous day" disabled={date <= minDate} onClick={() => changeDate(M.addDays(date, -1) as string)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <label className="v2-pos-date-label">
          <b className="v2-num">{M.dayLabel(date, period) as string}</b>
          <span className="v2-meta">{longDate(date)}{isToday ? " · Today" : ""} · KST</span>
          <input type="date" aria-label="Choose a date" min={minDate} max={today} value={date} onChange={e => { if (M.isIsoDate(e.target.value)) changeDate(e.target.value); }} />
        </label>
        <button type="button" className="v2-icon-btn" aria-label="Next day" disabled={date >= today} onClick={() => changeDate(M.addDays(date, 1) as string)}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
      <div ref={bar} className="v2-tabbar v2-pos-tabs" role="tablist" aria-label="Personal OS sections" lang="ko" onKeyDown={onTabKey}>
        {TABS.map(t => <button key={t.key} id={`pos-tab-${t.key}`} type="button" role="tab" className="v2-tab-btn" aria-selected={tab === t.key} aria-controls={`pos-panel-${t.key}`} tabIndex={tab === t.key ? 0 : -1} onClick={() => changeTab(t.key)}>{t.label}</button>)}
      </div>
    </div>
    {!isToday && <div className="v2-inline-notice v2-pos-past"><span>Editing {longDate(date)}</span><button type="button" className="v2-btn" onClick={() => changeDate(today)}>Back to today</button></div>}
    {phase.phase === "before" && <p className="v2-meta v2-pos-dashed">Warm-up before the experiment (D-{phase.daysUntil}). You can log, but it isn’t counted in the 7- and 30-day numbers.</p>}
    {phase.phase === "ended" && <p className="v2-meta v2-pos-dashed">The first 30 days are over. See <span lang="ko">{TABS[4].label}</span> for the 30-day review.</p>}
    <div ref={panels} className="v2-project-panels" {...swipe}>
      <div id={`pos-panel-${tab}`} role="tabpanel" aria-labelledby={`pos-tab-${tab}`} className="v2-project-panel">{panelFor(tab)}</div>
    </div>
    <Sheet open={sheet !== null} title={sheet?.kind === "habit" ? (sheet.habitId ? "Edit habit" : "New habit") : sheet?.kind === "task" && sheet.mode === "new" ? (sheet.draft.repeat === "never" ? "New task" : "New repeating task") : "Edit task"} onClose={closeSheet}>
      {sheet?.kind === "task" && <TaskSheetBody draft={sheet.draft} mode={sheet.mode} rule={sheetRule} dueOptions={dueOptions} projectOptions={[DEFAULT_TASK_SOURCE, ...projectTitles.filter(t => t !== DEFAULT_TASK_SOURCE)]} saving={sheet.saving} error={sheet.error} canDelete={sheet.mode === "edit"}
        onChange={patch => setSheet(cur => (cur?.kind === "task" ? { ...cur, draft: { ...cur.draft, ...patch }, error: null } : cur))} onSave={saveTaskSheet} onDelete={deleteTask} />}
      {sheet?.kind === "habit" && <HabitSheetBody key={sheet.habitId ?? "new"} habits={habits} editing={habits.find(h => h.id === sheet.habitId) ?? null} saving={sheet.saving} error={sheet.error} onSave={saveHabitSheet} />}
    </Sheet>
    {toast && <Toast key={toast.id} message={toast.text} durationMs={UNDO_MS} onDismiss={() => setToast(cur => (cur?.id === toast.id ? null : cur))}
      actions={toast.undo ? [{ label: "Undo", onClick: () => { toast.undo?.(); setToast(null); } }] : []} />}
    <div aria-live="polite" className="v2-sr-only">{live}</div>
  </AppShell>;
}
