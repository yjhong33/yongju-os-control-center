"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, CalendarRange, Check, Plus, RotateCcw, Trash2, X } from "lucide-react";
import AppShell from "../app-shell";
import { addDays, diffDays, isIsoDate } from "@/lib/personal-os/model.mjs";
import { clampToPeriod, mutationId, thirtyDaysApi, type ThirtyDayItem, type ThirtyDayView } from "./thirty-days-data";
import ThirtyDaysInsights from "./thirty-days-insights";

type PageState = "loading" | "ready" | "missing" | "error";
type SaveState = "idle" | "pending" | "saving" | "saved" | "failed";
type Tab = "log" | "insights";
// Design: "Curlio 홈 UX 개선" canvas, artboards "30 Days Project · 기록 / 인사이트" (docs/design/30days/reference).
const short = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;
const dayIndexMonday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const draftKey = (projectId: string, date: string) => `curlio-30days:reflection:${projectId}:${date}`;
const PROMPTS = ["What was the best choice you made today?", "Where did a missed item fall apart, and why?", "If you changed one thing tomorrow, what would it be?"];
const STATUS_LABEL = { done: "Done", missed: "Missed", pending: "In progress", na: "Not tracked" } as const;

export default function ThirtyDaysScreen() {
  const [pageState, setPageState] = useState<PageState>("loading");
  const [view, setView] = useState<ThirtyDayView | null>(null);
  const [projectId, setProjectId] = useState("");
  const [date, setDate] = useState("");
  const [tab, setTab] = useState<Tab>("log");
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingChecks, setPendingChecks] = useState<Set<string>>(() => new Set());
  const [editMode, setEditMode] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null);
  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [reflectionValue, setReflectionValue] = useState("");
  const [reflectionSave, setReflectionSave] = useState<SaveState>("idle");
  const [reflectionError, setReflectionError] = useState("");
  const reflectionRetry = useRef<{ value: string; id: string } | null>(null);
  const reflectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checksInFlight = useRef(0);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ log: null, insights: null });
  // Real KST today and its Day number from /active; the day view's own numbers follow the requested date, which is
  // clamped into the period when the experiment has ended or not started yet.
  const [realToday, setRealToday] = useState("");
  const [todayDay, setTodayDay] = useState(0);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [periodDraft, setPeriodDraft] = useState({ start: "", end: "" });
  const [periodSaving, setPeriodSaving] = useState(false);
  const [periodError, setPeriodError] = useState("");
  const todayOf = (data: ThirtyDayView | null) => realToday || (data?.calendar.find(day => day.isToday)?.date ?? data?.date ?? "");
  const canEditDate = Boolean(view && (view.date === todayOf(view) || view.date === addDays(todayOf(view), -1)));

  const applyView = (id: string, data: ThirtyDayView) => {
    setProjectId(id); setDate(data.date); setView(data);
    setEditValues(Object.fromEntries(data.items.map(item => [item.id, item.label])));
    let draft = data.reflection.body;
    try { const cached = localStorage.getItem(draftKey(id, data.date)); if (cached !== null) draft = cached; } catch { /* local draft storage is optional */ }
    setReflectionValue(draft); setReflectionSave(draft === data.reflection.body ? "idle" : "pending"); setPageState("ready");
  };

  const loadDay = useCallback(async (selected?: string) => {
    try {
      const active = await thirtyDaysApi.active();
      const params = new URL(window.location.href).searchParams;
      if (params.get("tab") === "insights") setTab("insights");
      const requested = selected ?? params.get("date") ?? undefined;
      const { startDate, endDate } = active.experiment;
      const nextDate = clampToPeriod(requested && isIsoDate(requested) && requested <= active.date ? requested : active.date, startDate, endDate, addDays);
      setRealToday(active.date); setTodayDay(active.experiment.dayNumber);
      applyView(active.experiment.id, await thirtyDaysApi.day(active.experiment.id, nextDate));
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 404) setPageState("missing");
      else { setPageError(error instanceof Error ? error.message : "Could not load the project."); setPageState("error"); }
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDay(); }, 0);
    return () => { window.clearTimeout(timer); if (noticeTimer.current) clearTimeout(noticeTimer.current); if (checkRefreshTimer.current) clearTimeout(checkRefreshTimer.current); };
  }, [loadDay]);

  const loadDayFor = async (id: string, selected?: string) => {
    setPageState("loading");
    try { applyView(id, await thirtyDaysApi.day(id, selected)); }
    catch (error) { setPageError(error instanceof Error ? error.message : "Could not load the project."); setPageState("error"); }
  };
  const start = async () => {
    if (busy) return;
    setBusy(true); setPageError("");
    try { await thirtyDaysApi.bootstrap(); setPageState("loading"); await loadDay(); }
    catch (error) { setPageError(error instanceof Error ? error.message : "Could not start the project."); }
    finally { setBusy(false); }
  };
  const refreshDay = async (id: string, selected: string) => {
    try {
      const data = await thirtyDaysApi.day(id, selected);
      setDate(data.date); setView(data); setEditValues(Object.fromEntries(data.items.map(item => [item.id, item.label])));
      return data;
    } catch {
      showNotice("Saved, but the latest state couldn’t be reloaded. Please refresh.");
      return null;
    }
  };

  const showNotice = (text: string, undo?: () => void) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice({ text, undo });
    noticeTimer.current = setTimeout(() => setNotice(null), undo ? 5000 : 4000);
  };
  const setUrl = (next: { date?: string | null; tab?: Tab }) => {
    const url = new URL(window.location.href);
    if (next.date !== undefined) { if (next.date) url.searchParams.set("date", next.date); else url.searchParams.delete("date"); }
    if (next.tab) { if (next.tab === "insights") url.searchParams.set("tab", "insights"); else url.searchParams.delete("tab"); }
    window.history.replaceState(null, "", url);
  };
  const selectTab = (next: Tab, focus = false) => {
    setTab(next); setUrl({ tab: next });
    if (focus) tabRefs.current[next]?.focus();
  };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    selectTab(event.key === "Home" ? "log" : event.key === "End" ? "insights" : tab === "log" ? "insights" : "log", true);
  };
  const changeDate = (next: string) => {
    if (!view || !isIsoDate(next)) return;
    const today = todayOf(view);
    if (next < addDays(view.experiment.startDate, -3) || next > today || next > view.experiment.endDate) return;
    setDate(next); setUrl({ date: next === today ? null : next });
    void loadDayFor(projectId, next);
  };

  const openPeriod = () => {
    if (!view) return;
    setPeriodDraft({ start: view.experiment.startDate, end: view.experiment.endDate }); setPeriodError(""); setPeriodOpen(open => !open);
  };
  const periodProblem = !isIsoDate(periodDraft.start) || !isIsoDate(periodDraft.end) ? "Choose a start and an end date."
    : periodDraft.end < periodDraft.start ? "The end date must be on or after the start date."
    : diffDays(periodDraft.end, periodDraft.start) > 3650 ? "The period can be at most 10 years." : "";
  const savePeriod = async (event: FormEvent) => {
    event.preventDefault();
    if (!view || periodSaving || periodProblem) return;
    setPeriodSaving(true); setPeriodError("");
    try {
      await thirtyDaysApi.updatePeriod(projectId, periodDraft.start, periodDraft.end);
      setPeriodOpen(false); setUrl({ date: null });
      await loadDay(realToday || undefined);
      showNotice(`Period saved: ${short(periodDraft.start)} – ${short(periodDraft.end)}`);
    } catch (error) { setPeriodError(error instanceof Error ? error.message : "Couldn’t save the period."); }
    finally { setPeriodSaving(false); }
  };

  // Checks are optimistic and independent per item, so several items can be ticked in a row. The summary, calendar and
  // history reload once after the last check settles.
  const saveCheck = async (item: ThirtyDayItem) => {
    if (!view || !canEditDate || pendingChecks.has(item.id)) return;
    const next = !item.done; const selected = view.date;
    const flip = (done: boolean) => setView(current => current ? { ...current, items: current.items.map(row => row.id === item.id ? { ...row, done } : row) } : current);
    flip(next); checksInFlight.current += 1;
    setPendingChecks(current => new Set(current).add(item.id));
    try {
      await thirtyDaysApi.check(item.id, selected, next);
    } catch (error) {
      flip(item.done); showNotice(`Couldn’t save “${item.label}”. ${error instanceof Error ? error.message : "Please try again."}`);
    } finally {
      checksInFlight.current -= 1;
      setPendingChecks(current => { const copy = new Set(current); copy.delete(item.id); return copy; });
      if (checkRefreshTimer.current) clearTimeout(checkRefreshTimer.current);
      checkRefreshTimer.current = setTimeout(() => { if (checksInFlight.current === 0) void refreshDay(projectId, selected); }, 500);
    }
  };
  const addItem = async (event: FormEvent) => {
    event.preventDefault(); const label = newLabel.trim(); if (!label || !view || busy) return;
    if ([...label].length > 30) { showNotice("Names must be 30 characters or fewer."); return; }
    setBusy(true);
    try { await thirtyDaysApi.addItem(projectId, label); setNewLabel(""); await refreshDay(projectId, view.date); }
    catch (error) { showNotice(error instanceof Error ? error.message : "Couldn’t save."); }
    finally { setBusy(false); }
  };
  const saveLabel = async (item: ThirtyDayItem) => {
    const label = (editValues[item.id] ?? item.label).trim();
    if (label === item.label) return;
    if (!label || [...label].length > 30) { setEditValues(values => ({ ...values, [item.id]: item.label })); showNotice("Names must be 1–30 characters."); return; }
    setBusy(true);
    try { await thirtyDaysApi.updateItem(item.id, { label }); if (view) await refreshDay(projectId, view.date); }
    catch (error) { setEditValues(values => ({ ...values, [item.id]: item.label })); showNotice(error instanceof Error ? error.message : "Couldn’t save."); }
    finally { setBusy(false); }
  };
  const archive = async (item: ThirtyDayItem) => {
    setBusy(true);
    try {
      await thirtyDaysApi.archiveItem(item.id); if (view) await refreshDay(projectId, view.date);
      showNotice(`“${item.label}” deleted`, () => { void (async () => { setBusy(true); try { await thirtyDaysApi.restoreItem(item.id); await refreshDay(projectId, date); setNotice(null); } catch (error) { showNotice(error instanceof Error ? error.message : "Couldn’t undo the deletion."); } finally { setBusy(false); } })(); });
    } catch (error) { showNotice(error instanceof Error ? error.message : "Couldn’t delete the item."); }
    finally { setBusy(false); }
  };
  const saveWeekly = async () => {
    if (!view || weeklyBusy) return;
    setWeeklyBusy(true); const next = view.weekly.kept !== true;
    setView(current => current ? { ...current, weekly: { ...current.weekly, kept: next } } : current);
    try { const saved = await thirtyDaysApi.weekly(projectId, view.weekly.weekStart, next); setView(current => current ? { ...current, weekly: saved } : current); }
    catch (error) { setView(current => current ? { ...current, weekly: { ...current.weekly, kept: view.weekly.kept } } : current); showNotice(error instanceof Error ? error.message : "Couldn’t save."); }
    finally { setWeeklyBusy(false); }
  };

  const persistReflection = useCallback(async (value: string, existingId?: string) => {
    if (!view || !canEditDate) return;
    if (reflectionTimer.current) { clearTimeout(reflectionTimer.current); reflectionTimer.current = null; }
    const selected = view.date; const id = existingId ?? mutationId();
    reflectionRetry.current = { value, id }; setReflectionSave("saving"); setReflectionError("");
    try {
      const saved = await thirtyDaysApi.reflection(projectId, selected, value, id);
      setView(current => current?.date === selected ? { ...current, reflection: saved } : current);
      try { if (value) localStorage.setItem(draftKey(projectId, selected), value); else localStorage.removeItem(draftKey(projectId, selected)); } catch { /* optional */ }
      reflectionRetry.current = null; setReflectionSave("saved");
    } catch (error) {
      try { localStorage.setItem(draftKey(projectId, selected), value); } catch { /* keep draft in memory */ }
      setReflectionSave("failed"); setReflectionError(error instanceof Error ? error.message : "Couldn’t save.");
    }
  }, [view, canEditDate, projectId]);
  useEffect(() => {
    if (!view || !canEditDate || reflectionValue === view.reflection.body) return;
    reflectionTimer.current = setTimeout(() => { reflectionTimer.current = null; void persistReflection(reflectionValue); }, 800);
    return () => { if (reflectionTimer.current) { clearTimeout(reflectionTimer.current); reflectionTimer.current = null; } };
  }, [reflectionValue, view, canEditDate, persistReflection]);

  const backLink = <Link href="/" className="v2-icon-btn v2-30d-back" aria-label="Home"><ArrowLeft size={22} aria-hidden="true" /></Link>;
  if (pageState === "loading") return <AppShell active="projects" maxWidth={720} newTask={false}><div className="v2-30d-stack" aria-busy="true"><p className="v2-sr-only" role="status">Loading 30 Days Project…</p><span className="v2-skel v2-30d-skel-line" /><span className="v2-skel v2-30d-skel-tabs" /><span className="v2-skel v2-30d-skel-block" /><span className="v2-skel v2-30d-skel-block" /></div></AppShell>;
  if (pageState === "missing") return <AppShell active="projects" maxWidth={720} newTask={false}>{backLink}<section className="v2-panel v2-30d-panel"><h1 className="v2-h1">30 Days Project</h1><p className="v2-body">Start recording your first 30-day experiment.</p><button type="button" className="v2-btn v2-btn-primary" disabled={busy} onClick={() => void start()}>{busy ? "Preparing…" : "Start 30 Days Project"}</button>{pageError && <p className="v2-meta" role="alert">{pageError}</p>}</section></AppShell>;
  if (pageState === "error" || !view) return <AppShell active="projects" maxWidth={720} newTask={false}>{backLink}<section className="v2-panel v2-30d-panel"><h1 className="v2-h1">30 Days Project</h1><p className="v2-meta" role="alert">Couldn’t load the project · {pageError}</p><button type="button" className="v2-btn" onClick={() => { setPageState("loading"); setPageError(""); void loadDay(date || undefined); }}>Try again</button></section></AppShell>;

  const today = todayOf(view);
  const totalDays = view.experiment.totalDays;
  const dayText = todayDay > totalDays ? "Ended" : todayDay < 1 ? `Starts in ${1 - todayDay} ${1 - todayDay === 1 ? "day" : "days"}` : `Day ${todayDay}`;
  const todayInWindow = today >= addDays(view.experiment.startDate, -3) && today <= view.experiment.endDate;
  const draftDays = periodProblem ? null : diffDays(periodDraft.end, periodDraft.start) + 1;
  const done = view.items.filter(item => item.done).length;
  const readOnly = !canEditDate;
  const isToday = view.date === today;
  const dayName = isToday ? "Today" : view.date === addDays(today, -1) ? "Yesterday" : short(view.date);
  const historyDates = [-3, -2, -1, 0].map(offset => addDays(view.date, offset));
  const firstCell = view.calendar[0]?.date;

  return <AppShell active="projects" maxWidth={720} newTask={false}>
    <div className="v2-30d-stack">
      <header className="v2-30d-header">
        {backLink}
        <div className="v2-30d-title"><h1>30 Days Project</h1><p className="v2-num">{dayText} · {short(view.experiment.startDate)} – {short(view.experiment.endDate)}</p></div>
        <button type="button" className="v2-icon-btn v2-30d-back" aria-label="Change period" aria-expanded={periodOpen} aria-controls="thirty-period" onClick={openPeriod}><CalendarRange size={21} aria-hidden="true" /></button>
      </header>

      {periodOpen && <form id="thirty-period" className="v2-panel v2-30d-panel v2-30d-period v2-30d-fade" onSubmit={savePeriod} aria-labelledby="period-title">
        <div className="v2-30d-section-head"><h2 id="period-title" className="v2-h2">Experiment period</h2>{draftDays !== null && <span className="v2-meta v2-num">{draftDays} days</span>}</div>
        <div className="v2-30d-period-fields">
          <label className="v2-label">Start date<input className="v2-control" type="date" required value={periodDraft.start} max={periodDraft.end || undefined} onChange={event => setPeriodDraft(d => ({ ...d, start: event.target.value }))} /></label>
          <label className="v2-label">End date<input className="v2-control" type="date" required value={periodDraft.end} min={periodDraft.start || undefined} onChange={event => setPeriodDraft(d => ({ ...d, end: event.target.value }))} /></label>
        </div>
        <div className="v2-30d-quick" role="group" aria-label="Quick length">{[7, 14, 30, 66, 100].map(n => <button key={n} type="button" className="v2-30d-chip" aria-pressed={draftDays === n} disabled={!isIsoDate(periodDraft.start)} onClick={() => setPeriodDraft(d => ({ ...d, end: addDays(d.start, n - 1) }))}>{n} days</button>)}</div>
        <p className="v2-meta">Changing the period keeps every check and note. Days outside the new period are hidden, not deleted, and come back if you widen it again.</p>
        {(periodProblem || periodError) && <p className="v2-meta v2-danger-text" role="alert">{periodError || periodProblem}</p>}
        <div className="v2-30d-reflection-actions"><button type="button" className="v2-btn" onClick={() => setPeriodOpen(false)}>Cancel</button><button type="submit" className="v2-btn v2-btn-primary" disabled={periodSaving || Boolean(periodProblem) || (periodDraft.start === view.experiment.startDate && periodDraft.end === view.experiment.endDate)}>{periodSaving ? "Saving…" : "Save period"}</button></div>
      </form>}

      <div className="v2-30d-tabs" role="tablist" aria-label="30 Days Project views">
        {(["log", "insights"] as const).map(id => <button key={id} ref={node => { tabRefs.current[id] = node; }} type="button" role="tab" id={`thirty-tab-${id}`} aria-controls={`thirty-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onKeyDown={onTabKey} onClick={() => selectTab(id)}>{id === "log" ? "Log" : "Insights"}</button>)}
      </div>

      {tab === "insights" ? <div role="tabpanel" id="thirty-panel-insights" aria-labelledby="thirty-tab-insights">
        <ThirtyDaysInsights view={view} today={today} onEditItems={() => { if (!isToday) changeDate(today); selectTab("log"); setEditMode(true); window.scrollTo({ top: 0 }); }} />
      </div> : <div role="tabpanel" id="thirty-panel-log" aria-labelledby="thirty-tab-log" className="v2-30d-stack">

      {!isToday && <div className="v2-30d-viewing" role="status"><span>{todayDay > totalDays ? <>The experiment ended on <b>{short(view.experiment.endDate)}</b>. Records are read-only; change the period to continue.</> : todayDay < 1 ? <>Starts on <b>{short(view.experiment.startDate)}</b>. Checks open on the first day.</> : <><b>{dayName}</b> · {readOnly ? "Read-only. Checks and notes can be edited for today and yesterday." : "You can still edit this day."}</>}</span>{todayInWindow && <button type="button" className="v2-link-btn" onClick={() => changeDate(today)}>Back to today</button>}</div>}

      <section className="v2-panel v2-30d-panel" aria-labelledby="todo-title">
        <div className="v2-30d-section-head">
          <div className="v2-30d-todo-title"><h2 id="todo-title" className="v2-30d-h2-lg">To Do</h2><span className="v2-num" aria-label={`${done} of ${view.items.length} done`}><b>{done}</b> / {view.items.length}</span>{!isToday && <span className="v2-meta">{dayName}</span>}</div>
          <button type="button" className="v2-30d-edit-btn" aria-pressed={editMode} onClick={() => { setEditMode(value => !value); setNewLabel(""); }}>{editMode ? "Done" : "Edit"}</button>
        </div>
        {!editMode ? <div className="v2-30d-fade" key="check">
          {!view.items.length ? <p className="v2-meta">No items yet. Tap Edit to add your first one.</p> : <ul className="v2-30d-items">{view.items.map(item => <li key={item.id} className="v2-30d-item">
            <button type="button" className="v2-30d-check" aria-pressed={item.done} aria-busy={pendingChecks.has(item.id) || undefined} disabled={readOnly} onClick={() => void saveCheck(item)}>
              <span className="v2-30d-box" aria-hidden="true">{item.done && <Check size={14} strokeWidth={3.2} />}</span>
              <span className="v2-30d-item-label" lang="ko">{item.label}</span>
            </button>
          </li>)}</ul>}
          <p className="v2-meta v2-30d-note">Items left unchecked are recorded as missed when the day ends.</p>
        </div> : <div className="v2-30d-fade v2-30d-edit" key="edit">
          <ul className="v2-30d-edit-list">{view.items.map(item => <li key={item.id}>
            <input aria-label={`${item.label} name`} className="v2-control" lang="ko" maxLength={30} value={editValues[item.id] ?? item.label} onChange={event => setEditValues(values => ({ ...values, [item.id]: event.target.value }))} onBlur={() => void saveLabel(item)} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } }} />
            <button type="button" className="v2-30d-delete" aria-label={`Delete ${item.label}`} disabled={busy || view.items.length <= 1} onClick={() => void archive(item)}><Trash2 size={18} aria-hidden="true" /></button>
          </li>)}</ul>
          <form className="v2-30d-add" onSubmit={addItem}>
            <label className="v2-sr-only" htmlFor="thirty-day-new-item">New To Do item</label>
            <input id="thirty-day-new-item" className="v2-control" lang="ko" value={newLabel} maxLength={30} enterKeyHint="done" onChange={event => setNewLabel(event.target.value)} onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} placeholder="Add an item (e.g. Read 20 min)" />
            <button type="submit" className="v2-btn v2-btn-primary" disabled={busy || !newLabel.trim() || view.items.length >= 12}><Plus size={16} aria-hidden="true" />Add</button>
          </form>
          <p className="v2-meta v2-30d-note">Deleted items keep their past records in Insights. Renaming continues the same item’s record.</p>
        </div>}
      </section>

      <section className="v2-30d-summary" aria-label="Experiment summary">
        <div className="v2-30d-tile"><span>Streak</span><strong className="v2-num">{view.summary.longestStreak}<small> {view.summary.longestStreak === 1 ? "day" : "days"}</small></strong></div>
        <div className="v2-30d-tile"><span>Completion</span><strong className="v2-num">{view.summary.cumulativeRate}<small>%</small></strong></div>
        <button type="button" className="v2-30d-tile v2-30d-keep" aria-pressed={view.weekly.kept === true} disabled={weeklyBusy || view.weekly.weekStart > today} onClick={() => void saveWeekly()}>
          <span>Tidy space</span><strong>{weeklyBusy ? "Saving…" : view.weekly.kept === null ? "Not checked" : view.weekly.kept ? "✓ Kept" : "Not kept"}</strong>
        </button>
      </section>

      <section className="v2-panel v2-30d-panel" aria-labelledby="cal-title">
        <div className="v2-30d-section-head"><h2 id="cal-title" className="v2-h2 v2-num">{short(view.experiment.startDate)} – {short(view.experiment.endDate)}</h2><span className="v2-meta">Darker = more done</span></div>
        <div className="v2-30d-weekdays" aria-hidden="true">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => <span key={day}>{day.slice(0, 2)}</span>)}</div>
        <div className="v2-30d-calendar-grid">
          {firstCell && Array.from({ length: dayIndexMonday(firstCell) }, (_, index) => <span key={`pad-${index}`} aria-hidden="true" />)}
          {view.calendar.map(cell => { const n = Number(cell.date.slice(8)); return <button key={cell.date} type="button" className="v2-30d-calendar-day v2-num" data-rate={cell.rate === null ? "none" : cell.rate >= 80 ? "high" : cell.rate >= 60 ? "medium" : "low"} data-today={cell.isToday || undefined} data-selected={cell.date === view.date || undefined} disabled={cell.isFuture} aria-current={cell.date === view.date ? "date" : undefined} aria-label={`${cell.date}, ${cell.isFuture ? "upcoming" : cell.isToday ? "today, in progress" : cell.rate === null ? "no items" : `${cell.rate}% complete`}`} onClick={() => changeDate(cell.date)}>{n === 1 && cell.date !== firstCell ? short(cell.date) : n}</button>; })}
        </div>
        <p className="v2-meta">Tap a day to open its record.</p>
      </section>

      <section className="v2-panel v2-30d-panel v2-30d-history-panel" aria-labelledby="history-title">
        <div className="v2-30d-history-head"><h2 id="history-title" className="v2-h2">By item</h2><span className="v2-30d-dots v2-num" aria-hidden="true">{historyDates.map(d => <span key={d}>{Number(d.slice(8))}</span>)}</span></div>
        <ul className="v2-30d-history">{view.history.map(row => <li key={row.itemId}>
          <span lang="ko">{row.label}</span>
          <span className="v2-30d-dots">{row.days.map((status, index) => <span key={historyDates[index]} className="v2-30d-dot" data-state={status} role="img" aria-label={`${short(historyDates[index])} ${STATUS_LABEL[status]}`}>{status === "missed" && <X size={9} strokeWidth={4} aria-hidden="true" />}</span>)}</span>
        </li>)}</ul>
        <div className="v2-30d-legend" aria-hidden="true"><span><i data-state="done" />Done</span><span><i data-state="missed" />Missed ✕</span><span><i data-state="pending" />In progress</span></div>
      </section>

      <section className="v2-panel v2-30d-panel" aria-labelledby="reflection-title">
        <div className="v2-30d-section-head"><h2 id="reflection-title" className="v2-30d-h2-lg">Daily Reflection</h2><span className="v2-meta v2-num">{short(view.date)}</span></div>
        <div className="v2-30d-prompts"><b>Questions to consider</b><ul>{PROMPTS.map(prompt => <li key={prompt}>{prompt}</li>)}</ul></div>
        <label htmlFor="thirty-day-reflection" className="v2-30d-label">{isToday ? "Today's note" : `Note · ${short(view.date)}`}</label>
        <textarea id="thirty-day-reflection" className="v2-control v2-30d-reflection" maxLength={5000} value={reflectionValue} disabled={readOnly} onChange={event => { setReflectionValue(event.target.value); setReflectionSave("pending"); try { localStorage.setItem(draftKey(projectId, view.date), event.target.value); } catch { /* preserve in memory */ } }} placeholder="No need to answer each question. Write whatever comes to mind." />
        {reflectionError && <p className="v2-meta v2-danger-text" role="alert">{reflectionError}</p>}
        <div className="v2-30d-reflection-actions">
          <span className="v2-meta" aria-live="polite" data-saved={reflectionSave === "saved" || undefined}>{reflectionSave === "saving" ? "Saving…" : reflectionSave === "pending" ? `${reflectionValue.length} chars · not saved yet` : reflectionSave === "saved" && view.reflection.updatedAt ? `Saved · ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" }).format(new Date(view.reflection.updatedAt))}` : reflectionSave === "failed" ? "Save failed" : view.reflection.updatedAt ? "Saved" : "Not written yet"}</span>
          {reflectionSave === "failed" && <button type="button" className="v2-btn" onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.id)}><RotateCcw size={15} aria-hidden="true" />Retry</button>}
          <button type="button" className="v2-btn v2-btn-primary" disabled={readOnly || reflectionSave === "saving" || reflectionValue === view.reflection.body} onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.value === reflectionValue ? reflectionRetry.current.id : undefined)}>Save</button>
        </div>
      </section>
      </div>}

      {notice && <div className="v2-30d-snackbar" role="status"><span>{notice.text}</span>{notice.undo && <button type="button" className="v2-link-btn" onClick={notice.undo}><RotateCcw size={14} aria-hidden="true" /> Undo</button>}</div>}
      {pageError && <p className="v2-meta" role="alert">{pageError}</p>}
    </div>
  </AppShell>;
}
