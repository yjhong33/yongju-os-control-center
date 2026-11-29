"use client";

import { holidayOn } from "@/lib/calendar-holidays";
import {calendarDayItems,googleEventKey} from "@/lib/integrations/calendar.mjs";
import Link from "next/link";
import { usePrefs, useT } from "../settings/preferences";
import { useTopBack } from "../top-back";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import { CALENDAR_STATE, CATEGORIES, addDays, monthGrid, stepDate, weekDates, weekdayIndex } from "@/lib/integrations/calendar.mjs";
import CalendarSheet from "./calendar-sheet";
import "./calendar.css";
import { dateLocale as storedLocale } from "../../../../lib/ui-locale.mjs";
/** The calendar's first render in the browser uses the Worker's language (Korean), like its HTML; CalendarView then switches
 *  to the stored choice before paint. Reading English straight away made the two disagree (React #418, 2026-11-25). */
let calendarSettled = false;
const dateLocale = () => calendarSettled ? storedLocale() : "ko-KR";
const noSubscribe = () => () => undefined;
const settledSnapshot = () => { calendarSettled = true; return true; }; // read outside hydration (and right after it)

export type GoogleEvent = { calendarId?: string; eventId: string; etag: string; title: string; description: string; location: string; allDay: boolean; start: string; end: string; organizerSelf: boolean; recurring: boolean; otherAttendeeCount: number; htmlLink: string | null; source: string };
/** `lesson`: a Lam class placed on its 수업 날짜 (never its arrival or study date), with Day·topic for the short detail. */
export type LessonInfo = { day: number | null; topic: string; receivedOn: string | null; studiedOn: string[]; supplement: boolean };
/** UX-09: the material a Lam item opens — the saved lesson in the app (primary) and its Gmail original when stored. null = 자료 미연결. */
export type Material = { id?: string; title: string; href: string; original: string | null; receivedOn: string | null ; diary?: { heading: string | null; fullMailUrl: string | null } | null };
export type AppDateItem = { id: string; date: string; title: string; kind: "goal" | "lam_review" | "google" | "lesson"; category: keyof typeof CATEGORIES; label: string; source: string; href: string; done: boolean; deadline: boolean; time?: string; google?: GoogleEvent; lesson?: LessonInfo; material?: Material | null; cont?: boolean };
export type EditorState = { mode: "new"; date: string } | { mode: "edit"; date: string; event: GoogleEvent };
export type CalendarConnection = { state: keyof typeof CALENDAR_STATE; canWrite: boolean; lastSuccessAt: string | null; configured?: boolean };
type View = "month" | "week" | "day";
type Category = keyof typeof CATEGORIES;
/**
 * The calendar shows Google Calendar only (2026-11-21, user decision): LAM lessons and study dates live in LAM Onboarding's
 * study screens, so the Google / LAM switch and its row were removed to give the month more room.
 */
const SHOWN: Category = "personal";

// Weekday names follow the date language (2026-11-23): Korean unless English dominant is on.
const WD_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], WD_KO = ["월", "화", "수", "목", "금", "토", "일"];
// Sunday-first (Settings › Calendar › 주 시작, 2026-11-25) moves Sunday to the front.
const weekdayNames = (sun = false) => { const names = dateLocale() === "ko-KR" ? WD_KO : WD_EN; return sun ? [names[6], ...names.slice(0, 6)] : names; };
/** Red days (2026-11-28, user): Sundays and Korean public holidays in red, Saturdays in blue, like a Korean wall calendar. */
const dayTone = (iso: string) => { const dow = new Date(`${iso}T00:00:00Z`).getUTCDay(); return holidayOn(iso) ? "holiday" : dow === 0 ? "sun" : dow === 6 ? "sat" : undefined; };
const withHoliday = (label: string, iso: string) => { const name = holidayOn(iso); return name ? `${label} · ${name}` : label; };
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Month names follow the date language (2026-11-24): 11월 in Korean, November / Nov in English.
const monthName = (i: number) => dateLocale() === "ko-KR" ? `${i + 1}월` : MONTH_NAMES[i];
const monthShort = (i: number) => dateLocale() === "ko-KR" ? `${i + 1}월` : MONTHS[i];
/** Display text that also marks an all-day Google event (set in calendar-live.tsx). */
export const ALL_DAY = "All day";

/**
 * Google event operations; present only when the server reports the capability. `renderEditor` draws the create/edit form
 * (reporting while a save is in flight so a sheet can't be dismissed mid-save) and `renderDelete` the delete confirmation.
 */
export type CalendarActions = Partial<{ createEvent: true; editEvent: true; deleteEvent: true; editPermissionAction: {href:string;label:string}; createReason: string | null; renderEditor: (editor: EditorState, close: () => void, onLockChange: (locked: boolean) => void) => ReactNode; renderDelete: (event: GoogleEvent, date: string, close: () => void, done: () => void) => ReactNode; onMonthChange: (iso: string) => void }>;

// Phones and tablets (the bottom tab bar is shown): the month fills the screen and details open as a bottom sheet.
const NARROW = "(max-width: 1023px)";
const subscribeNarrow = (notify: () => void) => { const query = window.matchMedia(NARROW); query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); };
const useNarrow = () => useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
// Phones: the header is one row; Month / Week / Day moves into the panel under the title.
const PHONE = "(max-width: 639px)";
const subscribePhone = (notify: () => void) => { const query = window.matchMedia(PHONE); query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); };
const usePhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
const useClientLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shiftYm = (ym: string, by: number) => { const total = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + by; return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`; };

export default function CalendarView({ todayIso, initialDate, initialView, initialNew = false, initialEventId, initialCalendarId = "primary", sourceState = "ready", syncing = false, items, connection, actions = {} }: {
  todayIso: string; initialDate?: string; initialView?: View; initialNew?: boolean; initialEventId?: string; initialCalendarId?: string; sourceState?: "ready"|"loading"|"error"; syncing?: boolean; items: AppDateItem[]; connection: CalendarConnection; actions?: CalendarActions;
}) {
  const pendingId = "calendar-pending-note";
  const narrow = useNarrow();
  const phone = usePhone();
  // Settings › Calendar › Default view (2026-11-22): a Calendar opened without ?view= starts in the chosen view.
  const { calendarView: preferredView, weekStart } = usePrefs();
  useSyncExternalStore(noSubscribe, settledSnapshot, () => false);
  const t = useT();
  const sun = weekStart === "sun";
  const [chosenView, setView] = useState<View | null>(initialView ?? null);
  const view = chosenView ?? preferredView;
  const [date, setDate] = useState(initialDate ?? todayIso);
  const [selectedId, setSelectedId] = useState<string | null>(initialEventId ? googleEventKey(initialEventId,initialCalendarId) : null);
  const detailRef = useRef<HTMLElement>(null);
  const returnFocus = useRef<string | null>(initialEventId ? googleEventKey(initialEventId,initialCalendarId) : null);
  // The top bar "+" › Event opens /calendar?new=event: the new-event editor is open from the first render.
  const [editor, setEditor] = useState<EditorState | null>(() => initialNew ? { mode: "new", date: initialDate ?? todayIso } : null);
  const [editorLocked, setEditorLocked] = useState(false);
  const [deleting, setDeleting] = useState<{ event: GoogleEvent; date: string } | null>(null);
  // The month chooser under the title (2026-11-21): a row of month chips, like a phone calendar's month drop-down.
  const [monthsOpen, setMonthsOpen] = useState(false);
  // Direction of the last move, so the new period slides in from the side it came from (0 = fade only).
  const [motionDir, setMotionDir] = useState<-1 | 0 | 1>(0);
  // Google events are on screen only while the connection has events to show; empty-day copy follows that.
  const googleShown = ["connected", "cached", "configured"].includes(connection.state);
  // Keep the shown date/view in the URL (replace, not push) so refresh and back from another page return here.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("date") === date && url.searchParams.get("view") === view && !url.searchParams.has("show") && !url.searchParams.has("event") && !url.searchParams.has("new")) return;
    url.searchParams.delete("event");
    url.searchParams.delete("new");
    url.searchParams.set("date", date);
    url.searchParams.set("view", view);
    url.searchParams.delete("show"); // old ?show=lam / google links
    window.history.replaceState(window.history.state, "", url);
  }, [date, view]);
  const monthRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const onMonthChange = actions.onMonthChange;
  const month = date.slice(0, 7);
  useEffect(() => { onMonthChange?.(`${month}-01`); }, [month, onMonthChange]);

  const visible = useMemo(() => items.filter(item => item.category === SHOWN), [items]);
  const grid = useMemo(() => monthGrid(`${month}-01`, sun) as string[][], [month, sun]);
  const byDate = useMemo(() => {
    const map = new Map<string, AppDateItem[]>(),from=grid[0][0],to=addDays(grid[grid.length-1][6],1);
    for(const item of visible){
      const spans=item.google?calendarDayItems([item.google],from,to).map((day:{date:string;continuesBefore:boolean})=>({...item,date:day.date,cont:day.continuesBefore})):[item];
      for(const row of spans)map.set(row.date,[...(map.get(row.date)??[]),row]);
    }
    return map;
  }, [visible,grid]);
  // Month rows laid out in lanes so an event that runs over several days stays on one line across the week (2026-11-21).
  const lanes = useMemo(() => grid.map(row => layoutWeek(row, byDate)), [grid, byDate]);
  const week = weekDates(date, sun);
  const selected = visible.find(item => item.id === selectedId) ?? null;
  const dayItems = byDate.get(date) ?? [];
  // Empty-day copy says why: still loading / failed, Google not connected, or nothing scheduled.
  const emptyText = sourceState === "loading" ? t("Loading Google Calendar…", "Google 캘린더를 불러오는 중…") : sourceState === "error" ? t("Couldn’t load Google Calendar, so this day can’t be shown.", "Google 캘린더를 불러오지 못해 이 날을 보여 줄 수 없어요.")
    : t("Nothing on this day.", "일정이 없어요"); // events kept in the app show without Google (2026-11-28)
  const state = CALENDAR_STATE[connection.state];

  // Arriving with ?event= (from home): once the Google event has loaded, bring its detail into view (a sheet on phones).
  const arrived = useRef(false);
  const initialSelected = Boolean(initialEventId) && items.some(item => item.id === googleEventKey(initialEventId,initialCalendarId));
  useEffect(() => {
    if (!initialSelected || arrived.current) return;
    arrived.current = true;
    if (window.matchMedia(NARROW).matches) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" }));
  }, [initialSelected]);
  const select = (iso: string) => { setDate(iso); setSelectedId(null); };
  /** Move to another date; `dir` makes the new month / week / day slide in from that side. */
  const go = (iso: string, dir: -1 | 0 | 1) => { setMotionDir(dir); select(iso); };
  const step = (dir: -1 | 1) => go(stepDate(date, view, dir), dir);
  const switchView = (next: View) => { if (next === view) return; setMotionDir(0); setView(next); };
  // Top-left back (2026-11-23): on phones the view switch sits inside the title menu, so a day or week opened from the
  // month (or from Home) offers "‹ November" back to that month, like iOS Calendar.
  useTopBack(view !== "month" ? { label: monthName(Number(date.slice(5, 7)) - 1), onBack: () => switchView("month") } : null);
  // Open a detail: remember the row so closing returns focus (and scroll) to it. Phones show it as a bottom sheet.
  const openItem = (id: string, iso?: string) => {
    if (iso) setDate(iso);
    returnFocus.current = id; setSelectedId(id); setEditor(null);
  };
  const closeDetail = () => {
    const id = returnFocus.current;
    setSelectedId(null); setEditor(null);
    requestAnimationFrame(() => { const row = id ? document.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`) : null; row?.focus(); row?.scrollIntoView({ block: "nearest" }); });
  };
  const openEditor = (next: EditorState) => { setSelectedId(null); setEditorLocked(false); setEditor(next); };
  const closeEditor = () => { setEditor(null); setEditorLocked(false); };
  const rangeLabel = view === "month" ? formatMonth(date) : view === "day" ? formatDay(date) : `${formatShort(week[0])} – ${formatShort(week[6])}`;
  // Phones: a shorter title so the period, ‹ Today › and + share one row. Like a phone calendar, this year's months drop the
  // year (the month chooser shows it); the full period stays in the button's accessible name.
  const sameYear = month.slice(0, 4) === todayIso.slice(0, 4);
  const shortLabel = view === "month" ? (sameYear ? monthName(Number(month.slice(5)) - 1) : (dateLocale() === "ko-KR" ? `${month.slice(0, 4)}년 ${Number(month.slice(5))}월` : `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`)) : view === "day" ? formatShort(date)
    : week[0].slice(0, 7) === week[6].slice(0, 7) ? `${formatShort(week[0])}–${Number(week[6].slice(8))}` : `${formatShort(week[0])}–${formatShort(week[6])}`;

  // Month chooser: the shown month in the middle of a year either side; years are marked where they change.
  const chooserMonths = useMemo(() => Array.from({ length: 25 }, (_, k) => shiftYm(month, k - 12)), [month]);
  const jumpToMonth = (ym: string) => { if (ym === month) return; go(ym === todayIso.slice(0, 7) ? todayIso : `${ym}-01`, ym > month ? 1 : -1); };
  useEffect(() => {
    if (!monthsOpen) return;
    const box = chipsRef.current, chip = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && chip) box.scrollTo({ left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2, behavior: reducedMotion() ? "auto" : "smooth" });
  }, [monthsOpen, month]);

  // Month fills the screen down to the tab bar (phones) or the window (desktop): each row gets an equal share, and the number
  // of event lines per day follows from that height. Measured, not guessed, so it holds for any header or alert above.
  const [fit, setFit] = useState<{ rowH: number; lanes: number; spare: number } | null>(null);
  useClientLayoutEffect(() => {
    if (view !== "month") return;
    const measure = () => {
      const el = monthRef.current;
      if (!el || document.documentElement.dataset.keyboard === "open") return;
      const css = getComputedStyle(el), num = (name: string, fallback: number) => parseFloat(css.getPropertyValue(name)) || fallback;
      const head = num("--cal-head", 28), lane = num("--cal-lane", 16), min = num("--cal-row-min", 72), gap = num("--cal-bottom", 8), week = num("--cal-week", 13);
      const weekdays = (el.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
      const top = el.getBoundingClientRect().top + window.scrollY + weekdays;
      const tabs = document.querySelector<HTMLElement>(".v2-tabs");
      const floor = tabs && getComputedStyle(tabs).display !== "none" ? tabs.getBoundingClientRect().top : window.innerHeight;
      const rowH = Math.max(min, Math.floor((floor - gap - top) / grid.length));
      const lanes = Math.max(1, Math.floor((rowH - head) / lane));
      const next = { rowH, lanes, spare: rowH - head - lanes * lane - week };
      setFit(prev => prev && prev.rowH === next.rowH && prev.lanes === next.lanes && prev.spare === next.spare ? prev : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (topRef.current) observer.observe(topRef.current);
    const content = monthRef.current?.closest(".v2-content");
    if (content?.parentElement) observer.observe(content.parentElement);
    window.addEventListener("resize", measure);
    void document.fonts?.ready.then(measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [view, grid.length, narrow]);
  const laneCount = fit?.lanes ?? (narrow ? 2 : 3);
  // The week label (W49) sits bottom-left in each row's first cell (its height is --cal-week); that cell gives up its last
  // title line when the row has no room left under the titles, so the label never covers one.
  const firstLaneCount = fit && fit.spare >= 0 ? laneCount : Math.max(1, laneCount - 1);

  // Swipe the calendar: the period follows the finger, then the next / previous one slides in (or it springs back).
  // Mostly-vertical drags stay a page scroll.
  const swipe = useRef<{ x: number; y: number; dx: number; active: boolean } | null>(null);
  const resetPane = (animate: boolean) => {
    const pane = paneRef.current; if (!pane) return;
    pane.style.transition = animate ? "transform 180ms var(--v2-ease, ease-out), opacity 180ms var(--v2-ease, ease-out)" : "";
    pane.style.transform = ""; pane.style.opacity = "";
  };
  const onSwipeStart = (event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    // Not from the screen edges (iOS system gestures) — same rule as the tab swipe (tab-swipe.ts).
    const edge = touch && (touch.clientX < 24 || touch.clientX > window.innerWidth - 24);
    swipe.current = touch && !edge && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, dx: 0, active: false } : null;
  };
  const onSwipeMove = (event: TouchEvent<HTMLElement>) => {
    const s = swipe.current, touch = event.touches[0];
    if (!s || !touch) return;
    const dx = touch.clientX - s.x, dy = touch.clientY - s.y;
    s.dx = dx;
    if (!s.active) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) s.active = true;
      else if (Math.abs(dy) > 12) { swipe.current = null; return; }
      else return;
    }
    const pane = paneRef.current;
    if (pane && !reducedMotion()) { pane.style.transition = "none"; pane.style.transform = `translateX(${dx * 0.45}px)`; pane.style.opacity = String(1 - Math.min(Math.abs(dx) / 700, 0.35)); }
  };
  const onSwipeEnd = (event: TouchEvent<HTMLElement>) => {
    const s = swipe.current, touch = event.changedTouches[0];
    swipe.current = null;
    if (!s || !touch) return;
    const dx = touch.clientX - s.x, dy = touch.clientY - s.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) { resetPane(true); return; }
    resetPane(false);
    step(dx < 0 ? 1 : -1);
  };

  const onMonthKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (delta === undefined && event.key !== "Enter") return;
    event.preventDefault();
    if (event.key === "Enter") { switchView("day"); return; }
    const next = addDays(date, delta!);
    go(next, next.slice(0, 7) === month ? 0 : delta! > 0 ? 1 : -1);
    requestAnimationFrame(() => monthRef.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus());
  };

  // Status line: only when something needs attention (read only, out of date, not connected, sync error). When Google is
  // connected and can add events there is no line at all; the sync time is in the panel under the title (and beside it on
  // desktop), so the month gets the room.
  // Not connected (2026-11-28): the calendar works on its own, so no warning badge — only a quiet link to connect Google,
  // and nothing at all when Google isn't set up on this server.
  const quietStatus = connection.state === "connected" && Boolean(actions.createEvent) && !actions.createReason || connection.state === "not_connected" && connection.configured === false;
  const syncText = syncing ? t("Updating from Google…", "Google에서 받는 중…") : connection.lastSuccessAt ? t(`Synced ${hhmm(connection.lastSuccessAt)}`, `${hhmm(connection.lastSuccessAt)} 동기화`) : t("Not synced yet", "아직 동기화 전");

  // The detail: the event form, a selected item, or (desktop) the chosen day's summary. Phones show it in a bottom sheet.
  const showEditor = Boolean(editor && actions.renderEditor);
  const detail = <>
    {editor && actions.renderEditor && actions.renderEditor(editor, closeEditor, setEditorLocked)}
    {showEditor ? null : selected ? (
      <>
        <div className="v2-cal-detail-head">
          <p className="v2-meta" style={{ margin: 0, fontWeight: 700, color: selected.google ? "var(--v2-primary)" : undefined }}>{selected.google ? (selected.google.calendarId === "local" ? t("My calendar", "내 일정") : t("Google Calendar", "Google 캘린더")) : selected.label}</p>
          <button type="button" className="v2-icon-btn" aria-label={t("Close details", "닫기")} onClick={closeDetail}><X size={18} aria-hidden="true" /></button>
        </div>
        {selected.google ? <GoogleDetail event={selected.google} date={selected.date} time={selected.time} canWrite={Boolean(actions.editEvent) || selected.google.calendarId === "local"} canDelete={Boolean(actions.deleteEvent) || selected.google.calendarId === "local"} reconnectAction={actions.editPermissionAction} onEdit={() => openEditor({ mode: "edit", date: selected.date, event: selected.google! })} onDelete={actions.renderDelete ? () => setDeleting({ event: selected.google!, date: selected.date }) : undefined} /> : (
          <>
            <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{selected.title}</h2>
            <p className="v2-text v2-num">{formatDay(selected.date)} · {selected.label}{selected.done ? t(" · done", " · 완료") : ""}</p>
            <Link href={selected.href} className="v2-btn" style={{ alignSelf: "flex-start" }}>{t("Open where it’s saved", "저장된 곳 열기")}</Link>
          </>
        )}
      </>
    ) : narrow ? null : (
      <DaySummary date={date} items={sourceState === "ready" ? dayItems : []} emptyText={emptyText} />
    )}
  </>;
  const sheetOpen = narrow && (showEditor || Boolean(selected));
  const viewSwitch = <div className="v2-cal-seg" role="group" aria-label="View">
    {(["month", "week", "day"] as const).map(key => <button key={key} type="button" aria-pressed={view === key} onClick={() => switchView(key)}>{{ month: t("Month", "월"), week: t("Week", "주"), day: t("Day", "일") }[key]}</button>)}
  </div>;
  const paneKey = `${view}:${view === "month" ? month : view === "week" ? week[0] : date}`;

  return (
    <div className="v2-cal" data-view={view}>
      <div ref={topRef} className="v2-cal-top">
        <header className="v2-cal-head">
          <h1 className="v2-h1 v2-num v2-cal-title" aria-live="polite">
            <button type="button" className="v2-cal-title-btn" aria-expanded={monthsOpen} aria-controls="v2-cal-months" aria-label={`${rangeLabel}, choose a month${phone ? " or view" : ""}`} onClick={() => setMonthsOpen(open => !open)}>
              <span className="v2-cal-title-text">{narrow ? shortLabel : rangeLabel}</span>{narrow && view === "month" && sameYear && <span className="v2-cal-title-text v2-cal-title-abbr">{monthShort(Number(month.slice(5)) - 1)}</span>}<ChevronDown className="v2-cal-caret" size={18} aria-hidden="true" />
            </button>
          </h1>
          <div className="v2-cal-nav" role="group" aria-label={t("Move period", "기간 이동")}>
            <button type="button" className="v2-btn v2-cal-icon" aria-label={view === "month" ? t("Previous month", "이전 달") : view === "week" ? t("Previous week", "이전 주") : t("Previous day", "전날")} onClick={() => step(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <button type="button" className="v2-btn v2-cal-today" onClick={() => go(todayIso, todayIso > date ? 1 : todayIso < date ? -1 : 0)} aria-current={date === todayIso ? "date" : undefined}>{t("Today", "오늘")}</button>
            <button type="button" className="v2-btn v2-cal-icon" aria-label={view === "month" ? t("Next month", "다음 달") : view === "week" ? t("Next week", "다음 주") : t("Next day", "다음 날")} onClick={() => step(1)}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
          {!phone && viewSwitch}
          {quietStatus && <span className="v2-meta v2-num v2-cal-synced">{syncText}</span>}
          <button type="button" className="v2-btn v2-btn-soft v2-cal-add" aria-label={t("Add event", "일정 추가")} onClick={() => openEditor({ mode: "new", date })} aria-describedby={actions.createEvent ? undefined : pendingId}><Plus size={18} aria-hidden="true" /><span className="v2-cal-add-label">{t("Event", "일정")}</span></button>
        </header>

        <div id="v2-cal-months" className="v2-cal-months" data-open={monthsOpen || undefined} inert={!monthsOpen}>
          <div className="v2-cal-months-inner">
            {phone && viewSwitch}
            <div ref={chipsRef} className="v2-cal-months-scroll" role="group" aria-label="Choose a month">
              {chooserMonths.map((ym, k) => <Fragment key={ym}>
                {(k === 0 || ym.endsWith("-01")) && <span className="v2-cal-year v2-num" aria-hidden="true">{ym.slice(0, 4)}</span>}
                <button type="button" className="v2-cal-month-chip" aria-pressed={ym === month} aria-label={formatMonth(`${ym}-01`)} data-today={ym === todayIso.slice(0, 7) || undefined} onClick={() => jumpToMonth(ym)}>{monthShort(Number(ym.slice(5)) - 1)}</button>
              </Fragment>)}
            </div>
            {googleShown && <p className="v2-meta v2-num v2-cal-months-sync">{t("Google Calendar", "Google 캘린더")} · {syncText}{connection.state === "cached" ? t(" · out of date", " · 예전 정보") : ""}</p>}
          </div>
        </div>

        {!quietStatus && <p id={pendingId} className="v2-cal-status" role="note">
            {googleShown && connection.state !== "configured" ? <><StatusBadge tone={actions.createEvent ? "done" : "unverified"}>{actions.createEvent ? t("Connected · can add events", "연결됨 · 일정 추가 가능") : t("Connected · read only", "연결됨 · 읽기 전용")}</StatusBadge><span className="v2-meta v2-num">{syncText}{connection.state === "cached" ? t(" · out of date", " · 예전 정보") : ""}{actions.createReason ? <> · <Link href="/settings#gcal-h" className="v2-inline-target">Manage access</Link></> : ""}</span></>
              : connection.state === "not_connected" ? <Link href="/settings#gcal-h" className="v2-meta v2-inline-target v2-cal-connect">{t("Connect Google Calendar", "Google 캘린더 연결")}</Link>
              : <><StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge><span className="v2-meta">{connection.state === "error" ? t("Saving is blocked.", "지금은 저장할 수 없어요.") : t("Not synced yet.", "아직 동기화 전이에요.")} <Link href="/settings#gcal-h" className="v2-inline-target">{t("Settings", "설정")}</Link></span></>}
        </p>}
      </div>

      <div className="v2-cal-body">
        <section className="v2-panel v2-cal-main" aria-label={`${rangeLabel} ${view} view`} aria-busy={syncing || undefined} data-syncing={syncing || undefined} onTouchStart={onSwipeStart} onTouchMove={onSwipeMove} onTouchEnd={onSwipeEnd} onTouchCancel={() => { swipe.current = null; resetPane(true); }}>
          {/* The month as a quiet watermark behind the grid ("Oct."); decorative, the heading already names it. Keyed by month so a
              new month fades in. */}
          {view === "month" && <span key={month} className="v2-cal-watermark" aria-hidden="true">{monthAbbr(date)}</span>}
          <div ref={paneRef} key={paneKey} className="v2-cal-pane" data-dir={motionDir === 1 ? "next" : motionDir === -1 ? "prev" : undefined}>
          {view === "month" && (
            <div ref={monthRef} className="v2-cal-month" role="grid" aria-label={formatMonth(date)} onKeyDown={onMonthKey} data-fill={fit ? "" : undefined}
              style={fit ? { "--cal-row-h": `${fit.rowH}px` } as CSSProperties : undefined}>
              <div role="row" className="v2-cal-month-row v2-cal-wd">{weekdayNames(sun).map((name, i) => <span key={name} role="columnheader" data-tone={(sun ? i === 0 : i === 6) ? "sun" : (sun ? i === 6 : i === 5) ? "sat" : undefined}>{name}</span>)}</div>
              {grid.map((weekRow, r) => (
                <div key={weekRow[0]} role="row" className="v2-cal-month-row">
                  {weekRow.map((iso, c) => {
                    const cellItems = byDate.get(iso) ?? [];
                    const inMonth = iso.slice(0, 7) === month;
                    const cellLanes = lanes[r][c];
                    // Every lane fits, or all but one and a "+N" for the rest.
                    const cap = c === 0 ? firstLaneCount : laneCount;
                    const shown = cellLanes.length <= cap ? cellLanes : cellLanes.slice(0, Math.max(0, cap - 1));
                    const more = cellLanes.length - shown.length > 0 ? cellLanes.slice(shown.length).filter(Boolean).length : 0;
                    return (
                      <button key={iso} type="button" role="gridcell" data-date={iso} tabIndex={iso === date ? 0 : -1} aria-selected={iso === date} aria-current={iso === todayIso ? "date" : undefined}
                        aria-label={`${withHoliday(formatDay(iso), iso)}${cellItems.length ? ` · ${cellItems.length} ${cellItems.length === 1 ? "item" : "items"}: ${cellItems.map(i => i.title).join(", ")}` : ""}`} className="v2-cal-cell" data-out={!inMonth || undefined} data-tone={dayTone(iso)} title={holidayOn(iso) ?? undefined}
                        onClick={() => { select(iso); switchView("day"); }}>
                        {c === 0 && <span className="v2-num v2-cal-wk" aria-hidden="true">W<b>{weekOfYear(weekRow)}</b></span>}
                        <span className="v2-num v2-cal-cell-n">{Number(iso.slice(8))}</span>
                        {/* Short titles, one line each, as many as the row height allows (aria-hidden; the full titles are in the
                            cell's accessible name and the day view). A multi-day event is one bar across its days in the week:
                            the title on its first day there, then reserved space (data-cont) so the bar keeps its line. */}
                        {shown.map((lane, k) => lane === null ? <span key={`gap-${k}`} aria-hidden="true" className="v2-cal-lane-gap" />
                          : <span key={`${lane.item.id}-${k}`} aria-hidden="true" className={`v2-cal-pill v2-cal-pill-${lane.item.category}`}
                            data-allday={lane.span > 1 || !lane.start || isAllDay(lane.item) || undefined} data-cont={!lane.start || undefined} data-span={lane.start && lane.span > 1 ? lane.span : undefined}
                            data-deadline={lane.item.deadline || undefined} style={lane.start && lane.span > 1 ? { "--span": lane.span } as CSSProperties : undefined}>{lane.start ? lane.item.lesson?.topic || lane.item.title : ""}</span>)}
                        {more > 0 && <span aria-hidden="true" className="v2-meta v2-cal-more">+{more}</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {view === "week" && (
            <>
              <div className="v2-cal-strip" role="group" aria-label="Choose a date">
                {week.map(iso => {
                  const dayItems = sortDay(byDate.get(iso) ?? []);
                  return (
                    <button key={iso} type="button" aria-pressed={iso === date} aria-current={iso === todayIso ? "date" : undefined} data-tone={dayTone(iso)} aria-label={`${withHoliday(formatDay(iso), iso)}${dayItems.length ? ` · ${dayItems.length} ${dayItems.length === 1 ? "item" : "items"}: ${dayItems.map(i => i.title).join(", ")}` : ""}`} onClick={() => select(iso)} className="v2-cal-strip-day">
                      <span>{weekdayNames(sun)[weekdayIndex(iso, sun)]}</span><b className="v2-num">{Number(iso.slice(8))}</b><span className="v2-cal-strip-dot" data-has={dayItems.length > 0 || undefined} aria-hidden="true" />
                      {/* UX-16: on phones each day shows up to three short titles like the month cells, plus "+N". Full titles are
                          in the button's accessible name and the list below; desktop shows the full week grid instead. */}
                      {dayItems.slice(0, 3).map((item, k) => <span key={`${item.id}-${k}`} aria-hidden="true" className={`v2-cal-pill v2-cal-pill-${item.category}`} data-n={k + 1}
                        data-allday={isAllDay(item) || undefined} data-cont={item.cont || undefined} data-deadline={item.deadline || undefined}>{item.cont ? "" : item.lesson?.topic || item.title}</span>)}
                      {dayItems.length > 3 && <span aria-hidden="true" className="v2-meta v2-cal-more v2-cal-strip-more">+{dayItems.length - 3}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="v2-cal-week" role="table" aria-label="This week">
                <div role="row" className="v2-cal-week-row v2-cal-week-allday">
                  <span role="rowheader" className="v2-sr-only">Events and dates</span>
                  {week.map(iso => (
                    <span key={iso} role="cell" className="v2-cal-week-col" data-today={iso === todayIso || undefined}>
                      {sortDay(byDate.get(iso) ?? []).map(item => <ItemButton key={item.id} item={item} selected={item.id === selectedId} onSelect={() => openItem(item.id, iso)} />)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="v2-cal-week-mobile"><DayList items={sourceState === "ready" ? dayItems : []} date={date} selectedId={selectedId} onSelect={id => openItem(id)} googleShown={googleShown} emptyText={emptyText} /></div>
            </>
          )}

          {view === "day" && <DayList items={sourceState === "ready" ? dayItems : []} date={date} selectedId={selectedId} onSelect={id => openItem(id)} googleShown={googleShown} emptyText={emptyText} />}
          </div>
        </section>

        {!narrow && <aside ref={detailRef} className="v2-panel v2-cal-detail" aria-label="Selected item" data-empty={!showEditor && !selected || undefined}>{detail}</aside>}
      </div>
      {sheetOpen && <CalendarSheet label={showEditor ? (editor?.mode === "edit" ? t("Edit event", "일정 수정") : t("Add event", "일정 추가")) : t("Selected item", "선택한 일정")} locked={showEditor && editorLocked} onClose={showEditor ? closeEditor : closeDetail}>{detail}</CalendarSheet>}
      {deleting && actions.renderDelete?.(deleting.event, deleting.date, () => setDeleting(null), () => setSelectedId(null))}
    </div>
  );
}

type LaneSlot = { item: AppDateItem; start: boolean; span: number } | null;
/**
 * Lays one week of the month out in lanes (2026-11-21). Events that appear on two or more days of the week get the lowest
 * lane free on all of those days, longest first, so their bar runs straight across; single-day items (all-day first, then by
 * start time) fill the remaining lanes of their day. Empty lanes below a bar stay as gaps so later rows line up.
 */
function layoutWeek(days: string[], byDate: Map<string, AppDateItem[]>): LaneSlot[][] {
  const perDay = days.map(iso => byDate.get(iso) ?? []);
  const where = new Map<string, number[]>();
  perDay.forEach((dayItems, d) => { for (const item of dayItems) where.set(item.id, [...(where.get(item.id) ?? []), d]); });
  const out: LaneSlot[][] = days.map(() => []);
  const free = (from: number, to: number, lane: number) => { for (let d = from; d <= to; d++) if (out[d][lane]) return false; return true; };
  const spans = [...where.entries()].filter(([, ds]) => ds.length > 1).map(([id, ds]) => ({ id, from: Math.min(...ds), to: Math.max(...ds) }))
    .sort((a, b) => a.from - b.from || (b.to - b.from) - (a.to - a.from) || a.id.localeCompare(b.id));
  for (const span of spans) {
    let lane = 0;
    while (!free(span.from, span.to, lane)) lane++;
    for (let d = span.from; d <= span.to; d++) {
      const item = perDay[d].find(entry => entry.id === span.id);
      if (item) out[d][lane] = { item, start: d === span.from, span: span.to - span.from + 1 };
    }
  }
  perDay.forEach((dayItems, d) => {
    let lane = 0;
    for (const item of sortDay(dayItems.filter(entry => (where.get(entry.id)?.length ?? 0) < 2))) {
      while (out[d][lane]) lane++;
      out[d][lane] = { item, start: true, span: 1 };
    }
  });
  return out.map(dayLanes => Array.from({ length: dayLanes.length }, (_, k) => dayLanes[k] ?? null));
}


function ItemButton({ item, selected, onSelect }: { item: AppDateItem; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" data-item-id={item.id} className={`v2-cal-item v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined} data-deadline={item.deadline || undefined} data-done={item.done || undefined} aria-pressed={selected} onClick={onSelect}>
      {item.kind === "google" && item.time !== ALL_DAY && <span className="v2-meta v2-num">{item.time}</span>}<span className="v2-cal-item-title">{item.title}</span>
    </button>
  );
}

const isAllDay = (item: AppDateItem) => item.kind !== "google" || item.time === ALL_DAY;
/** All-day first (app dates, then Google all-day), then timed events by when they start — compared as instants, not as
 *  text: Google can send "+09:00" and "Z" times side by side, which sorted 17:00 before 08:00 (user, 2026-11-27). */
/** The row's week of the year, read from its Thursday (ISO 8601), so a Sunday- or Monday-first row gets the same number and a
 *  row across New Year belongs to the year holding most of its days (2026-11-29). */
function weekOfYear(row: string[]) {
  const thu = row.find(iso => new Date(`${iso}T00:00:00Z`).getUTCDay() === 4) ?? row[3];
  const d = new Date(`${thu}T00:00:00Z`);
  return Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000 / 7) + 1;
}

const startMs = (item: AppDateItem) => { const t = Date.parse(item.google?.start ?? ""); return Number.isFinite(t) ? t : 0; };
function sortDay(items: AppDateItem[]) {
  return [...items].sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || startMs(a) - startMs(b) || a.title.localeCompare(b.title, "ko"));
}
const kstDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(iso));

function DayList({ items, date, selectedId, onSelect, emptyText = "Nothing on this day." }: { items: AppDateItem[]; date: string; selectedId: string | null; onSelect: (id: string) => void; googleShown?: boolean; emptyText?: string }) {
  const t = useT();
  const allDay = sortDay(items.filter(isAllDay)), timed = sortDay(items.filter(item => !isAllDay(item)));
  // An event that began on an earlier day (a trip, a night shift) reads "이어짐" here, not its first day's start time.
  const timeOf = (item: AppDateItem) => item.google?.start && kstDate(item.google.start) < date ? t("Cont.", "이어짐") : item.time?.split("–")[0] ?? "";
  const row = (item: AppDateItem, time: string | null) => (
    <li key={item.id}>
      <button type="button" data-item-id={item.id} className="v2-cal-day-row" aria-pressed={item.id === selectedId} onClick={() => onSelect(item.id)}>
        {time !== null && <b className="v2-cal-day-time v2-num">{time}</b>}
        <span className={`v2-cal-day-box v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined} data-deadline={item.deadline || undefined}>
          <span className="v2-cal-item-title">{item.title}</span>
          {item.kind !== "google" && <span className="v2-meta">{item.kind === "lesson" ? `Lesson${item.lesson?.supplement ? " · supplement" : ""}${item.lesson?.studiedOn.length ? " · studied" : ""}` : item.kind === "lam_review" ? `Revisit${item.material ? "" : " · materials not linked"}` : item.label}{item.done ? t(" · done", " · 완료") : ""}</span>}
        </span>
      </button>
    </li>
  );
  return (
    <div className="v2-cal-day">
      <h2 className="v2-section-label">{formatDay(date)}{holidayOn(date) && <span className="v2-cal-holiday-name"> · {holidayOn(date)}</span>}</h2>
      {items.length === 0 ? <p className="v2-empty">{emptyText}</p> : <>
        {allDay.length > 0 && <div className="v2-cal-group"><p className="v2-cal-group-label">{t("All day", "종일")}</p><ul className="v2-cal-day-list">{allDay.map(item => row(item, null))}</ul></div>}
        {timed.length > 0 && <div className="v2-cal-group">{allDay.length > 0 && <p className="v2-cal-group-label">{t("Timed", "시간")}</p>}<ul className="v2-cal-day-list">{timed.map(item => row(item, timeOf(item)))}</ul></div>}
      </>}
    </div>
  );
}

// English dates (UX-10). Event times stay in Asia/Seoul; app dates are calendar dates (no time zone shift).
const hhmm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const fmt = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", ...options }).format(new Date(`${iso}T00:00:00Z`));
function formatMonth(iso: string) { return fmt(iso, { year: "numeric", month: "long" }); }
/** "Oct."-style abbreviation for the month watermark; May has nothing to shorten. */
function monthAbbr(iso: string) { const m = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.", "Sep.", "Oct.", "Nov.", "Dec."]; return m[Number(iso.slice(5, 7)) - 1]; }
function formatDay(iso: string) { return fmt(iso, { weekday: "short", month: "short", day: "numeric" }); }
function formatShort(iso: string) { return fmt(iso, { month: "short", day: "numeric" }); }

function GoogleDetail({ event, date, time, canWrite, canDelete, reconnectAction, onEdit, onDelete }: { event: GoogleEvent; date: string; time?: string; canWrite: boolean; canDelete: boolean; reconnectAction?: {href:string;label:string}; onEdit: () => void; onDelete?: () => void }) {
  const t = useT();
  // Edit and delete share the event-level limits (organizer, recurring, guests); the connection may allow one and not the other.
  const blocked = !event.organizerSelf ? t("You’re not the organizer, so this event is view-only.", "내가 만든 일정이 아니라 보기만 할 수 있어요.") : event.recurring ? t("Edit or delete recurring events in Google Calendar.", "반복 일정은 Google 캘린더에서 수정·삭제해 주세요.") : event.otherAttendeeCount > 0 ? t("Edit or delete events with guests in Google Calendar.", "참석자가 있는 일정은 Google 캘린더에서 수정·삭제해 주세요.") : null;
  const reason = blocked ?? (!canWrite ? t("The current connection can’t save changes.", "지금 연결로는 변경을 저장할 수 없어요.") : null);
  const deleteReason = blocked ?? (!canDelete ? t("The current connection can’t delete events.", "지금 연결로는 일정을 삭제할 수 없어요.") : null);
  const note = reason ?? (onDelete ? deleteReason : null);
  return (
    <>
      <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{event.title || t("(No title)", "(제목 없음)")}</h2>
      <p className="v2-text v2-num">{formatDay(date)} · {time === ALL_DAY ? t("All day", "종일") : time}</p>
      {event.location && <p className="v2-meta" style={{ margin: 0 }}>{event.location}</p>}
      {event.description && <p className="v2-body v2-plain">{event.description}</p>}
      <div className="v2-cal-actions">
        <button type="button" className="v2-btn" onClick={onEdit} disabled={Boolean(reason)} aria-describedby={reason ? "gcal-edit-reason" : undefined}><Pencil size={15} aria-hidden="true" />{t("Edit", "수정")}</button>
        {onDelete && <button type="button" className="v2-btn v2-cal-delete" onClick={onDelete} disabled={Boolean(deleteReason)} aria-describedby={deleteReason ? "gcal-edit-reason" : undefined}><Trash2 size={15} aria-hidden="true" />{t("Delete", "삭제")}</button>}
        {event.htmlLink && <a href={event.htmlLink} className="v2-btn" target="_blank" rel="noopener noreferrer" aria-label={t("Open in Google Calendar (new tab)", "Google 캘린더에서 열기 (새 탭)")}><ExternalLink size={15} aria-hidden="true" />Google</a>}
      </div>
      {note && <p id="gcal-edit-reason" className="v2-meta" style={{ margin: 0 }}>{note} {!blocked && (!canWrite || !canDelete) && reconnectAction && <a className="v2-btn v2-btn-soft" href={reconnectAction.href} target="_blank" rel="noopener noreferrer">{reconnectAction.label}</a>}</p>}
      <details className="v2-details">
        <summary>{t("Details", "자세히")}</summary>
        <dl className="v2-cal-facts">
          <div><dt>{t("Guests", "참석자")}</dt><dd>{event.otherAttendeeCount ? event.otherAttendeeCount : t("None", "없음")}</dd></div>
          <div><dt>{t("Time zone", "시간대")}</dt><dd>{t("Asia/Seoul (KST)", "한국 표준시 (KST)")}</dd></div>
          <div><dt>{t("Calendar", "캘린더")}</dt><dd>{event.calendarId === "local" ? t("This app", "이 앱") : event.calendarId && event.calendarId !== "primary" ? event.calendarId : t("Primary", "기본 캘린더")}{event.source === "local_fixture" ? t(" · sample", " · 예시") : ""}</dd></div>
        </dl>
      </details>
    </>
  );
}

/** The chosen date with no item selected: what the day holds, or plainly that it holds nothing. */
function DaySummary({ date, items, emptyText = "Nothing on this day." }: { date: string; items: AppDateItem[]; emptyText?: string }) {
  const t = useT();
  const google = items.filter(i => i.kind === "google").length;
  return <div className="v2-cal-daysum">
    <h2 className="v2-h2 v2-num">{formatDay(date)}{holidayOn(date) && <span className="v2-cal-holiday-name"> · {holidayOn(date)}</span>}</h2>
    {items.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>{emptyText}</p>
      : <p className="v2-meta" style={{ margin: 0 }}>{t(google === 1 ? "1 event" : `${google} events`, `일정 ${google}개`)}</p>}
  </div>;
}
