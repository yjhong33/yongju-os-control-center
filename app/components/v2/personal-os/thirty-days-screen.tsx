"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, CalendarRange, Check, History, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { CalendarDots, CalendarDot, ChartBar, ListChecks, NotePencil, Rows } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import AppShell from "../app-shell";
import { addDays, diffDays, isIsoDate } from "@/lib/personal-os/model.mjs";
import { clampToPeriod, EVERY_DAY, mutationId, thirtyDaysApi, WEEKDAYS_ONLY, WEEKEND_ONLY, type ThirtyDayItem, type ThirtyDayListItem, type ThirtyDayView } from "./thirty-days-data";
import ThirtyDaysInsights from "./thirty-days-insights";
import { useTabSwipe } from "../tab-swipe";
import { itemSuggestions, resolveNewItem } from "@/lib/personal-os/item-match.mjs";

type PageState = "loading" | "ready" | "missing" | "error";
type SaveState = "idle" | "pending" | "saving" | "saved" | "failed";
type Tab = "log" | "insights";
// Design: "Curlio 홈 UX 개선" canvas, artboards "30 Days Project · 기록 / 인사이트" (docs/design/30days/reference).
const short = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;
const dayIndexMonday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const draftKey = (projectId: string, date: string) => `curlio-30days:reflection:${projectId}:${date}`;
// Intended Korean (user request 2026-11-12): this screen's app text is Korean; the h1 keeps the project's English name.
const PROMPTS = ["오늘 가장 잘한 선택은?", "못 지킨 항목은 어떤 상황에서 무너졌나?", "내일 하나만 바꾼다면?"];
const STATUS_LABEL = { done: "완료", missed: "미완료", pending: "진행 중", na: "대상 아님" } as const;
const WEEKDAYS_KO = ["월", "화", "수", "목", "금", "토", "일"];
const WEEKDAY_NAMES = WEEKDAYS_KO;
/**
 * Sets (user request 2026-11-22): every item belongs to 매일 (the default), Routine (weekdays), Weekend, or 직접 (chosen days); Routine / Weekend are written in English (user request).
 * They are named weekday rules on the same per-item weekdays, so records and rates follow them from the day of a change.
 */
const SETS = [
  { key: "daily", name: "매일", days: "기본 · 요일 상관없이", mask: EVERY_DAY },
  { key: "routine", name: "Routine", days: "월–금", mask: WEEKDAYS_ONLY },
  { key: "weekend", name: "Weekend", days: "토·일", mask: WEEKEND_ONLY },
] as const;
type SetKey = (typeof SETS)[number]["key"] | "custom";
const setOf = (mask = EVERY_DAY): SetKey => SETS.find(set => set.mask === mask)?.key ?? "custom";
/** "매일" / "Routine" / "Weekend", or the days themselves ("월·수·금"). */
const weekdaySummary = (mask = EVERY_DAY) => SETS.find(set => set.mask === mask)?.name ?? WEEKDAY_NAMES.filter((_, index) => mask & (1 << index)).join("·");
/** Everything on the list that day (also items not counted on its weekday). Older servers: the counted items, every day. */
const listOf = (view: ThirtyDayView): ThirtyDayListItem[] => view.listItems ?? view.items.map(item => ({ id: item.id, label: item.label, sortOrder: item.sortOrder, weekdays: item.weekdays ?? EVERY_DAY, scheduled: true }));
const TABS = [{ id: "log", label: "기록", icon: ListChecks }, { id: "insights", label: "인사이트", icon: ChartBar }] as const;
const HISTORY_DAYS = 7;
const timeKo = (ms: number) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));

// Session memory (user decision 2026-11-17, option A): today's record from this tab's last visit, kept in memory only for
// 5 minutes, is shown at once when the screen opens again; the fresh read replaces it. Dropped on 401.
let lastToday: { at: number; id: string; data: ThirtyDayView; today: string; dayNumber: number } | null = null;
const rememberedToday = () => {
  if (!lastToday || Date.now() - lastToday.at > 5 * 60_000) return null;
  try { if (new URL(window.location.href).searchParams.get("date")) return null; } catch { return null; }
  return lastToday;
};

export default function ThirtyDaysScreen() {
  const [memo] = useState(() => (typeof window === "undefined" ? null : rememberedToday()));
  const [pageState, setPageState] = useState<PageState>(memo ? "ready" : "loading");
  const [view, setView] = useState<ThirtyDayView | null>(memo?.data ?? null);
  const [projectId, setProjectId] = useState(memo?.id ?? "");
  const [date, setDate] = useState(memo?.data.date ?? "");
  const [tab, setTab] = useState<Tab>("log");
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingChecks, setPendingChecks] = useState<Set<string>>(() => new Set());
  const [editMode, setEditMode] = useState(false);
  const [todoPage, setTodoPage] = useState(0);
  const todoPager = useRef<HTMLDivElement | null>(null);
  const [newLabel, setNewLabel] = useState("");
  // One habit, one item (2026-11-21): before a typed name is saved, a similar existing / earlier / common item is offered.
  // Which set a new item goes into (매일 by default; a set's "+ 추가" picks it).
  const [addSet, setAddSet] = useState<(typeof SETS)[number]["key"]>("daily");
  const [addPrompt, setAddPrompt] = useState<{ typed: string; kind: "active" | "earlier" | "preset"; label: string; id?: string } | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>(() => memo ? Object.fromEntries(listOf(memo.data).map(item => [item.id, item.label])) : {});
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null);
  const [reflectionValue, setReflectionValue] = useState(memo?.data.reflection.body ?? "");
  const [reflectionSave, setReflectionSave] = useState<SaveState>("idle");
  const [reflectionError, setReflectionError] = useState("");
  const reflectionRetry = useRef<{ value: string; id: string } | null>(null);
  const reflectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checksInFlight = useRef(0);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ log: null, insights: null });
  const panes = useRef<HTMLDivElement | null>(null);
  // Insights is mounted (hidden) shortly after the log loads, so switching tabs shows ready data instead of a spinner.
  // refreshKey re-reads it quietly after anything that changes the record.
  const [insightsMounted, setInsightsMounted] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  // Real KST today and its Day number from /active; the day view's own numbers follow the requested date, which is
  // clamped into the period when the experiment has ended or not started yet.
  const [realToday, setRealToday] = useState(memo?.today ?? "");
  const [todayDay, setTodayDay] = useState(memo?.dayNumber ?? 0);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [periodDraft, setPeriodDraft] = useState({ start: "", end: "" });
  const [periodSaving, setPeriodSaving] = useState(false);
  const [periodError, setPeriodError] = useState("");
  const todayOf = (data: ThirtyDayView | null) => realToday || (data?.calendar.find(day => day.isToday)?.date ?? data?.date ?? "");
  const canEditDate = Boolean(view && (view.date === todayOf(view) || view.date === addDays(todayOf(view), -1)));

  const applyView = (id: string, data: ThirtyDayView) => {
    setProjectId(id); setDate(data.date); setView(data);
    setEditValues(Object.fromEntries(listOf(data).map(item => [item.id, item.label])));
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
      applyView(active.experiment.id, await thirtyDaysApi.day(active.experiment.id, nextDate, HISTORY_DAYS));
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 401) lastToday = null;
      if (status === 404) setPageState("missing");
      else { setPageError(error instanceof Error ? error.message : "프로젝트를 불러오지 못했어요."); setPageState("error"); }
    }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDay(); }, 0);
    return () => { window.clearTimeout(timer); if (noticeTimer.current) clearTimeout(noticeTimer.current); if (checkRefreshTimer.current) clearTimeout(checkRefreshTimer.current); };
  }, [loadDay]);

  const start = async () => {
    if (busy) return;
    setBusy(true); setPageError("");
    try { await thirtyDaysApi.bootstrap(); setPageState("loading"); await loadDay(); }
    catch (error) { setPageError(error instanceof Error ? error.message : "프로젝트를 시작하지 못했어요."); }
    finally { setBusy(false); }
  };
  const refreshDay = async (id: string, selected: string) => {
    try {
      const data = await thirtyDaysApi.day(id, selected, HISTORY_DAYS);
      setDate(data.date); setView(data); setEditValues(Object.fromEntries(listOf(data).map(item => [item.id, item.label])));
      setRefreshKey(key => key + 1);
      return data;
    } catch {
      showNotice("저장했지만 최신 상태를 불러오지 못했어요. 새로고침해 주세요.");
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
    if (next === tab) return;
    setTabDir(next === "insights" ? 1 : -1); setInsightsMounted(true);
    setTab(next); setUrl({ tab: next });
    if (focus) tabRefs.current[next]?.focus();
  };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    selectTab(event.key === "Home" ? "log" : event.key === "End" ? "insights" : tab === "log" ? "insights" : "log", true);
  };
  // Picking a date updates the screen in place (user report 2026-11-15: the whole screen blinked to a skeleton). A day
  // seen before shows at once from memory and is then refreshed; a new one dims the content until it arrives.
  const dayCache = useRef(new Map<string, ThirtyDayView>());
  const dayRequest = useRef(0);
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (!view) return;
    dayCache.current.set(view.date, view);
    if (realToday && view.date === realToday && projectId) lastToday = { at: Date.now(), id: projectId, data: view, today: realToday, dayNumber: todayDay };
  }, [view, realToday, todayDay, projectId]);
  const changeDate = (next: string) => {
    if (!view || !isIsoDate(next) || next === view.date) return;
    const today = todayOf(view);
    if (next < addDays(view.experiment.startDate, -3) || next > today || next > view.experiment.endDate) return;
    setDate(next); setUrl({ date: next === today ? null : next });
    const cached = dayCache.current.get(next);
    if (cached) applyView(projectId, cached);
    const request = ++dayRequest.current;
    setSwitching(!cached);
    thirtyDaysApi.day(projectId, next, HISTORY_DAYS).then(data => { if (request === dayRequest.current) applyView(projectId, data); })
      .catch(error => { if (request === dayRequest.current) showNotice(error instanceof Error ? error.message : "그날 기록을 불러오지 못했어요."); })
      .finally(() => { if (request === dayRequest.current) setSwitching(false); });
  };

  const openPeriod = () => {
    if (!view) return;
    setPeriodDraft({ start: view.experiment.startDate, end: view.experiment.endDate }); setPeriodError(""); setPeriodOpen(open => !open);
  };
  const periodProblem = !isIsoDate(periodDraft.start) || !isIsoDate(periodDraft.end) ? "시작일과 종료일을 선택해 주세요."
    : periodDraft.end < periodDraft.start ? "종료일은 시작일과 같거나 그 이후여야 해요."
    : diffDays(periodDraft.end, periodDraft.start) > 3650 ? "기간은 최대 10년까지 설정할 수 있어요." : "";
  const savePeriod = async (event: FormEvent) => {
    event.preventDefault();
    if (!view || periodSaving || periodProblem) return;
    setPeriodSaving(true); setPeriodError("");
    try {
      await thirtyDaysApi.updatePeriod(projectId, periodDraft.start, periodDraft.end);
      setPeriodOpen(false); setUrl({ date: null });
      await loadDay(realToday || undefined);
      setRefreshKey(key => key + 1); showNotice(`기간을 ${short(periodDraft.start)} – ${short(periodDraft.end)}로 저장했어요.`);
    } catch (error) { setPeriodError(error instanceof Error ? error.message : "기간을 저장하지 못했어요."); }
    finally { setPeriodSaving(false); }
  };

  // Checks are optimistic and independent per item, so several items can be ticked in a row. The summary, calendar and
  // history reload once after the last check settles.
  const saveCheck = async (item: ThirtyDayItem) => {
    if (!view || !canEditDate || pendingChecks.has(item.id)) return;
    const next = !item.done; const selected = view.date;
    // The tile and its column in 항목별 기록 change together, at once; the re-read after the last check confirms both.
    const flip = (done: boolean) => setView(current => current ? {
      ...current,
      items: current.items.map(row => row.id === item.id ? { ...row, done } : row),
      history: current.history.map(row => row.itemId !== item.id ? row : { ...row, days: row.days.map((status, index) => index !== row.days.length - 1 || status === "na" ? status : done ? "done" : selected >= todayOf(current) ? "pending" : "missed") }),
    } : current);
    flip(next); checksInFlight.current += 1;
    setPendingChecks(current => new Set(current).add(item.id));
    try {
      await thirtyDaysApi.check(item.id, selected, next);
    } catch (error) {
      flip(item.done); showNotice(`‘${item.label}’을 저장하지 못했어요. ${error instanceof Error ? error.message : "다시 시도해 주세요."}`);
    } finally {
      checksInFlight.current -= 1;
      setPendingChecks(current => { const copy = new Set(current); copy.delete(item.id); return copy; });
      if (checkRefreshTimer.current) clearTimeout(checkRefreshTimer.current);
      checkRefreshTimer.current = setTimeout(() => { if (checksInFlight.current === 0) void refreshDay(projectId, selected); }, 500);
    }
  };
  // Items deleted earlier in this project (still in the record history). Choosing one turns it back on, so its days continue.
  const earlierItems = view ? view.history.filter(row => !listOf(view).some(item => item.id === row.itemId)).map(row => ({ id: row.itemId, label: row.label })) : [];
  const createItem = async (label: string) => {
    if (!view || busy) return;
    setBusy(true);
    try { await thirtyDaysApi.addItem(projectId, label, undefined, SETS.find(set => set.key === addSet)?.mask); setNewLabel(""); setAddPrompt(null); await refreshDay(projectId, view.date); }
    catch (error) { showNotice(error instanceof Error ? error.message : "저장하지 못했어요."); }
    finally { setBusy(false); }
  };
  const restoreEarlier = async (id: string, label: string) => {
    if (!view || busy) return;
    setBusy(true);
    try { await thirtyDaysApi.restoreItem(id); setNewLabel(""); setAddPrompt(null); await refreshDay(projectId, view.date); showNotice(`‘${label}’을 다시 켰어요. 지난 기록이 이어져요.`); }
    catch (error) { showNotice(error instanceof Error ? error.message : "다시 켜지 못했어요."); }
    finally { setBusy(false); }
  };
  const addItem = async (event: FormEvent) => {
    event.preventDefault();
    // The field's own value: an Android Korean IME may still be composing when 추가 is tapped (2026-11-15).
    const field = document.getElementById("thirty-day-new-item") as HTMLInputElement | null;
    const label = (field?.value ?? newLabel).trim(); if (!label || !view || busy) return;
    if ([...label].length > 30) { showNotice("이름은 30자 이하로 입력해 주세요."); return; }
    const found = resolveNewItem(label, { active: listOf(view), earlier: earlierItems });
    if (found.kind === "active") { setAddPrompt({ typed: label, kind: "active", label: found.item.label }); return; }
    if (found.kind === "earlier") { setAddPrompt({ typed: label, kind: "earlier", label: found.item.label, id: found.item.id }); return; }
    if (found.kind === "preset") { setAddPrompt({ typed: label, kind: "preset", label: found.label }); return; }
    await createItem(label);
  };
  const saveLabel = async (item: { id: string; label: string }) => {
    const label = (editValues[item.id] ?? item.label).trim();
    if (label === item.label) return;
    if (!label || [...label].length > 30) { setEditValues(values => ({ ...values, [item.id]: item.label })); showNotice("이름은 1–30자로 입력해 주세요."); return; }
    setBusy(true);
    try { await thirtyDaysApi.updateItem(item.id, { label }); if (view) await refreshDay(projectId, view.date); }
    catch (error) { setEditValues(values => ({ ...values, [item.id]: item.label })); showNotice(error instanceof Error ? error.message : "저장하지 못했어요."); }
    finally { setBusy(false); }
  };
  // Weekdays an item counts on (2026-11-21): saved at once, from today on; earlier days keep their rule.
  const [openDays, setOpenDays] = useState<string | null>(null);
  const [dayDrafts, setDayDrafts] = useState<Record<string, number>>({});
  const saveWeekdays = async (item: ThirtyDayListItem, next: number) => {
    if (next === 0) { showNotice("하루 이상은 남겨 주세요."); return; }
    const before = dayDrafts[item.id] ?? item.weekdays;
    if (next === before) return;
    setDayDrafts(drafts => ({ ...drafts, [item.id]: next }));
    try { await thirtyDaysApi.updateItem(item.id, { weekdays: next }); if (view) await refreshDay(projectId, view.date); setDayDrafts(drafts => { const rest = { ...drafts }; delete rest[item.id]; return rest; }); }
    catch (error) { setDayDrafts(drafts => ({ ...drafts, [item.id]: before })); showNotice(error instanceof Error ? error.message : "요일을 저장하지 못했어요."); }
  };
  const archive = async (item: { id: string; label: string }) => {
    setBusy(true);
    try {
      await thirtyDaysApi.archiveItem(item.id); if (view) await refreshDay(projectId, view.date);
      showNotice(`‘${item.label}’ 삭제됨`, () => { void (async () => { setBusy(true); try { await thirtyDaysApi.restoreItem(item.id); await refreshDay(projectId, date); setNotice(null); } catch (error) { showNotice(error instanceof Error ? error.message : "삭제를 되돌리지 못했어요."); } finally { setBusy(false); } })(); });
    } catch (error) { showNotice(error instanceof Error ? error.message : "항목을 삭제하지 못했어요."); }
    finally { setBusy(false); }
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
      setReflectionSave("failed"); setReflectionError(error instanceof Error ? error.message : "저장하지 못했어요.");
    }
  }, [view, canEditDate, projectId]);
  useEffect(() => {
    if (!view || !canEditDate || reflectionValue === view.reflection.body) return;
    reflectionTimer.current = setTimeout(() => { reflectionTimer.current = null; void persistReflection(reflectionValue); }, 800);
    return () => { if (reflectionTimer.current) { clearTimeout(reflectionTimer.current); reflectionTimer.current = null; } };
  }, [reflectionValue, view, canEditDate, persistReflection]);

  const swipe = useTabSwipe(panes, pageState === "ready", dir => selectTab(dir === 1 ? "insights" : "log"), dir => (dir === 1 ? tab === "log" : tab === "insights"));
  useEffect(() => {
    if (pageState !== "ready" || insightsMounted) return;
    const timer = window.setTimeout(() => setInsightsMounted(true), 600);
    return () => window.clearTimeout(timer);
  }, [pageState, insightsMounted]);

  // Back returns to where this screen was opened from (Home or Projects); a direct visit falls back to Projects.
  const goBack = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    try { if (window.history.length > 1 && document.referrer && new URL(document.referrer).origin === window.location.origin) { event.preventDefault(); window.history.back(); } } catch { /* use the link */ }
  };
  const backLink = <Link href="/projects" className="v2-icon-btn v2-30d-back" aria-label="뒤로" onClick={goBack}><ArrowLeft size={20} aria-hidden="true" /></Link>;
  if (pageState === "loading") return <AppShell active="projects" maxWidth={720} newTask={false}><div className="v2-30d-stack" aria-busy="true"><p className="v2-sr-only" role="status">30 Days Project 불러오는 중…</p><span className="v2-skel v2-30d-skel-line" /><span className="v2-skel v2-30d-skel-tabs" /><span className="v2-skel v2-30d-skel-block" /><span className="v2-skel v2-30d-skel-block" /></div></AppShell>;
  if (pageState === "missing") return <AppShell active="projects" maxWidth={720} newTask={false}>{backLink}<section className="v2-panel v2-30d-panel"><h1 className="v2-h1">30 Days Project</h1><p className="v2-body">첫 30일 실험 기록을 시작해 보세요.</p><button type="button" className="v2-btn v2-btn-primary" disabled={busy} onClick={() => void start()}>{busy ? "준비 중…" : "30 Days Project 시작"}</button>{pageError && <p className="v2-meta" role="alert">{pageError}</p>}</section></AppShell>;
  if (pageState === "error" || !view) return <AppShell active="projects" maxWidth={720} newTask={false}>{backLink}<section className="v2-panel v2-30d-panel"><h1 className="v2-h1">30 Days Project</h1><p className="v2-meta" role="alert">프로젝트를 불러오지 못했어요 · {pageError}</p><button type="button" className="v2-btn" onClick={() => { setPageState("loading"); setPageError(""); void loadDay(date || undefined); }}>다시 시도</button></section></AppShell>;

  const today = todayOf(view);
  const totalDays = view.experiment.totalDays;
  const dayText = todayDay > totalDays ? "종료" : todayDay < 1 ? `${1 - todayDay}일 후 시작` : `Day ${todayDay}`;
  const todayInWindow = today >= addDays(view.experiment.startDate, -3) && today <= view.experiment.endDate;
  const draftDays = periodProblem ? null : diffDays(periodDraft.end, periodDraft.start) + 1;
  const done = view.items.filter(item => item.done).length;
  const listed = listOf(view);
  const resting = listed.filter(item => !item.scheduled);
  const readOnly = !canEditDate;
  const isToday = view.date === today;
  const dayName = isToday ? "오늘" : view.date === addDays(today, -1) ? "어제" : short(view.date);
  // 항목별 기록 shows a week (user request 2026-11-20): every day read asks for 7 days of history (30D-READ-01).
  // Days before the experiment's start, or before an item existed, are blank boxes, so the 7 columns always line up.
  const historyDates = [-6, -5, -4, -3, -2, -1, 0].map(offset => addDays(view.date, offset));
  const historyCols = historyDates.map((date, index) => ({ date, index, before: date < view.experiment.startDate }));
  // 항목별 기록 follows the current 할 일 list (same items, same order, current names). The day endpoint also returns
  // renamed-away and deleted items; those stay in the data but are not rows here. An older 4-day answer (cached) lines
  // up at the right end.
  // Every item on the list, including one resting today (its off days show as 대상 아님).
  const historyRows = listed.map(item => {
    const got = view.history.find(entry => entry.itemId === item.id)?.days ?? [];
    const pad = historyDates.length - got.length;
    const days = historyCols.map(({ index, before }) => before ? "na" as const : (got[index - pad] ?? "na"));
    return { itemId: item.id, label: item.label, days };
  });
  const TODO_PAGE = 6;
  // The list ends with a dashed 추가하기 cell (same as Home) that opens the edit form with its field focused.
  const canAddCell = !readOnly && view.items.length > 0 && listed.length < 12;
  const todoCells: Array<ThirtyDayItem | "add"> = [...view.items, ...(canAddCell ? ["add" as const] : [])];
  const todoPages = Array.from({ length: Math.ceil(todoCells.length / TODO_PAGE) }, (_, i) => todoCells.slice(i * TODO_PAGE, (i + 1) * TODO_PAGE));
  const openAdd = () => { setEditMode(true); setNewLabel(""); window.setTimeout(() => document.getElementById("thirty-day-new-item")?.focus(), 60); };
  const checkItem = (item: ThirtyDayItem | "add") => item === "add" ? <li key="add" className="v2-30d-item">
    <button type="button" className="v2-30d-check v2-30d-add-cell" onClick={openAdd}><span className="v2-30d-box" aria-hidden="true"><Plus size={12} strokeWidth={2.6} /></span><span className="v2-30d-item-label">추가하기</span></button>
  </li> : <li key={item.id} className="v2-30d-item">
    <button type="button" className="v2-30d-check" aria-pressed={item.done} aria-busy={pendingChecks.has(item.id) || undefined} disabled={readOnly} onClick={() => void saveCheck(item)}>
      <span className="v2-30d-box" aria-hidden="true">{item.done && <Check size={13} strokeWidth={3.2} />}</span>
      <span className="v2-30d-item-label" lang="ko">{item.label}</span>
    </button>
  </li>;
  const firstCell = view.calendar[0]?.date;
  const head = (id: string, title: string, Icon: PhosphorIcon, tone: string, extra?: React.ReactNode, aside?: React.ReactNode) =>
    <div className="v2-30d-section-head"><h2 id={id} className="v2-30d-h2"><span className="v2-30d-ico" data-tone={tone} aria-hidden="true"><Icon size={15} weight="duotone" /></span>{title}{extra}</h2>{aside}</div>;

  return <AppShell active="projects" maxWidth={720} newTask={false}>
    <div className="v2-30d-stack">
      <header className="v2-30d-header">
        {backLink}
        <div className="v2-30d-title"><h1>30 Days Project</h1><p className="v2-num"><b>{dayText}</b> · {short(view.experiment.startDate)} – {short(view.experiment.endDate)}</p></div>
        <button type="button" className="v2-icon-btn v2-30d-back" aria-label="기간 변경" aria-expanded={periodOpen} aria-controls="thirty-period" onClick={openPeriod}><CalendarRange size={19} aria-hidden="true" /></button>
      </header>

      {periodOpen && <form id="thirty-period" className="v2-panel v2-30d-panel v2-30d-period v2-30d-fade" onSubmit={savePeriod} aria-labelledby="period-title">
        {head("period-title", "실험 기간", CalendarDot, "blue", undefined, draftDays !== null ? <span className="v2-30d-pill v2-num">{draftDays}일</span> : undefined)}
        <div className="v2-30d-period-fields">
          <label className="v2-label">시작일<input className="v2-control" type="date" required value={periodDraft.start} max={periodDraft.end || undefined} onChange={event => setPeriodDraft(d => ({ ...d, start: event.target.value }))} /></label>
          <label className="v2-label">종료일<input className="v2-control" type="date" required value={periodDraft.end} min={periodDraft.start || undefined} onChange={event => setPeriodDraft(d => ({ ...d, end: event.target.value }))} /></label>
        </div>
        <div className="v2-30d-quick" role="group" aria-label="기간 빠르게 설정">{[7, 14, 30, 66, 100].map(n => <button key={n} type="button" className="v2-30d-chip" aria-pressed={draftDays === n} disabled={!isIsoDate(periodDraft.start)} onClick={() => setPeriodDraft(d => ({ ...d, end: addDays(d.start, n - 1) }))}>{n}일</button>)}</div>
        <p className="v2-30d-hint">기간을 바꿔도 체크와 회고는 그대로 남아요. 새 기간 밖의 날짜는 숨겨질 뿐 삭제되지 않아요.</p>
        {(periodProblem || periodError) && <p className="v2-30d-hint v2-danger-text" role="alert">{periodError || periodProblem}</p>}
        <div className="v2-30d-actions"><button type="button" className="v2-btn v2-30d-btn" onClick={() => setPeriodOpen(false)}>취소</button><button type="submit" className="v2-btn v2-btn-primary v2-30d-btn" disabled={periodSaving || Boolean(periodProblem) || (periodDraft.start === view.experiment.startDate && periodDraft.end === view.experiment.endDate)}>{periodSaving ? "저장 중…" : "기간 저장"}</button></div>
      </form>}

      <div className="v2-30d-tabs" role="tablist" aria-label="30 Days Project 보기" data-active={tab}>
        {TABS.map(({ id, label, icon: Icon }) => <button key={id} ref={node => { tabRefs.current[id] = node; }} type="button" role="tab" id={`thirty-tab-${id}`} aria-controls={`thirty-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onKeyDown={onTabKey} onClick={() => selectTab(id)}><Icon size={16} weight={tab === id ? "duotone" : "regular"} aria-hidden="true" />{label}</button>)}
        <span className="v2-30d-tab-ink" aria-hidden="true" />
      </div>

      <div ref={panes} className="v2-30d-panes" {...swipe}>
      <div role="tabpanel" id="thirty-panel-log" aria-labelledby="thirty-tab-log" className="v2-30d-stack v2-30d-pane" data-dir={tabDir} data-switching={switching || undefined} aria-busy={switching || undefined} hidden={tab !== "log"}>

      {!isToday && <div className="v2-30d-viewing" role="status"><span>{todayDay > totalDays ? <><b>{short(view.experiment.endDate)}</b>에 실험이 끝났어요. 기록은 읽기 전용이에요.</> : todayDay < 1 ? <><b>{short(view.experiment.startDate)}</b>에 시작해요. 첫날부터 체크할 수 있어요.</> : <><b>{dayName}</b> 기록 · {readOnly ? "읽기 전용 (오늘과 어제만 수정 가능)" : "아직 수정할 수 있어요"}</>}</span>{todayInWindow && <button type="button" className="v2-link-btn" onClick={() => changeDate(today)}>오늘로</button>}</div>}

      <section className="v2-panel v2-30d-panel" aria-labelledby="todo-title">
        {head("todo-title", "할 일", ListChecks, "teal", <span className="v2-30d-pill v2-num" aria-label={`${view.items.length}개 중 ${done}개 완료`}><b>{done}</b>/{view.items.length}</span>,
          <button type="button" className="v2-icon-btn v2-30d-edit-btn" aria-label={editMode ? "편집 완료" : "할 일 편집"} aria-pressed={editMode} onClick={() => { setEditMode(value => !value); setNewLabel(""); }}>{editMode ? <Check size={17} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}</button>)}
        {!editMode ? <div className="v2-30d-fade" key="check">
          {!view.items.length ? <p className="v2-30d-hint">{resting.length ? "이날은 지킬 항목이 없는 요일이에요." : "아직 항목이 없어요. 연필 버튼으로 추가해 보세요."}</p>
            : todoPages.length <= 1 ? <ul className="v2-30d-items">{todoCells.map(checkItem)}</ul>
            : <>
              {/* Up to 6 per page; more slide sideways (its own scroller, so the tab swipe leaves it alone). */}
              <div ref={todoPager} className="v2-30d-pages" data-no-swipe="" aria-label="할 일 목록, 옆으로 넘겨 보기"
                onScroll={event => { const el = event.currentTarget; const next = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (next !== todoPage) setTodoPage(next); }}>
                {todoPages.map((page, index) => <ul key={index} className="v2-30d-items v2-30d-page" aria-label={`${index + 1}/${todoPages.length}쪽`}>{page.map(checkItem)}</ul>)}
              </div>
              <div className="v2-30d-page-dots" role="group" aria-label="할 일 쪽 이동">{todoPages.map((_, index) => <button key={index} type="button" aria-label={`${index + 1}쪽`} aria-current={index === todoPage || undefined}
                onClick={() => { const el = todoPager.current; if (el) el.scrollTo({ left: index * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}><span aria-hidden="true" /></button>)}</div>
            </>}
          {resting.length > 0 && <p className="v2-30d-hint v2-30d-resting">쉬는 요일 · {resting.map(item => item.label).join(", ")}</p>}
        </div> : <div className="v2-30d-fade v2-30d-edit" key="edit">
          {(() => { const row = (item: ThirtyDayListItem) => { const mask = dayDrafts[item.id] ?? item.weekdays, open = openDays === item.id; return <li key={item.id} data-open={open || undefined}>
              <input aria-label={`${item.label} 이름`} className="v2-control" lang="ko" maxLength={30} value={editValues[item.id] ?? item.label} onChange={event => setEditValues(values => ({ ...values, [item.id]: event.target.value }))} onBlur={() => void saveLabel(item)} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); } }} />
              <button type="button" className="v2-30d-days-btn" data-every={mask === EVERY_DAY || undefined} aria-expanded={open} aria-controls={`days-${item.id}`} aria-label={`${item.label}: ${weekdaySummary(mask)}. 바꾸기`} onClick={() => setOpenDays(open ? null : item.id)}>{weekdaySummary(mask)}</button>
              <button type="button" className="v2-30d-delete" aria-label={`${item.label} 삭제`} disabled={busy || listed.length <= 1} onClick={() => void archive(item)}><Trash2 size={17} aria-hidden="true" /></button>
              {open && <div id={`days-${item.id}`} className="v2-30d-days v2-30d-fade" role="group" aria-label={`${item.label} 지킬 요일`}>
                <div className="v2-30d-days-quick">{SETS.map(set => <button key={set.key} type="button" className="v2-30d-chip" aria-pressed={mask === set.mask} onClick={() => void saveWeekdays(item, set.mask)}>{set.name}<span className="v2-30d-set-days"> {set.key === "daily" ? "" : set.days}</span></button>)}</div>
                <p className="v2-30d-days-label">직접 고르기</p>
                <div className="v2-30d-days-week">{WEEKDAY_NAMES.map((name, index) => { const bit = 1 << index; return <button key={name} type="button" className="v2-30d-day" data-weekend={index >= 5 || undefined} aria-pressed={(mask & bit) !== 0} aria-label={`${name}요일`} onClick={() => void saveWeekdays(item, mask ^ bit)}>{name}</button>; })}</div>
                <p className="v2-30d-hint">오늘부터 적용돼요. 지난 날의 기록과 달성률은 그대로예요. 해당하지 않는 요일에는 목록에 나오지 않고 달성률에도 들어가지 않아요.</p>
              </div>}
            </li>; };
            const groups: Array<{ key: SetKey; name: string; days: string }> = [...SETS, { key: "custom", name: "직접 고른 요일", days: "요일을 골라 둔 항목" }];
            return <div className="v2-30d-sets">{groups.map(group => { const members = listed.filter(item => setOf(dayDrafts[item.id] ?? item.weekdays) === group.key); if (group.key === "custom" && !members.length) return null;
              return <section key={group.key} className="v2-30d-set" data-set={group.key} aria-labelledby={`set-${group.key}`}>
                <div className="v2-30d-set-head"><h3 id={`set-${group.key}`}>{group.name}</h3><span className="v2-30d-set-days">{group.days}</span><span className="v2-30d-set-count v2-num">{members.length}</span>
                  {group.key !== "custom" && <button type="button" className="v2-30d-set-add" aria-label={`${group.name}에 추가`} disabled={busy || listed.length >= 12} onClick={() => { setAddSet(group.key as (typeof SETS)[number]["key"]); window.setTimeout(() => document.getElementById("thirty-day-new-item")?.focus(), 30); }}><Plus size={14} aria-hidden="true" />추가</button>}</div>
                {members.length ? <ul className="v2-30d-edit-list">{members.map(row)}</ul> : <p className="v2-30d-hint">{group.key === "weekend" ? "주말에만 지킬 항목을 넣어 보세요." : group.key === "routine" ? "평일(월–금)에만 지킬 항목을 넣어 보세요." : "매일 지킬 항목이 없어요."}</p>}
              </section>; })}</div>;
          })()}
          <div className="v2-30d-add-to" role="group" aria-label="추가할 곳">{SETS.map(set => <button key={set.key} type="button" aria-pressed={addSet === set.key} className="v2-30d-chip" onClick={() => setAddSet(set.key)}>{set.name}</button>)}<span className="v2-30d-hint">에 추가</span></div>
          <form className="v2-30d-add" onSubmit={addItem}>
            <label className="v2-sr-only" htmlFor="thirty-day-new-item">새 할 일</label>
            <input id="thirty-day-new-item" className="v2-control" lang="ko" value={newLabel} maxLength={30} enterKeyHint="done" onChange={event => { setNewLabel(event.target.value); setAddPrompt(null); }} onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} placeholder={`${SETS.find(set => set.key === addSet)?.name}에 추가 · 고르거나 새로 쓰기`} aria-describedby="thirty-day-pick-hint" />
            <button type="submit" className="v2-btn v2-btn-soft v2-30d-btn" disabled={busy || listed.length >= 12} onPointerDown={event => event.preventDefault()}><Plus size={16} aria-hidden="true" />추가</button>
          </form>
          {addPrompt && <div className="v2-30d-match" role="alert">
            {addPrompt.kind === "active" ? <p>‘{addPrompt.label}’이(가) 이미 목록에 있어요. 같은 습관은 한 항목으로 기록해요.</p>
              : addPrompt.kind === "earlier" ? <p>예전에 쓰던 ‘{addPrompt.label}’이(가) 있어요. 다시 켜면 지난 기록이 이어져요.</p>
              : <p>‘{addPrompt.typed}’은(는) 보통 ‘{addPrompt.label}’(으)로 기록해요. 이름을 맞추면 기록이 한곳에 모여요.</p>}
            <div className="v2-30d-match-actions">
              {addPrompt.kind === "earlier" && <button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={busy || listed.length >= 12} onClick={() => void restoreEarlier(addPrompt.id!, addPrompt.label)}><History size={15} aria-hidden="true" />‘{addPrompt.label}’ 다시 켜기</button>}
              {addPrompt.kind === "preset" && <button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={busy || listed.length >= 12} onClick={() => void createItem(addPrompt.label)}><Plus size={15} aria-hidden="true" />‘{addPrompt.label}’(으)로 추가</button>}
              {addPrompt.kind !== "active" && <button type="button" className="v2-btn v2-30d-btn" disabled={busy || listed.length >= 12} onClick={() => void createItem(addPrompt.typed)}>‘{addPrompt.typed}’ 그대로 추가</button>}
              <button type="button" className="v2-btn v2-btn-ghost v2-30d-btn" onClick={() => setAddPrompt(null)}>취소</button>
            </div>
          </div>}
          {(() => {
            const choices = itemSuggestions(newLabel, { active: listed, earlier: earlierItems });
            return choices.length > 0 && <div className="v2-30d-picks" role="group" aria-label="골라서 추가">
              {choices.map(choice => <button key={`${choice.kind}-${choice.label}`} type="button" className="v2-30d-chip v2-30d-pick" data-kind={choice.kind} disabled={busy || listed.length >= 12}
                aria-label={choice.kind === "earlier" ? `${choice.label} 다시 켜기, 지난 기록 이어짐` : `${choice.label} 추가`}
                onClick={() => void (choice.kind === "earlier" ? restoreEarlier(choice.id!, choice.label) : createItem(choice.label))}>
                {choice.kind === "earlier" ? <History size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}{choice.label}</button>)}
            </div>;
          })()}
          <p id="thirty-day-pick-hint" className="v2-30d-hint">목록에서 고르면 같은 습관이 한 항목에 쌓여요. <History size={11} aria-hidden="true" /> 표시는 예전 항목이라 지난 기록이 이어져요. 목록에 없을 때만 새로 써 주세요.</p>
          <p className="v2-30d-hint">삭제해도 지난 기록은 인사이트에 남아요.</p>
        </div>}
      </section>

      <section className="v2-panel v2-30d-panel v2-30d-cal-panel" aria-labelledby="cal-title">
        {head("cal-title", "Calendar", CalendarDots, "blue", <span className="v2-30d-sub v2-num">{short(view.experiment.startDate)} – {short(view.experiment.endDate)}</span>,
          <span className="v2-30d-scale" aria-hidden="true"><i data-rate="low" /><i data-rate="medium" /><i data-rate="high" /></span>)}
        <div className="v2-30d-weekdays" aria-hidden="true">{WEEKDAYS_KO.map(day => <span key={day}>{day}</span>)}</div>
        <div className="v2-30d-calendar-grid">
          {firstCell && Array.from({ length: dayIndexMonday(firstCell) }, (_, index) => <span key={`pad-${index}`} aria-hidden="true" />)}
          {view.calendar.map(cell => { const n = Number(cell.date.slice(8)); return <button key={cell.date} type="button" className="v2-30d-calendar-day v2-num" data-rate={cell.rate === null ? "none" : cell.rate >= 80 ? "high" : cell.rate >= 60 ? "medium" : "low"} data-today={cell.isToday || undefined} data-selected={cell.date === date || undefined} disabled={cell.isFuture} aria-current={cell.date === date ? "date" : undefined} aria-label={`${short(cell.date)}, ${cell.isFuture ? "예정" : cell.isToday ? "오늘, 진행 중" : cell.rate === null ? "대상 항목 없음" : `달성률 ${cell.rate}%`}`} onClick={() => changeDate(cell.date)}>{n === 1 && cell.date !== firstCell ? short(cell.date) : n}</button>; })}
        </div>
      </section>

      <section className="v2-panel v2-30d-panel v2-30d-history-panel" aria-labelledby="history-title">
        {head("history-title", "항목별 기록", Rows, "violet", undefined, <span className="v2-30d-dots v2-30d-dots-week v2-num" aria-hidden="true">{historyCols.map(col => <span key={col.date} data-before={col.before || undefined} data-today={col.date === today || undefined}>{Number(col.date.slice(8))}</span>)}</span>)}
        {view.date < view.experiment.startDate ? <p className="v2-30d-hint">{short(view.experiment.startDate)}부터 기록이 쌓여요.</p> : <ul className="v2-30d-history">{historyRows.map(row => <li key={row.itemId}>
          <span lang="ko">{row.label}</span>
          <span className="v2-30d-dots v2-30d-dots-week">{historyCols.map(({ date, index }) => { const status = row.days[index] ?? "na"; return <span key={date} className="v2-30d-dot" data-state={status} role="img" aria-label={`${short(date)} ${STATUS_LABEL[status]}`}>{status === "missed" && <X size={9} strokeWidth={4} aria-hidden="true" />}{status === "done" && <Check size={9} strokeWidth={4} aria-hidden="true" />}</span>; })}</span>
        </li>)}</ul>}
        <div className="v2-30d-legend" aria-hidden="true"><span><i data-state="done" />완료</span><span><i data-state="missed" />미완료</span><span><i data-state="pending" />진행 중</span><span><i data-state="na" />기록 없음</span></div>
      </section>

      <section className="v2-panel v2-30d-panel" aria-labelledby="reflection-title">
        {head("reflection-title", "Daily Reflection", NotePencil, "amber", undefined, <span className="v2-30d-sub v2-num">{short(view.date)}</span>)}
        <div className="v2-30d-prompts"><b>생각해 볼 질문</b><ul>{PROMPTS.map(prompt => <li key={prompt}>{prompt}</li>)}</ul></div>
        <label htmlFor="thirty-day-reflection" className="v2-30d-label">{isToday ? "오늘의 코멘트" : `${short(view.date)} 코멘트`}</label>
        <textarea id="thirty-day-reflection" className="v2-control v2-30d-reflection" lang="ko" maxLength={5000} value={reflectionValue} disabled={readOnly} onChange={event => { setReflectionValue(event.target.value); setReflectionSave("pending"); try { localStorage.setItem(draftKey(projectId, view.date), event.target.value); } catch { /* preserve in memory */ } }} placeholder={"질문에 하나씩 답하지 않아도 돼요.\n떠오르는 대로 적어 주세요."} />
        {reflectionError && <p className="v2-30d-hint v2-danger-text" role="alert">{reflectionError}</p>}
        <div className="v2-30d-actions">
          <span className="v2-30d-status" aria-live="polite" data-saved={reflectionSave === "saved" || undefined}>{reflectionSave === "saving" ? "저장 중…" : reflectionSave === "pending" ? `${reflectionValue.length}자 · 저장 전` : reflectionSave === "saved" && view.reflection.updatedAt ? <><Check size={13} aria-hidden="true" />저장됨 · {timeKo(view.reflection.updatedAt)}</> : reflectionSave === "failed" ? "저장 실패" : view.reflection.updatedAt ? "저장됨" : "아직 작성 전"}</span>
          {reflectionSave === "failed" && <button type="button" className="v2-btn v2-30d-btn" onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.id)}><RotateCcw size={15} aria-hidden="true" />다시 시도</button>}
          <button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={readOnly || reflectionSave === "saving" || reflectionValue === view.reflection.body} onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.value === reflectionValue ? reflectionRetry.current.id : undefined)}>저장</button>
        </div>
      </section>
      </div>

      {insightsMounted && <div role="tabpanel" id="thirty-panel-insights" aria-labelledby="thirty-tab-insights" className="v2-30d-pane" data-dir={tabDir} hidden={tab !== "insights"}>
        <ThirtyDaysInsights view={view} today={today} refreshKey={refreshKey} onOpenDay={day => { changeDate(day); selectTab("log"); window.scrollTo({ top: 0, behavior: "smooth" }); }} onEditItems={() => { if (!isToday) changeDate(today); selectTab("log"); setEditMode(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
      </div>}
      </div>

      {notice && <div className="v2-30d-snackbar" role="status"><span>{notice.text}</span>{notice.undo && <button type="button" className="v2-link-btn" onClick={notice.undo}><RotateCcw size={14} aria-hidden="true" /> 실행 취소</button>}</div>}
      {pageError && <p className="v2-meta" role="alert">{pageError}</p>}
    </div>
  </AppShell>;
}
