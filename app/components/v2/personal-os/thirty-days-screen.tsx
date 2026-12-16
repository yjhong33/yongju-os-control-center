"use client";
import Link from "next/link";
import { THIRTY_DAYS_NAME, IS_FRIENDS } from "@/lib/app-edition.mjs";
import { ItemIcon } from "./item-icon";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, CalendarRange, Check, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { CalendarDots, CalendarDot, CaretLeft, CaretRight, ChartBar, ListChecks, NotePencil, Rows } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import AppShell from "../app-shell";
import ProjectCover from "../project/project-cover";
import MentorNote from "../mentor/mentor-note";
import { lineForDay } from "../mentor/mentor";
import { COLOR_PRESETS, visibleColor, ICONS, ICON_PRESETS, appearanceFor, readDisplaySettings, refreshDisplaySettings, saveDisplaySettings, useDisplaySettings, type ColorPreset, type IconPreset } from "../home/display-settings";
const ICON_KO: Record<string, string> = { folder: "폴더", briefcase: "업무", book: "책", flask: "실험", target: "목표", sprout: "새싹", heart: "건강", dumbbell: "운동", lightbulb: "아이디어", plane: "여행" };
// Korean colour names, as in Edit project (project-form.tsx).
const COLOR_KO: Record<ColorPreset, string> = { blue: "Glacier", green: "Lagoon", amber: "Dune", violet: "Iris", rose: "Aurora" };

/** Durations offered when setting up the challenge (2026-11-25, user: 30 days, 90 days, 6 months, 1 year). 60 days replaces
 *  66 (2026-11-26, user: "기간이 66일이 아니라 60일"). Months count calendar months from the start. */
const DURATIONS: Array<{ label: string; days?: number; months?: number }> = [
  { label: "30일", days: 30 }, { label: "60일", days: 60 }, { label: "90일", days: 90 }, { label: "6개월", months: 6 }, { label: "1년", months: 12 },
];
const endFor = (start: string, d: { days?: number; months?: number }) => {
  if (d.days) return addDays(start, d.days - 1);
  const [y, m, day] = start.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + (d.months ?? 0), day));
  return addDays(end.toISOString().slice(0, 10), -1);
};
import { addDays, diffDays, isIsoDate } from "@/lib/personal-os/model.mjs";
import { challengesApi, clampToPeriod, EVERY_DAY, isLegacyExperiment, mutationId, thirtyDaysApi, type ThirtyDayItem, type ThirtyDayListItem, type ThirtyDayView } from "./thirty-days-data";
import { useRouter, useSearchParams } from "next/navigation";
import ThirtyDaysManage, {AddSheet} from "./thirty-days-manage";
import HabitQuickStart from "./habit-quick-start";
import ItemInsightsScreen from "./thirty-days-item-insights";
import ItemMenu, { itemInsightsHref } from "./item-actions";
import { takeReturnScroll, warmChallenge } from "./item-insights-data";
import MarqueeText from "../marquee-text";
import ThirtyDaysInsights from "./thirty-days-insights";
import { HardDayPass, HardDaySheet, hardDaySeen, markHardDaySeen, type HardPass, type HardRisk } from "./hard-day-moments";
import type { StreakPoint } from "./streak-continuation-chart";
import PopoverMenu from "../popover-menu";
import { useT } from "../settings/preferences";
import { useProjectDelete } from "../project/project-trash";
import ThirtyDaysReport from "./thirty-days-report";
import NextRoundTile from "./next-round-tile";
import { useTabSwipe } from "../tab-swipe";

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
// 항목별 기록 column heads: a small weekday over each date (user request 2026-11-22), indexed by getUTCDay().
const WEEKDAYS_SUN_FIRST = ["일", "월", "화", "수", "목", "금", "토"]; // Korean like the rest of this screen (2026-11-26)
const listOf = (view: ThirtyDayView): ThirtyDayListItem[] => view.listItems ?? view.items.map(item => ({ id: item.id, label: item.label, sortOrder: item.sortOrder, weekdays: item.weekdays ?? EVERY_DAY, scheduled: true }));
const TABS = [{ id: "insights", label: "인사이트", icon: ChartBar }, { id: "log", label: "기록", icon: ListChecks }] as const;
const HISTORY_DAYS = 7;

// Session memory (user decision 2026-11-17, option A): today's record from this tab's last visit, kept in memory only for
// 5 minutes, is shown at once when the screen opens again; the fresh read replaces it. Dropped on 401.
let lastToday: { at: number; id: string; data: ThirtyDayView; today: string; dayNumber: number } | null = null;
const rememberedToday = () => {
  if (!lastToday || Date.now() - lastToday.at > 5 * 60_000) return null;
  try {
    const params = new URL(window.location.href).searchParams;
    if (params.get("date")) return null;
    // The memory belongs to one challenge: /projects/30days is the original one, ?id= another (Projects v2).
    const wanted = params.get("id");
    if (wanted ? lastToday.id !== wanted : !isLegacyExperiment(lastToday.id)) return null;
  } catch { return null; }
  return lastToday;
};
const kstToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
/** The day endpoint's title for the original experiment is fixed ("30 Days Project"); the project's own name is shown. */
const SERVER_DEFAULT_TITLE = "30 Days Project";
const titles = new Map<string, string>(); // project names read this visit, so a return shows the name at once

/**
 * Read a challenge ahead (2026-11-29, user: "load ahead so screens don't fill in late"). Touching a link to it (Home's
 * card and Day link, the Projects card) starts the same chain the screen runs on opening — the challenge, today's day
 * with its history, the project's name — and leaves the result in this tab's 5-minute memory the screen opens with.
 */
const warming = new Map<string, Promise<void>>();
export function warmThirtyDays(wanted: string | null) {
  const key = wanted ?? "";
  if (warming.has(key) || (lastToday && Date.now() - lastToday.at < 60_000 && (wanted ? lastToday.id === wanted : isLegacyExperiment(lastToday.id)))) return;
  const task = (async () => {
    const other = wanted && !isLegacyExperiment(wanted) ? await challengesApi.get(wanted) : null;
    const active = other ? { date: kstToday(), experiment: { id: other.id, startDate: other.start, endDate: other.end, dayNumber: other.dayNumber } } : await thirtyDaysApi.active();
    if (other) titles.set(other.id, other.title);
    else void fetch(`/api/projects/${encodeURIComponent(active.experiment.id)}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() as Promise<{ item?: { title?: string } }> : null)
      .then(r => { if (r?.item?.title) titles.set(active.experiment.id, r.item.title); }, () => undefined);
    const date = clampToPeriod(active.date, active.experiment.startDate, active.experiment.endDate, addDays);
    const data = await thirtyDaysApi.day(active.experiment.id, date, HISTORY_DAYS);
    if (data.date === active.date) lastToday = { at: Date.now(), id: active.experiment.id, data, today: active.date, dayNumber: active.experiment.dayNumber };
  })().catch(() => undefined).finally(() => warming.delete(key));
  warming.set(key, task);
}

/** One screen per challenge: moving between ?id= values starts a fresh screen (2026-11-25, several challenges). */
export default function ThirtyDaysRoute() {
  const params = useSearchParams();
  // On a full page load the static shell's first render has no search params; this screen only runs in the browser, so the
  // address itself is read too (otherwise the challenge screen mounted first and rewrote the URL without ?item=).
  const address = typeof window === "undefined" ? null : new URL(window.location.href).searchParams;
  const id = params.get("id") ?? address?.get("id") ?? "", item = params.get("item") ?? address?.get("item");
  // 현황 보기 (2026-11-29): ?item= opens one habit's insights on the challenge's own address.
  if (item) return <ItemInsightsScreen key={`${id}:${item}`} projectId={id} itemId={item} />;
  return <ThirtyDaysScreen key={id} />;
}

function ThirtyDaysScreen() {
  const router = useRouter();
  // 챌린지 삭제 (2026-11-26, user: "삭제 기능 꼭 추가"): in 챌린지 설정; trash for 30 days, records kept, undo in the toast.
  const t = useT();
  const remover = useProjectDelete(() => router.push("/projects"));
  const [memo] = useState(() => (typeof window === "undefined" ? null : rememberedToday()));
  const [pageState, setPageState] = useState<PageState>(memo ? "ready" : "loading");
  const [view, setView] = useState<ThirtyDayView | null>(memo?.data ?? null);
  const [projectId, setProjectId] = useState(memo?.id ?? "");
  const [projectTitle, setTitleState] = useState<string | null>(() => memo ? titles.get(memo.id) ?? null : null);
  const setProjectTitle = (id: string, title: string) => { titles.set(id, title); setTitleState(title); };
  const [date, setDate] = useState(memo?.data.date ?? "");
  const selectedDate = useRef(memo?.data.date ?? "");
  const dayRequest = useRef(0);
  // The tab in the address from the first frame (it used to open on 기록 and switch after loading — a visible detour
  // when coming back from 현황, 2026-11-29).
  const [tab, setTab] = useState<Tab>(() => (typeof window !== "undefined" && (new URL(window.location.href).searchParams.get("tab") === "log" || (new URL(window.location.href).searchParams.has("date") && new URL(window.location.href).searchParams.get("tab") !== "insights")) ? "log" : "insights"));
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingChecks, setPendingChecks] = useState<Set<string>>(() => new Set());
  const [editMode, setEditMode] = useState(false);
  const [todoPage, setTodoPage] = useState(0);
  const todoPager = useRef<HTMLDivElement | null>(null);
  // Opened from the list's 추가하기 cell: the manage view starts with the add sheet.
  const [startAdding, setStartAdding] = useState(false);
  const [quickAdd,setQuickAdd]=useState<string|null>(null);
  const [notice, setNotice] = useState<{ text: string; undo?: () => void } | null>(null);
  const [reflectionValue, setReflectionValue] = useState(memo?.data.reflection.body ?? "");
  const [reflectionSave, setReflectionSave] = useState<SaveState>("idle");
  const [reflectionError, setReflectionError] = useState("");
  const reflectionRetry = useRef<{ value: string; id: string } | null>(null);
  const reflectionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reflectionProject=useRef(projectId);reflectionProject.current=projectId;
  // 고비 예측: habits whose try today is the hard day, reported by the insights tab for this challenge.
  const [hardToday, setHardToday] = useState<{ projectId: string; ids: string[]; risk: HardRisk | null; points: StreakPoint[] }>({ projectId: "", ids: [], risk: null, points: [] });
  const markHardToday = useCallback((ids: string[], risk: HardRisk | null, points: StreakPoint[]) => {
    const id = reflectionProject.current;
    setHardToday(current => current.projectId === id && current.ids.join() === ids.join() && JSON.stringify([current.risk, current.points]) === JSON.stringify([risk, points]) ? current : { projectId: id, ids, risk, points });
  }, []);
  // 고비 moments (2026-12-08): the once-a-day sheet, and the capsule after checking a habit on its hard day.
  const [hardSheet, setHardSheet] = useState(false);
  const [hardPass, setHardPass] = useState<HardPass | null>(null);
  const liveReflectionDraft=useRef(reflectionValue);liveReflectionDraft.current=reflectionValue;
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checksInFlight = useRef(0);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ log: null, insights: null });
  const panes = useRef<HTMLDivElement | null>(null);
  // Insights is mounted (hidden) shortly after the log loads, so switching tabs shows ready data instead of a spinner.
  // refreshKey re-reads it quietly after anything that changes the record.
  const [insightsMounted, setInsightsMounted] = useState(() => tab === "insights");
  // Back from 현황: the same scroll position (once the content is there).
  useEffect(() => {
    if (pageState !== "ready") return;
    const y = takeReturnScroll();
    if (y === null) return;
    const go = () => window.scrollTo({ top: y, behavior: "auto" });
    go(); const a = window.setTimeout(go, 120), b = window.setTimeout(go, 450);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [pageState]);
  // 현황 보기 is the next likely step from here: once the screen is idle, read it ahead (2026-11-29).
  useEffect(() => {
    if (pageState !== "ready" || !projectId) return;
    const idle = (fn: () => void) => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 5000 }) : window.setTimeout(fn, 1500));
    const timer = window.setTimeout(() => idle(() => warmChallenge(projectId)), 2000);
    return () => window.clearTimeout(timer);
  }, [pageState, projectId]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  // Real KST today and its Day number from /active; the day view's own numbers follow the requested date, which is
  // clamped into the period when the experiment has ended or not started yet.
  const [realToday, setRealToday] = useState(memo?.today ?? "");
  const [todayDay, setTodayDay] = useState(memo?.dayNumber ?? 0);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [periodDraft, setPeriodDraft] = useState({ start: "", end: "" });
  const [titleDraft, setTitleDraft] = useState("");
  // Colour (2026-11-26, user: "챌린지 편집에서 색상 변경, 바깥 카드 색도 동기화"): the same per-project appearance as Edit
  // project, so the Home/Projects cards and this cover follow it.
  const [colorDraft, setColorDraft] = useState<ColorPreset | null>(null);
  // Icon (2026-11-26, user: "아이콘 변경 가능"): saved in the same appearance as the colour.
  const [iconDraft, setIconDraft] = useState<IconPreset | null>(null);
  const { item: display } = useDisplaySettings();
  const [periodSaving, setPeriodSaving] = useState(false);
  const [periodError, setPeriodError] = useState("");
  const todayOf = (data: ThirtyDayView | null) => realToday || (data?.calendar.find(day => day.isToday)?.date ?? data?.date ?? "");
  // One name everywhere (2026-11-25, user: "the banner says 30 Days while the challenge is 건강한 몸"): the project's name.
  const name = projectTitle ?? (view?.experiment.title && view.experiment.title !== SERVER_DEFAULT_TITLE ? view.experiment.title : THIRTY_DAYS_NAME);
  const canEditDate = Boolean(view && (view.date === todayOf(view) || view.date === addDays(todayOf(view), -1)));

  const applyView = (id: string, data: ThirtyDayView) => {
    selectedDate.current = data.date;
    setProjectId(id); setDate(data.date); setView(data);
    let draft = data.reflection.body;
    try { const cached = localStorage.getItem(draftKey(id, data.date)); if (cached !== null) draft = cached; } catch { /* local draft storage is optional */ }
    setReflectionValue(draft); setReflectionSave(draft === data.reflection.body ? "idle" : "pending"); setPageState("ready");
  };

  const loadDay = useCallback(async (selected?: string) => {
    const request = ++dayRequest.current;
    try {
      const params = new URL(window.location.href).searchParams;
      const wanted = params.get("id");
      // A challenge other than the original (?id=, Projects v2); the original and the fallback use /active.
      const other = wanted && !isLegacyExperiment(wanted) ? await challengesApi.get(wanted) : null;
      const active = other ? { date: kstToday(), experiment: { id: other.id, title: other.title, startDate: other.start, endDate: other.end, dayNumber: other.dayNumber, totalDays: other.totalDays } } : await thirtyDaysApi.active();
      // The project's own name for the banner (the original experiment's day read always says "30 Days Project").
      if (!other) void fetch(`/api/projects/${encodeURIComponent(active.experiment.id)}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() as Promise<{ item?: { title?: string } }> : null)
        .then(r => { if (r?.item?.title) setProjectTitle(active.experiment.id, r.item.title); }, () => undefined);
      else setProjectTitle(other.id, other.title);
      const requested = selected ?? params.get("date") ?? undefined;
      const { startDate, endDate } = active.experiment;
      const nextDate = clampToPeriod(requested && isIsoDate(requested) && requested <= active.date ? requested : active.date, startDate, endDate, addDays);
      setRealToday(active.date); setTodayDay(active.experiment.dayNumber);
      const data = await thirtyDaysApi.day(active.experiment.id, nextDate, HISTORY_DAYS);
      if (request === dayRequest.current) applyView(active.experiment.id, data);
    } catch (error) {
      if (request !== dayRequest.current) return;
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
      dayCache.current.set(data.date, data);
      if (selectedDate.current === selected) { setDate(data.date); setView(data); }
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
    if (next.tab) url.searchParams.set("tab", next.tab);
    else if (next.date !== undefined) url.searchParams.set("tab", "log");
    window.history.replaceState(null, "", url);
  };
  const selectTab = (next: Tab, focus = false) => {
    if (next === tab) return;
    setTabDir(next === "log" ? 1 : -1); setInsightsMounted(true);
    setTab(next); setUrl({ tab: next });
    if (focus) tabRefs.current[next]?.focus();
  };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    selectTab(event.key === "Home" ? "insights" : event.key === "End" ? "log" : tab === "log" ? "insights" : "log", true);
  };
  // Picking a date updates the screen in place (user report 2026-11-15: the whole screen blinked to a skeleton). A day
  // seen before shows at once from memory and is then refreshed; a new one dims the content until it arrives.
  const dayCache = useRef(new Map<string, ThirtyDayView>());
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (!view) return;
    dayCache.current.set(view.date, view);
    if (realToday && view.date === realToday && projectId) lastToday = { at: Date.now(), id: projectId, data: view, today: realToday, dayNumber: todayDay };
  }, [view, realToday, todayDay, projectId]);
  const changeDate = (next: string) => {
    if (!view || !isIsoDate(next) || next === selectedDate.current) return;
    const today = todayOf(view);
    if (next < addDays(view.experiment.startDate, -3) || next > today || next > view.experiment.endDate) return;
    selectedDate.current = next;
    setDate(next); setUrl({ date: next === today ? null : next });
    const cached = dayCache.current.get(next);
    if (cached) applyView(projectId, cached);
    const request = ++dayRequest.current;
    setSwitching(!cached);
    thirtyDaysApi.day(projectId, next, HISTORY_DAYS).then(data => { if (request === dayRequest.current) applyView(projectId, data); })
      .catch(error => { if (request === dayRequest.current) { if (!cached) { selectedDate.current = view.date; setDate(view.date); setUrl({date:view.date===today?null:view.date}); } showNotice(error instanceof Error ? error.message : "그날 기록을 불러오지 못했어요."); } })
      .finally(() => { if (request === dayRequest.current) setSwitching(false); });
  };

  const openPeriod = () => {
    if (!view) return;
    setPeriodDraft({ start: view.experiment.startDate, end: view.experiment.endDate }); setTitleDraft(name); setColorDraft(appearanceFor(display, projectId).color); setIconDraft(appearanceFor(display, projectId).icon); setPeriodError(""); setPeriodOpen(open => !open);
  };
  const periodProblem = !isIsoDate(periodDraft.start) || !isIsoDate(periodDraft.end) ? "시작일과 종료일을 선택해 주세요."
    : periodDraft.end < periodDraft.start ? "종료일은 시작일과 같거나 그 이후여야 해요."
    : diffDays(periodDraft.end, periodDraft.start) > 3650 ? "기간은 최대 10년까지 설정할 수 있어요." : "";
  const savePeriod = async (event: FormEvent) => {
    event.preventDefault();
    if (!view || periodSaving || periodProblem) return;
    setPeriodSaving(true); setPeriodError("");
    try {
      // The name (2026-11-25): saved through the project API when it changed.
      const title = titleDraft.replace(/\s+/g, " ").trim().slice(0, 60);
      if (title && title !== name) {
        const read = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.json()).catch(() => null) as { item?: { version?: string } } | null;
        const saved = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: read?.item?.version, title }) });
        if (!saved.ok) throw new Error("이름을 저장하지 못했어요. 다시 시도해 주세요.");
        setProjectTitle(projectId, title);
      }
      if (periodDraft.start !== view.experiment.startDate || periodDraft.end !== view.experiment.endDate) await thirtyDaysApi.updatePeriod(projectId, periodDraft.start, periodDraft.end);
      const look = appearanceFor(display, projectId);
      if ((colorDraft && colorDraft !== look.color) || (iconDraft && iconDraft !== look.icon)) {
        await refreshDisplaySettings();
        const { item } = readDisplaySettings();
        if (!item) throw new Error("색을 저장하지 못했어요. 다시 시도해 주세요.");
        const base = item.projectAppearance[projectId] ?? { iconPreset: null, colorPreset: null };
        try { await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: item.sectionOrder, projectOrder: item.projectOrder, projectAppearance: { ...item.projectAppearance, [projectId]: { ...base, colorPreset: colorDraft ?? base.colorPreset, iconPreset: iconDraft ?? base.iconPreset } } }); }
        catch { throw new Error("색·아이콘을 저장하지 못했어요. 다시 시도해 주세요."); }
      }
      setPeriodOpen(false); setUrl({ date: null });
      await loadDay(realToday || undefined);
      setRefreshKey(key => key + 1); showNotice(`저장했어요 · ${short(periodDraft.start)} – ${short(periodDraft.end)}`);
    } catch (error) { setPeriodError(error instanceof Error ? error.message : "기간을 저장하지 못했어요."); }
    finally { setPeriodSaving(false); }
  };

  // Checks are optimistic and independent per item, so several items can be ticked in a row. The summary, calendar and
  // history reload once after the last check settles.
  // Quick taps (2026-11-29): every tap flips at once; one save loop per item sends the latest wanted state in order.
  const wantedChecks = useRef(new Map<string, { done: boolean; saved: boolean }>());
  const saveCheck = async (item: ThirtyDayItem) => {
    if (!view || !canEditDate) return;
    const next = !item.done; const selected = view.date, key = `${selected}:${item.id}`;
    // The tile and its column in 항목별 기록 change together, at once; the re-read after the last check confirms both.
    const flip = (done: boolean) => setView(current => current ? {
      ...current,
      items: current.items.map(row => row.id === item.id ? { ...row, done } : row),
      history: current.history.map(row => row.itemId !== item.id ? row : { ...row, days: row.days.map((status, index) => index !== row.days.length - 1 || status === "na" ? status : done ? "done" : selected >= todayOf(current) ? "pending" : "missed") }),
    } : current);
    flip(next);
    if (selected === todayOf(view) && hardToday.projectId === projectId && hardToday.risk && hardToday.ids.includes(item.id)) {
      const day = hardToday.risk.day;
      setHardPass(current => next ? { key: Date.now(), label: item.label, day } : current?.label === item.label ? null : current);
    }
    const entry = wantedChecks.current.get(key);
    if (entry) { entry.done = next; return; }
    const state = { done: next, saved: item.done };
    wantedChecks.current.set(key, state);
    checksInFlight.current += 1;
    setPendingChecks(current => new Set(current).add(item.id));
    try {
      while (state.done !== state.saved) { const target = state.done; await thirtyDaysApi.check(item.id, selected, target); state.saved = target; }
    } catch (error) {
      flip(state.saved); showNotice(`‘${item.label}’을 저장하지 못했어요. ${error instanceof Error ? error.message : "다시 시도해 주세요."}`);
    } finally {
      wantedChecks.current.delete(key);
      checksInFlight.current -= 1;
      setPendingChecks(current => { const copy = new Set(current); copy.delete(item.id); return copy; });
      if (checkRefreshTimer.current) clearTimeout(checkRefreshTimer.current);
      checkRefreshTimer.current = setTimeout(() => { if (checksInFlight.current === 0) void refreshDay(projectId, selected); }, 500);
    }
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

  const swipe = useTabSwipe(panes, pageState === "ready", dir => selectTab(dir === 1 ? "log" : "insights"), dir => (dir === 1 ? tab === "insights" : tab === "log"));
  useEffect(() => {
    if (pageState !== "ready" || insightsMounted) return;
    const timer = window.setTimeout(() => setInsightsMounted(true), 600);
    return () => window.clearTimeout(timer);
  }, [pageState, insightsMounted]);
  // 항목별 기록 is the Mon–Sun week of the selected day (user request 2026-11-23). Days up to the selected day come from
  // the day read (7 days back); later days of that week that have already happened are read once more, ending at
  // Sunday (or the experiment's last day). Days after today are shown as empty, faint boxes.
  type DayState = keyof typeof STATUS_LABEL;
  const [weekAfter, setWeekAfter] = useState<{ key: string; byItem: Record<string, Record<string, DayState>> } | null>(null);
  const weekKey = view && projectId ? `${projectId}:${view.date}:${refreshKey}` : "";
  useEffect(() => {
    if (!view || !projectId) return;
    const monday = addDays(view.date, -((new Date(`${view.date}T00:00:00Z`).getUTCDay() + 6) % 7));
    const until = [addDays(monday, 6), view.experiment.endDate, todayOf(view)].sort()[0];
    if (until <= view.date) return;
    const count = Math.min(14, Math.max(4, diffDays(until, monday) + 1));
    let alive = true;
    thirtyDaysApi.day(projectId, until, count).then(data => {
      if (!alive) return;
      const dates = Array.from({ length: count }, (_, i) => addDays(until, i - (count - 1)));
      const byItem: Record<string, Record<string, DayState>> = {};
      for (const row of data.history) byItem[row.itemId] = Object.fromEntries(dates.map((d, i) => [d, (row.days[row.days.length - count + i] ?? "na") as DayState]));
      setWeekAfter({ key: `${projectId}:${view.date}:${refreshKey}`, byItem });
    }, () => { /* those days stay blank */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one read per selected day / quiet refresh, not per check
  }, [weekKey]);

  // The top bar "+" › Daily reflection opens /projects/30days#reflection: once the day is on screen, go to the comment box.
  const wantsReflection = useRef(typeof window !== "undefined" && window.location.hash === "#reflection");
  useEffect(() => {
    if (!wantsReflection.current || pageState !== "ready") return;
    wantsReflection.current = false;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    requestAnimationFrame(() => { const box = document.getElementById("thirty-day-reflection") as HTMLTextAreaElement | null; box?.scrollIntoView({ block: "center" }); box?.focus({ preventScroll: true }); });
  }, [pageState]);

  // 고비 sheet (design A1): today's view, a hard-day habit still unchecked, nothing else open, not yet seen today.
  const hardOpenIds = view && view.date === todayOf(view) && hardToday.projectId === projectId && hardToday.risk
    ? view.items.filter(item => !item.done && hardToday.ids.includes(item.id)).map(item => item.id) : [];
  // Decided once per visit, on the first report for this challenge: unchecking a habit later does not bring it up.
  const hardDecided = useRef(false);
  const hardReported = pageState === "ready" && hardToday.projectId === projectId && projectId !== "";
  useEffect(() => {
    if (!hardReported || hardDecided.current || !view) return;
    hardDecided.current = true;
    if (hardOpenIds.length === 0 || editMode || periodOpen || hardDaySeen(projectId, todayOf(view))) return;
    markHardDaySeen(projectId, todayOf(view));
    setHardSheet(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one decision per visit
  }, [hardReported]);
  // Checked elsewhere (or every listed habit done): the sheet has nothing left to say.
  useEffect(() => { if (hardSheet && hardOpenIds.length === 0) setHardSheet(false); }, [hardSheet, hardOpenIds.length]);

  // Top-left back (2026-11-23): returns to where this screen was opened from (Home or Projects), named after it.
  const back = { href: "/projects" };
  if (pageState === "loading") return <AppShell active="projects" maxWidth={720} newTask={false} back={back}><div className="v2-30d-stack" aria-busy="true"><p className="v2-sr-only" role="status">30 Days Project 불러오는 중…</p><span className="v2-skel v2-30d-skel-line" /><span className="v2-skel v2-30d-skel-tabs" /><span className="v2-skel v2-30d-skel-block" /><span className="v2-skel v2-30d-skel-block" /></div></AppShell>;
  if (pageState === "missing") return <AppShell active="projects" maxWidth={720} newTask={false} back={back}><section className="v2-panel v2-30d-panel"><h1 className="v2-h1">{THIRTY_DAYS_NAME}</h1><p className="v2-body">{IS_FRIENDS ? "시작하는 오늘이 Day 1이에요. 30일 동안 지킬 습관을 정해 보세요." : "첫 30일 실험 기록을 시작해 보세요."}</p><button type="button" className="v2-btn v2-btn-primary" disabled={busy} onClick={() => void start()}>{busy ? "준비 중…" : (IS_FRIENDS ? "시작하기" : "30 Days Project 시작")}</button>{pageError && <p className="v2-meta" role="alert">{pageError}</p>}</section></AppShell>;
  if (pageState === "error" || !view) return <AppShell active="projects" maxWidth={720} newTask={false} back={back}><section className="v2-panel v2-30d-panel"><h1 className="v2-h1">{THIRTY_DAYS_NAME}</h1><p className="v2-meta" role="alert">프로젝트를 불러오지 못했어요 · {pageError}</p><button type="button" className="v2-btn" onClick={() => { setPageState("loading"); setPageError(""); void loadDay(date || undefined); }}>다시 시도</button></section></AppShell>;

  const today = todayOf(view);
  const totalDays = view.experiment.totalDays;
  const dayText = todayDay > totalDays ? "종료" : todayDay < 1 ? `${1 - todayDay}일 후 시작` : `Day ${todayDay}`;
  const todayInWindow = today >= addDays(view.experiment.startDate, -3) && today <= view.experiment.endDate;
  const draftDays = periodProblem ? null : diffDays(periodDraft.end, periodDraft.start) + 1;
  const done = view.items.filter(item => item.done).length;
  const listed = listOf(view);
  const resting = listed.filter(item => !item.scheduled);
  const readOnly = !canEditDate || switching;
  const isToday = view.date === today;
  const hardIds = hardToday.projectId === projectId ? hardToday.ids : [];
  const dayName = isToday ? "오늘" : view.date === addDays(today, -1) ? "어제" : short(view.date);
  // 항목별 기록: Mon–Sun of the selected day (2026-11-23). Days before the experiment's start, or before an item existed,
  // are blank boxes, so the 7 columns always line up.
  const weekMonday = addDays(view.date, -((new Date(`${view.date}T00:00:00Z`).getUTCDay() + 6) % 7));
  const historyDates = [0, 1, 2, 3, 4, 5, 6].map(offset => addDays(weekMonday, offset));
  const historyCols = historyDates.map((date, index) => ({ date, index, before: date < view.experiment.startDate, future: date > today || date > view.experiment.endDate }));
  const later = weekAfter?.key === `${projectId}:${view.date}:${refreshKey}` ? weekAfter.byItem : null;
  // 항목별 기록 follows the current 할 일 list (same items, same order, current names). The day endpoint also returns
  // renamed-away and deleted items; those stay in the data but are not rows here. An older 4-day answer (cached) lines
  // up at the right end.
  // Every item on the list, including one resting today (its off days show as 대상 아님).
  const historyRows = listed.map(item => {
    const got = view.history.find(entry => entry.itemId === item.id)?.days ?? [];
    // got[] ends at the selected day; an older 4-day answer (cached) lines up at the right end.
    const days = historyCols.map(({ date, before, future }) => {
      if (before || future) return "na" as const;
      if (date <= view.date) return got[got.length - 1 - diffDays(view.date, date)] ?? "na";
      return later?.[item.id]?.[date] ?? "na";
    });
    return { itemId: item.id, label: item.label, days };
  });
  const TODO_PAGE = 6;
  // The list ends with a dashed 추가하기 cell (same as Home) that opens the edit form with its field focused.
  const canAddCell = !readOnly && view.items.length > 0 && listed.length < 12;
  const todoCells: Array<ThirtyDayItem | "add"> = [...view.items, ...(canAddCell ? ["add" as const] : [])];
  const todoPages = Array.from({ length: Math.ceil(todoCells.length / TODO_PAGE) }, (_, i) => todoCells.slice(i * TODO_PAGE, (i + 1) * TODO_PAGE));
  const openAdd = () => { setStartAdding(true); setEditMode(true); };
  const checkItem = (item: ThirtyDayItem | "add") => item === "add" ? <li key="add" className="v2-30d-item">
    <button type="button" className="v2-30d-check v2-30d-add-cell" onClick={openAdd}><span className="v2-30d-box" aria-hidden="true"><Plus size={12} strokeWidth={2.6} /></span><span className="v2-30d-item-label">추가하기</span></button>
  </li> : <li key={item.id} className="v2-30d-item" data-hard={isToday && !item.done && hardIds.includes(item.id) || undefined}>
    <button type="button" className="v2-30d-check" aria-pressed={item.done} aria-busy={pendingChecks.has(item.id) || undefined} disabled={readOnly} onClick={() => void saveCheck(item)}>
      <span className="v2-30d-box" aria-hidden="true">{item.done && <Check size={13} strokeWidth={3.2} />}</span>
      <ItemIcon label={item.label} id={item.id} size={15} />
      <MarqueeText className="v2-30d-item-label" lang="ko" text={item.label} />
      {isToday && !item.done && hardIds.includes(item.id) && <span className="v2-sr-only">고비</span>}
    </button>
    {/* 고비 예측 (2026-12-07): today is the streak day this challenge's runs break on most; a tag on the cell's edge. */}
    {isToday && !item.done && hardIds.includes(item.id) && <span className="v2-30d-hard" aria-hidden="true">고비</span>}
    {/* ⋮ 현황 보기 / 수정 / 삭제, as on Home (2026-11-29). */}
    <span className="v2-30d-more" onPointerDown={event => event.stopPropagation()}>
      <ItemMenu projectId={projectId} item={{ id: item.id, label: item.label, weekdays: item.weekdays }} canDelete={listed.length > 1} onChanged={async () => { await refreshDay(projectId, view.date); }} />
    </span>
  </li>;
  const head = (id: string, title: string, Icon: PhosphorIcon, tone: string, extra?: React.ReactNode, aside?: React.ReactNode) =>
    <div className="v2-30d-section-head"><h2 id={id} className="v2-30d-h2"><span className="v2-30d-ico" data-tone={tone} aria-hidden="true"><Icon size={15} weight="duotone" /></span>{title}{extra}</h2>{aside}</div>;

  return <AppShell active="projects" maxWidth={720} newTask={false} back={back}>
    <div className="v2-30d-stack v2-30d-project-stack">
      {/* 2026-11-24 (user reference): the title sits on a still landscape cover, like Home's sky for the hour. */}
      <ProjectCover seed="thirty-days" tone={appearanceFor(display, projectId).color} className="v2-30d-cover">
        <header className="v2-30d-header">
          <div className="v2-30d-title"><h1>{name}</h1><p className="v2-num"><b>{dayText}</b> · {short(view.experiment.startDate)} – {short(view.experiment.endDate)}</p></div>
          <PopoverMenu label={t("Project options", "프로젝트 메뉴")} triggerClassName="v2-icon-btn v2-30d-back v2-30d-project-menu" items={[
            { key: "delete", label: t("Delete project", "프로젝트 삭제"), icon: Trash2, danger: true, disabled: !projectId || periodSaving || switching, onSelect: () => remover.ask({ id: projectId, title: name }) },
          ]}><MoreHorizontal size={19} aria-hidden="true" /></PopoverMenu>
          <button type="button" className="v2-icon-btn v2-30d-back" aria-label="챌린지 설정 (이름·기간)" aria-expanded={periodOpen} aria-controls="thirty-period" onClick={openPeriod}><CalendarRange size={19} aria-hidden="true" /></button>
        </header>
      </ProjectCover>
      <div className="v2-30d-tabs" role="tablist" aria-label="30 Days Project 보기" data-active={tab}>
        {TABS.map(({ id, label, icon: Icon }) => <button key={id} ref={node => { tabRefs.current[id] = node; }} type="button" role="tab" id={`thirty-tab-${id}`} aria-controls={`thirty-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onKeyDown={onTabKey} onClick={() => selectTab(id)}><Icon size={16} weight={tab === id ? "duotone" : "regular"} aria-hidden="true" />{label}</button>)}
        <span className="v2-30d-tab-ink" aria-hidden="true" />
      </div>


      {periodOpen && <form id="thirty-period" className="v2-panel v2-30d-panel v2-30d-period v2-30d-fade" onSubmit={savePeriod} aria-labelledby="period-title">
        {head("period-title", "챌린지 설정", CalendarDot, "blue", undefined, draftDays !== null ? <span className="v2-30d-pill v2-num">{draftDays}일</span> : undefined)}
        <label className="v2-label">이름<input className="v2-control" value={titleDraft} maxLength={60} placeholder={THIRTY_DAYS_NAME} onChange={event => setTitleDraft(event.target.value)} /></label>
        <div className="v2-30d-period-fields">
          <label className="v2-label">시작일<input className="v2-control" type="date" required value={periodDraft.start} max={periodDraft.end || undefined} onChange={event => setPeriodDraft(d => ({ ...d, start: event.target.value }))} /></label>
          <label className="v2-label">종료일<input className="v2-control" type="date" required value={periodDraft.end} min={periodDraft.start || undefined} onChange={event => setPeriodDraft(d => ({ ...d, end: event.target.value }))} /></label>
        </div>
        <div className="v2-30d-quick" role="group" aria-label="기간 빠르게 설정">{DURATIONS.map(d => { const end = isIsoDate(periodDraft.start) ? endFor(periodDraft.start, d) : ""; return <button key={d.label} type="button" className="v2-30d-chip" aria-pressed={Boolean(end) && periodDraft.end === end} disabled={!end} onClick={() => setPeriodDraft(p => ({ ...p, end }))}>{d.label}</button>; })}</div>
        <div className="v2-preset-row v2-preset-scroll v2-30d-icons" role="radiogroup" aria-label="아이콘">{ICON_PRESETS.map(key => { const I = ICONS[key].icon; return <label key={key} className="v2-preset" data-pc={colorDraft ?? undefined}>
          <input type="radio" name="challenge-icon" value={key} checked={iconDraft === key} onChange={() => setIconDraft(key)} /><span className="v2-preset-face"><I size={18} aria-hidden="true" /></span><span className="v2-preset-name">{ICON_KO[key] ?? ICONS[key].label}</span></label>; })}</div>
        <div className="v2-preset-row v2-30d-colors" role="radiogroup" aria-label="색">{COLOR_PRESETS.map(key => <label key={key} className="v2-preset" data-pc={key}>
          <input type="radio" name="challenge-color" value={key} checked={colorDraft !== null && visibleColor(colorDraft) === key} onChange={() => setColorDraft(key)} /><span className="v2-preset-face v2-preset-color" /><span className="v2-preset-name">{COLOR_KO[key]}</span></label>)}</div>
        {(periodProblem || periodError) && <p className="v2-30d-hint v2-danger-text" role="alert">{periodError || periodProblem}</p>}
        <div className="v2-30d-actions"><button type="button" className="v2-link-btn v2-30d-delete" disabled={!projectId} onClick={() => remover.ask({ id: projectId, title: name })}>챌린지 삭제</button><button type="button" className="v2-btn v2-btn-ghost v2-30d-btn" onClick={() => setPeriodOpen(false)}>취소</button><button type="submit" className="v2-btn v2-btn-primary v2-30d-btn" disabled={periodSaving || Boolean(periodProblem) || (periodDraft.start === view.experiment.startDate && periodDraft.end === view.experiment.endDate && (titleDraft.trim() || THIRTY_DAYS_NAME) === name && colorDraft === appearanceFor(display, projectId).color && iconDraft === appearanceFor(display, projectId).icon)}>{periodSaving ? "저장 중…" : "저장"}</button></div>
      </form>}
      {remover.dialog}

      <div ref={panes} className="v2-30d-panes" {...swipe}>
      <div role="tabpanel" id="thirty-panel-log" aria-labelledby="thirty-tab-log" className="v2-30d-stack v2-30d-pane" data-dir={tabDir} data-switching={switching || undefined} aria-busy={switching || undefined} hidden={tab !== "log"}>
      {/* The mentor (2026-11-25): a line for where you are in the 30 days; at the end, an invitation to keep going. */}
      <div className="v2-30d-mentor-row">
        <MentorNote line={lineForDay(view.date, view.experiment.dayNumber, view.experiment.totalDays)} className="v2-30d-mentor" />
        {view.experiment.dayNumber >= view.experiment.totalDays && !periodOpen && <button type="button" className="v2-30d-chip v2-30d-extend" onClick={openPeriod}>이어가기</button>}
      </div>

      {view.experiment.dayNumber >= view.experiment.totalDays && tab === "log" && <ThirtyDaysReport projectId={projectId} view={view} name={name} today={today} refreshKey={refreshKey} />}

      {!isToday && <div className="v2-30d-viewing" role="status"><span>{todayDay > totalDays ? <><b>{short(view.experiment.endDate)}</b>에 실험이 끝났어요. 기록은 읽기 전용이에요.</> : todayDay < 1 ? <><b>{short(view.experiment.startDate)}</b>에 시작해요. 첫날부터 체크할 수 있어요.</> : <><b>{dayName}</b> 기록 · {readOnly ? "읽기 전용 (오늘과 어제만 수정 가능)" : "아직 수정할 수 있어요"}</>}</span>{todayInWindow && <button type="button" className="v2-link-btn" onClick={() => changeDate(today)}>오늘로</button>}</div>}

      <section className="v2-panel v2-30d-panel v2-30d-checklist-panel" aria-labelledby="todo-title">
        {head("todo-title", "할 일", ListChecks, "teal", <><span className="v2-30d-pill v2-num" aria-label={`${view.items.length}개 중 ${done}개 완료`}><b>{done}</b>/{view.items.length}</span>{listed.some(item => item.weekdays !== EVERY_DAY) && <span className="v2-30d-daykind">{[0, 6].includes(new Date(`${view.date}T00:00:00Z`).getUTCDay()) ? "주말" : "평일"}</span>}</>,
          <button type="button" className="v2-icon-btn v2-30d-edit-btn" aria-label={editMode ? "편집 완료" : "할 일 편집"} aria-pressed={editMode} onClick={() => { setStartAdding(false); if (!editMode && !isToday && todayInWindow) changeDate(today); setEditMode(value => !value); }}>{editMode ? <Check size={17} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}</button>)}
        {!editMode ? <div className="v2-30d-fade" key="check">
          {!view.items.length ? (resting.length ? <p className="v2-30d-hint">이날은 지킬 항목이 없는 요일이에요.</p>
            // No items yet (2026-11-23): one tap opens the add sheet; the person writes their first to-do right here.
            : <div className="v2-30d-empty-add"><p className="v2-30d-hint">아직 할 일이 없어요. 30일 동안 지킬 첫 할 일을 적어 보세요.</p><button type="button" className="v2-btn v2-btn-primary v2-30d-btn" disabled={readOnly} onClick={openAdd}><Plus size={16} aria-hidden="true" />할 일 추가</button></div>)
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
        </div> : <ThirtyDaysManage key="manage" view={view} listed={listed} projectId={projectId} startAdding={startAdding} refresh={async () => { await refreshDay(projectId, view.date); }} notify={text => showNotice(text)} onArchive={archive} />}
      </section>

      {/* 놓친 이유 was removed on 2026-11-26 (user); stored reasons stay in D1, nothing asks for them. */}

      <section className="v2-panel v2-30d-panel v2-30d-cal-panel" aria-labelledby="cal-title">
        {head("cal-title", "달력", CalendarDots, "blue", <span className="v2-30d-sub v2-num">{short(view.experiment.startDate)} – {short(view.experiment.endDate)}</span>,
          <span className="v2-30d-scale" aria-hidden="true"><i data-rate="low" /><i data-rate="medium" /><i data-rate="high" /></span>)}
        <MonthCalendar key={view.experiment.id} cells={view.calendar} selected={date} onPick={changeDate} />
      </section>

      <section className="v2-panel v2-30d-panel v2-30d-history-panel" aria-labelledby="history-title">
        {head("history-title", "항목별 기록", Rows, "violet", undefined, <span className="v2-30d-dots v2-30d-dots-week v2-num" aria-hidden="true">{historyCols.map(col => <span key={col.date} data-before={col.before || undefined} data-today={col.date === today || undefined} data-selected={col.date === view.date || undefined}><small>{WEEKDAYS_SUN_FIRST[new Date(`${col.date}T00:00:00Z`).getUTCDay()]}</small>{Number(col.date.slice(8))}</span>)}</span>)}
        {view.date < view.experiment.startDate ? <p className="v2-30d-hint">{short(view.experiment.startDate)}부터 기록이 쌓여요.</p> : <ul className="v2-30d-history">{historyRows.map(row => <li key={row.itemId}>
          <span lang="ko">{row.label}</span>
          <span className="v2-30d-dots v2-30d-dots-week">{historyCols.map(({ date, index, future }) => { const status = row.days[index] ?? "na"; return <span key={date} className="v2-30d-dot" data-state={status} data-future={future || undefined} data-selected={date === view.date || undefined} role="img" aria-label={`${short(date)} ${future ? "예정" : STATUS_LABEL[status]}`}>{status === "missed" && <X size={9} strokeWidth={4} aria-hidden="true" />}{status === "done" && <Check size={9} strokeWidth={4} aria-hidden="true" />}</span>; })}</span>
        </li>)}</ul>}
        <div className="v2-30d-legend" aria-hidden="true"><span><i data-state="done" />완료</span><span><i data-state="missed" />미완료</span><span><i data-state="pending" />진행 중</span><span><i data-state="na" />기록 없음</span></div>
      </section>

      <section className="v2-panel v2-30d-panel" aria-labelledby="reflection-title">
        {head("reflection-title", "하루 회고", NotePencil, "amber", undefined, <span className="v2-30d-sub v2-num">{short(view.date)}</span>)}
        <div className="v2-30d-prompts"><b>생각해 볼 질문</b><ul>{PROMPTS.map(prompt => <li key={prompt}>{prompt}</li>)}</ul></div>
        <label htmlFor="thirty-day-reflection" className="v2-30d-label">{isToday ? "오늘의 코멘트" : `${short(view.date)} 코멘트`}</label>
        <textarea id="thirty-day-reflection" className="v2-control v2-30d-reflection" lang="ko" maxLength={5000} value={reflectionValue} disabled={readOnly} onChange={event => { setReflectionValue(event.target.value); setReflectionSave("pending"); try { localStorage.setItem(draftKey(projectId, view.date), event.target.value); } catch { /* preserve in memory */ } }} placeholder={"질문에 하나씩 답하지 않아도 돼요.\n떠오르는 대로 적어 주세요."} />
        {reflectionError && <p className="v2-30d-hint v2-danger-text" role="alert">{reflectionError}</p>}
        <div className="v2-30d-actions">
          <span className="v2-30d-status" aria-live="polite" data-saved={reflectionSave === "saved" || undefined}>{reflectionSave === "saving" ? "저장 중…" : reflectionSave === "saved" && view.reflection.updatedAt ? <><Check size={13} aria-hidden="true" />저장됨</> : reflectionSave === "failed" ? "저장 실패" : ""}</span>
          {reflectionSave === "failed" && <button type="button" className="v2-btn v2-30d-btn" onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.id)}><RotateCcw size={15} aria-hidden="true" />다시 시도</button>}
          <button type="button" className="v2-btn v2-btn-soft v2-30d-btn" disabled={readOnly || reflectionSave === "saving" || reflectionValue === view.reflection.body} onClick={() => void persistReflection(reflectionValue, reflectionRetry.current?.value === reflectionValue ? reflectionRetry.current.id : undefined)}>저장</button>
        </div>
      </section>
      </div>

      {insightsMounted && <div role="tabpanel" id="thirty-panel-insights" aria-labelledby="thirty-tab-insights" className="v2-30d-pane" data-dir={tabDir} hidden={tab !== "insights"}>
        {isToday && todayDay <= totalDays && <HabitQuickStart labels={listed.map(item=>item.label)} disabled={readOnly||listed.length>=12} onAdd={setQuickAdd}/>}
        {/* The report so far, at the top of 인사이트 any day; the next-cycle part appears from the last day. */}
        {view.experiment.dayNumber < view.experiment.totalDays && <ThirtyDaysReport projectId={projectId} view={view} name={name} today={today} refreshKey={refreshKey} />}
        <ThirtyDaysInsights tail={rates => <NextRoundTile projectId={projectId} view={view} name={name} today={today} rates={rates} />} onHardToday={markHardToday} onReflectionSaved={(savedDate,reflection)=>{
          if(reflectionProject.current!==projectId)return;
          const cached=dayCache.current.get(savedDate);if(cached?.experiment.id===projectId)dayCache.current.set(savedDate,{...cached,reflection});
          if(selectedDate.current===savedDate){
            if(liveReflectionDraft.current===reflectionValue){if(reflectionTimer.current){clearTimeout(reflectionTimer.current);reflectionTimer.current=null;}setReflectionValue(reflection.body);setReflectionSave("saved");setReflectionError("");reflectionRetry.current=null;}
            else{try{localStorage.setItem(draftKey(projectId,savedDate),liveReflectionDraft.current);}catch{}}
            setView(current=>current?.experiment.id===projectId&&current.date===savedDate?{...current,reflection}:current);
          }
        }} view={view} today={today} refreshKey={refreshKey} onOpenDay={day => { changeDate(day); selectTab("log"); window.scrollTo({ top: 0, behavior: "smooth" }); }} onEditItems={() => { if (!isToday) changeDate(today); selectTab("log"); setEditMode(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
      </div>}
      </div>

      {quickAdd!==null&&<AddSheet key={projectId+quickAdd} initialSet="daily" initialLabel={quickAdd} listed={listed} earlier={view.history.filter(row=>!listed.some(item=>item.id===row.itemId)).map(row=>({id:row.itemId,label:row.label}))} projectId={projectId} full={listed.length>=12} onClose={()=>setQuickAdd(null)} refresh={async()=>{await refreshDay(projectId,view.date);}} notify={text=>showNotice(text)}/>}
      <HardDaySheet open={hardSheet} items={view.items.filter(item => hardOpenIds.includes(item.id))} risk={hardToday.risk} points={hardToday.points}
        onLater={() => setHardSheet(false)}
        onCheck={() => { const due = view.items.filter(item => hardOpenIds.includes(item.id)); setHardSheet(false); for (const item of due) void saveCheck(item); }} />
      <HardDayPass pass={hardPass} onDone={() => setHardPass(null)} />
      {notice && <div className="v2-30d-snackbar" role="status"><span>{notice.text}</span>{notice.undo && <button type="button" className="v2-link-btn" onClick={notice.undo}><RotateCcw size={14} aria-hidden="true" /> 실행 취소</button>}</div>}
      {pageError && <p className="v2-meta" role="alert">{pageError}</p>}
    </div>
  </AppShell>;
}

/**
 * The challenge calendar one month at a time (2026-11-26, user: "show the calendar by month; swipe left and right for the
 * months before and after"). Days outside the challenge are faint placeholders; ‹ › and a sideways swipe move between the
 * months the challenge covers. It opens on the month of the selected day.
 */
function MonthCalendar({ cells, selected, onPick }: { cells: ThirtyDayView["calendar"]; selected: string; onPick: (date: string) => void }) {
  const byDate = new Map(cells.map(cell => [cell.date, cell]));
  const first = cells[0]?.date ?? selected, last = cells.at(-1)?.date ?? selected;
  const [month, setMonth] = useState(() => (selected || first).slice(0, 7));
  const [enter, setEnter] = useState<"next" | "prev" | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const canPrev = month > first.slice(0, 7), canNext = month < last.slice(0, 7);
  const go = (dir: 1 | -1) => {
    if (dir < 0 ? !canPrev : !canNext) return;
    const [y, m] = month.split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + dir, 1));
    setEnter(dir > 0 ? "next" : "prev"); setMonth(d.toISOString().slice(0, 7));
  };
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dates = Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  return <div className="v2-30d-month">
    <div className="v2-30d-month-head">
      <button type="button" className="v2-30d-month-arrow" aria-label="이전 달" disabled={!canPrev} onClick={() => go(-1)}><CaretLeft size={16} weight="bold" aria-hidden="true" /></button>
      <span className="v2-30d-month-title v2-num" aria-live="polite">{y}년 {m}월</span>
      <button type="button" className="v2-30d-month-arrow" aria-label="다음 달" disabled={!canNext} onClick={() => go(1)}><CaretRight size={16} weight="bold" aria-hidden="true" /></button>
    </div>
    <div className="v2-30d-weekdays" aria-hidden="true">{WEEKDAYS_KO.map(day => <span key={day}>{day}</span>)}</div>
    <div key={month} className="v2-30d-calendar-grid" data-no-swipe="" data-enter={enter ?? undefined}
      onPointerDown={event => { swipe.current = { x: event.clientX, y: event.clientY }; }}
      onPointerUp={event => { const s = swipe.current; swipe.current = null; if (!s) return; const dx = event.clientX - s.x, dy = event.clientY - s.y; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1); }}
      onPointerCancel={() => { swipe.current = null; }}>
      {Array.from({ length: dayIndexMonday(dates[0]) }, (_, index) => <span key={`pad-${index}`} aria-hidden="true" />)}
      {dates.map(iso => {
        const cell = byDate.get(iso), n = Number(iso.slice(8));
        if (!cell) return <span key={iso} className="v2-30d-calendar-day v2-num" data-outside="" aria-hidden="true">{n}</span>;
        return <button key={iso} type="button" className="v2-30d-calendar-day v2-num" data-date={iso} data-rate={cell.rate === null ? "none" : cell.rate >= 80 ? "high" : cell.rate >= 60 ? "medium" : "low"} data-today={cell.isToday || undefined} data-selected={iso === selected || undefined} disabled={cell.isFuture} aria-pressed={iso === selected} aria-current={cell.isToday ? "date" : undefined}
          aria-label={`${short(iso)}, ${cell.isFuture ? "예정" : cell.isToday ? "오늘, 진행 중" : cell.rate === null ? "대상 항목 없음" : `달성률 ${cell.rate}%`}`} onClick={() => onPick(iso)}>{n}</button>;
      })}
    </div>
  </div>;
}
