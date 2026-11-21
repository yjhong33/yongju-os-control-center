"use client";

import {calendarDayItems,googleEventKey} from "@/lib/integrations/calendar.mjs";
import Link from "next/link";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import LessonContent from "../lam/lesson-content";
import { CALENDAR_STATE, CATEGORIES, addDays, monthGrid, stepDate, weekDates, weekdayIndex } from "@/lib/integrations/calendar.mjs";
import { LESSON_FROM_CALENDAR } from "./lesson-link";
import CalendarSheet from "./calendar-sheet";
import "./calendar.css";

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
/** Filters shown, in order (UX-08). Goal dates ("project") are no longer drawn on the calendar; their data is untouched. */
export type Shown = Exclude<Category, "project">;
const FILTERS: Shown[] = ["personal", "learn"];

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Display text that also marks an all-day Google event (set in calendar-live.tsx). */
export const ALL_DAY = "All day";
// Google events use the "personal" category; the chip names what it actually filters. The short half is hidden on phones.
const CATEGORY_LABEL: Record<Shown, [string, string]> = { personal: ["Google", " Calendar"], learn: ["LAM", " Research"] };

/**
 * Google event operations; present only when the server reports the capability. `renderEditor` draws the create/edit form
 * (reporting while a save is in flight so a sheet can't be dismissed mid-save) and `renderDelete` the delete confirmation.
 */
export type CalendarActions = Partial<{ createEvent: true; editEvent: true; deleteEvent: true; editPermissionAction: {href:string;label:string}; createReason: string | null; renderEditor: (editor: EditorState, close: () => void, onLockChange: (locked: boolean) => void) => ReactNode; renderDelete: (event: GoogleEvent, date: string, close: () => void, done: () => void) => ReactNode; onSourceChange: (source: "google"|"lam") => void; onMonthChange: (iso: string) => void }>;

// Phones and tablets (the bottom tab bar is shown): the month fills the screen and details open as a bottom sheet.
const NARROW = "(max-width: 1023px)";
const subscribeNarrow = (notify: () => void) => { const query = window.matchMedia(NARROW); query.addEventListener("change", notify); return () => query.removeEventListener("change", notify); };
const useNarrow = () => useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
const useClientLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shiftYm = (ym: string, by: number) => { const total = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + by; return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`; };

export default function CalendarView({ todayIso, initialDate, initialView = "month", initialEventId, initialCalendarId = "primary", initialShow, learnState = "ready", learnUnlinked = 0, onRetryLearn, sourceState = "ready", items, connection, loadFailed = false, actions = {} }: {
  todayIso: string; initialDate?: string; initialView?: View; initialEventId?: string; initialCalendarId?: string; initialShow?: Shown[]; learnState?: "loading" | "ready" | "failed"; learnUnlinked?: number; onRetryLearn?: () => void; sourceState?: "ready"|"loading"|"error"; items: AppDateItem[]; connection: CalendarConnection; loadFailed?: boolean; actions?: CalendarActions;
}) {
  const pendingId = "calendar-pending-note";
  const narrow = useNarrow();
  const [view, setView] = useState<View>(initialView);
  const [date, setDate] = useState(initialDate ?? todayIso);
  const [selectedId, setSelectedId] = useState<string | null>(initialEventId ? googleEventKey(initialEventId,initialCalendarId) : null);
  const detailRef = useRef<HTMLElement>(null);
  const returnFocus = useRef<string | null>(initialEventId ? googleEventKey(initialEventId,initialCalendarId) : null);
  // UX-12: one source at a time — Google Calendar or LAM Research (single-select). First visit shows Google; the choice is
  // kept in the URL (?show=google|lam). An old two-source link (show=google,lam) opens Google.
  const [source, setSource] = useState<Shown>(() => (initialShow?.length === 1 && initialShow[0] === "learn" ? "learn" : "personal"));
  const pickSource = (next: Shown) => { if (next === source) return; setSource(next); actions.onSourceChange?.(next === "personal" ? "google" : "lam"); setSelectedId(null); };
  const [editor, setEditor] = useState<EditorState | null>(null);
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
    const show = source === "personal" ? "google" : "lam";
    if (url.searchParams.get("date") === date && url.searchParams.get("view") === view && (url.searchParams.get("show") ?? "google") === show && !url.searchParams.has("event")) return;
    url.searchParams.delete("event");
    url.searchParams.set("date", date);
    url.searchParams.set("view", view);
    if (show === "google") url.searchParams.delete("show"); else url.searchParams.set("show", show);
    window.history.replaceState(window.history.state, "", url);
  }, [date, view, source]);
  const monthRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const onMonthChange = actions.onMonthChange;
  const month = date.slice(0, 7);
  useEffect(() => { onMonthChange?.(`${month}-01`); }, [month, onMonthChange]);

  const visible = useMemo(() => items.filter(item => item.category === source), [items, source]);
  const grid = useMemo(() => monthGrid(`${month}-01`) as string[][], [month]);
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
  const week = weekDates(date);
  const selected = visible.find(item => item.id === selectedId) ?? null;
  const dayItems = byDate.get(date) ?? [];
  // Empty-day copy says why: LAM still loading / failed / nothing that day, or Google not connected vs nothing scheduled.
  const emptyText = sourceState === "loading" ? `Loading ${source === "learn" ? "LAM Research" : "Google Calendar"}…` : sourceState === "error" ? `Couldn’t load ${source === "learn" ? "LAM Research" : "Google Calendar"}, so this day can’t be shown.` : source === "learn"
    ? (learnState === "loading" ? "Loading LAM Research…" : learnState === "failed" ? "Couldn’t load LAM Research, so this day can’t be shown." : "No LAM Research lesson or study record on this day.")
    : (googleShown ? "Nothing on this day." : "Google Calendar isn’t connected, so no events are shown.");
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
  const shortLabel = view === "month" ? (sameYear ? MONTH_NAMES[Number(month.slice(5)) - 1] : `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`) : view === "day" ? formatShort(date)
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
  const [fit, setFit] = useState<{ rowH: number; lanes: number } | null>(null);
  useClientLayoutEffect(() => {
    if (view !== "month") return;
    const measure = () => {
      const el = monthRef.current;
      if (!el || document.documentElement.dataset.keyboard === "open") return;
      const css = getComputedStyle(el), num = (name: string, fallback: number) => parseFloat(css.getPropertyValue(name)) || fallback;
      const head = num("--cal-head", 28), lane = num("--cal-lane", 16), min = num("--cal-row-min", 72), gap = num("--cal-bottom", 8);
      const weekdays = (el.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
      const top = el.getBoundingClientRect().top + window.scrollY + weekdays;
      const tabs = document.querySelector<HTMLElement>(".v2-tabs");
      const floor = tabs && getComputedStyle(tabs).display !== "none" ? tabs.getBoundingClientRect().top : window.innerHeight;
      const rowH = Math.max(min, Math.floor((floor - gap - top) / grid.length));
      const next = { rowH, lanes: Math.max(1, Math.floor((rowH - head) / lane)) };
      setFit(prev => prev && prev.rowH === next.rowH && prev.lanes === next.lanes ? prev : next);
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
    swipe.current = touch && event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, dx: 0, active: false } : null;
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

  // Status line: when Google is connected and can add events, phones keep it out of the way (the month chooser shows the
  // sync time); anything that needs attention (read only, out of date, not connected, LAM loading) stays visible.
  const quietStatus = source === "personal" && connection.state === "connected" && Boolean(actions.createEvent) && !actions.createReason;
  const syncText = connection.lastSuccessAt ? `Synced ${hhmm(connection.lastSuccessAt)}` : "Not synced yet";

  // The detail: the event form, a selected item, or (desktop) the chosen day's summary. Phones show it in a bottom sheet.
  const showEditor = Boolean(editor && actions.renderEditor && source === "personal");
  const detail = <>
    {editor && actions.renderEditor && <div hidden={source !== "personal"}>{actions.renderEditor(editor, closeEditor, setEditorLocked)}</div>}
    {showEditor ? null : selected ? (
      <>
        <div className="v2-cal-detail-head">
          <p className="v2-meta" style={{ margin: 0, fontWeight: 700, color: selected.google ? "var(--v2-primary)" : undefined }}>{selected.google ? "Google Calendar" : selected.label}</p>
          <button type="button" className="v2-icon-btn" aria-label="Close details" onClick={closeDetail}><X size={18} aria-hidden="true" /></button>
        </div>
        {selected.google ? <GoogleDetail event={selected.google} date={selected.date} time={selected.time} canWrite={Boolean(actions.editEvent)} canDelete={Boolean(actions.deleteEvent)} reconnectAction={actions.editPermissionAction} onEdit={() => openEditor({ mode: "edit", date: selected.date, event: selected.google! })} onDelete={actions.renderDelete ? () => setDeleting({ event: selected.google!, date: selected.date }) : undefined} /> : selected.category === "learn" ? <LearnDetail item={selected} /> : (
          <>
            <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{selected.title}</h2>
            <p className="v2-text v2-num">{formatDay(selected.date)} · {selected.label}{selected.done ? " · done" : ""}</p>
            <Link href={selected.href} className="v2-btn" style={{ alignSelf: "flex-start" }}>Open where it’s saved</Link>
          </>
        )}
      </>
    ) : narrow ? null : (
      <DaySummary date={date} items={sourceState === "ready" ? dayItems : []} emptyText={emptyText} />
    )}
  </>;
  const sheetOpen = narrow && (showEditor || Boolean(selected));
  const paneKey = `${view}:${view === "month" ? month : view === "week" ? week[0] : date}`;

  return (
    <div className="v2-cal" data-view={view}>
      <div ref={topRef} className="v2-cal-top">
        <header className="v2-cal-head">
          <h1 className="v2-h1 v2-num v2-cal-title" aria-live="polite">
            <button type="button" className="v2-cal-title-btn" aria-expanded={monthsOpen} aria-controls="v2-cal-months" aria-label={`${rangeLabel}, choose a month`} onClick={() => setMonthsOpen(open => !open)}>
              <span className="v2-cal-title-text">{narrow ? shortLabel : rangeLabel}</span>{narrow && view === "month" && sameYear && <span className="v2-cal-title-text v2-cal-title-abbr">{MONTHS[Number(month.slice(5)) - 1]}</span>}<ChevronDown className="v2-cal-caret" size={18} aria-hidden="true" />
            </button>
          </h1>
          <div className="v2-cal-nav" role="group" aria-label="Move period">
            <button type="button" className="v2-btn v2-cal-icon" aria-label={view === "month" ? "Previous month" : view === "week" ? "Previous week" : "Previous day"} onClick={() => step(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
            <button type="button" className="v2-btn v2-cal-today" onClick={() => go(todayIso, todayIso > date ? 1 : todayIso < date ? -1 : 0)} aria-current={date === todayIso ? "date" : undefined}>Today</button>
            <button type="button" className="v2-btn v2-cal-icon" aria-label={view === "month" ? "Next month" : view === "week" ? "Next week" : "Next day"} onClick={() => step(1)}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
          <div className="v2-cal-seg" role="group" aria-label="View">
            {(["month", "week", "day"] as const).map(key => <button key={key} type="button" aria-pressed={view === key} onClick={() => switchView(key)}>{{ month: "Month", week: "Week", day: "Day" }[key]}</button>)}
          </div>
          {source === "personal" && <button type="button" className="v2-btn v2-btn-soft v2-cal-add" aria-label="Add event" onClick={() => openEditor({ mode: "new", date })} aria-describedby={actions.createEvent ? undefined : pendingId}><Plus size={18} aria-hidden="true" /><span className="v2-cal-add-label">Event</span></button>}
        </header>

        <div id="v2-cal-months" className="v2-cal-months" data-open={monthsOpen || undefined} inert={!monthsOpen}>
          <div className="v2-cal-months-inner">
            <div ref={chipsRef} className="v2-cal-months-scroll" role="group" aria-label="Choose a month">
              {chooserMonths.map((ym, k) => <Fragment key={ym}>
                {(k === 0 || ym.endsWith("-01")) && <span className="v2-cal-year v2-num" aria-hidden="true">{ym.slice(0, 4)}</span>}
                <button type="button" className="v2-cal-month-chip" aria-pressed={ym === month} aria-label={formatMonth(`${ym}-01`)} data-today={ym === todayIso.slice(0, 7) || undefined} onClick={() => jumpToMonth(ym)}>{MONTHS[Number(ym.slice(5)) - 1]}</button>
              </Fragment>)}
            </div>
            {source === "personal" && googleShown && <p className="v2-meta v2-num v2-cal-months-sync">Google Calendar · {syncText}{connection.state === "cached" ? " · out of date" : ""}</p>}
          </div>
        </div>

        <div className="v2-cal-bar">
          <div className="v2-seg v2-cal-source" role="radiogroup" aria-label="Calendar source" onKeyDown={event => {
            const d = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0; if (!d) return;
            event.preventDefault(); const next = FILTERS[(FILTERS.indexOf(source) + d + FILTERS.length) % FILTERS.length]; pickSource(next);
            requestAnimationFrame(() => document.getElementById(`cal-src-${next}`)?.focus());
          }}>
            {FILTERS.map(key => <button key={key} id={`cal-src-${key}`} type="button" role="radio" className="v2-seg-btn" aria-checked={source === key} tabIndex={source === key ? 0 : -1} onClick={() => pickSource(key)}><span className={`v2-cal-dot v2-cal-dot-${key}`} aria-hidden="true" />{CATEGORY_LABEL[key][0]}<span className="v2-cal-src-long">{CATEGORY_LABEL[key][1]}</span></button>)}
          </div>
          {source === "learn" ? <p className="v2-cal-status" role="note"><span className="v2-meta">{learnState === "loading" ? "Loading LAM Research…" : learnState === "failed" ? <>Couldn’t load LAM Research. {onRetryLearn && <button type="button" className="v2-link-btn" onClick={onRetryLearn}>Try again</button>}</> : <>Lessons on their class date and your study records, from LAM Onboarding.{learnUnlinked > 0 && <> {learnUnlinked} {learnUnlinked === 1 ? "lesson has" : "lessons have"} no class date yet — <Link href="/projects?module=lam&pt=learning" className="v2-inline-target">see them in LAM Onboarding</Link>.</>}</>}</span></p> :
          <p id={pendingId} className="v2-cal-status" role="note" data-quiet={quietStatus || undefined}>
            {googleShown && connection.state !== "configured" ? <><StatusBadge tone={actions.createEvent ? "done" : "unverified"}>{actions.createEvent ? "Connected · can add events" : "Connected · read only"}</StatusBadge><span className="v2-meta v2-num">{syncText}{connection.state === "cached" ? " · out of date" : ""}{actions.createReason ? <> · <Link href="/settings#gcal-h" className="v2-inline-target">Manage access</Link></> : ""}</span></>
              : <><StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge><span className="v2-meta">{connection.state === "not_connected" ? (connection.configured === false ? "Google Calendar isn’t set up on the server." : "Google isn’t connected. LAM Research dates still show.") : connection.state === "error" ? "Saving is blocked." : "Not synced yet."} <Link href="/settings#gcal-h" className="v2-inline-target">Settings</Link></span></>}
          </p>}
        </div>
      </div>
      {loadFailed && source === "learn" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load learning dates. Your records are safe; refresh in a moment.</p>}

      <div className="v2-cal-body">
        <section className="v2-panel v2-cal-main" aria-label={`${rangeLabel} ${view} view`} onTouchStart={onSwipeStart} onTouchMove={onSwipeMove} onTouchEnd={onSwipeEnd} onTouchCancel={() => { swipe.current = null; resetPane(true); }}>
          {/* The month as a quiet watermark behind the grid ("Oct."); decorative, the heading already names it. Keyed by month so a
              new month fades in. */}
          {view === "month" && <span key={month} className="v2-cal-watermark" aria-hidden="true">{monthAbbr(date)}</span>}
          <div ref={paneRef} key={paneKey} className="v2-cal-pane" data-dir={motionDir === 1 ? "next" : motionDir === -1 ? "prev" : undefined}>
          {view === "month" && (
            <div ref={monthRef} className="v2-cal-month" role="grid" aria-label={formatMonth(date)} onKeyDown={onMonthKey} data-fill={fit ? "" : undefined}
              style={fit ? { "--cal-row-h": `${fit.rowH}px` } as CSSProperties : undefined}>
              <div role="row" className="v2-cal-month-row v2-cal-wd">{WD.map(name => <span key={name} role="columnheader">{name}</span>)}</div>
              {grid.map((weekRow, r) => (
                <div key={weekRow[0]} role="row" className="v2-cal-month-row">
                  {weekRow.map((iso, c) => {
                    const cellItems = byDate.get(iso) ?? [];
                    const inMonth = iso.slice(0, 7) === month;
                    const cellLanes = lanes[r][c];
                    // Every lane fits, or all but one and a "+N" for the rest.
                    const shown = cellLanes.length <= laneCount ? cellLanes : cellLanes.slice(0, Math.max(0, laneCount - 1));
                    const more = cellLanes.length - shown.length > 0 ? cellLanes.slice(shown.length).filter(Boolean).length : 0;
                    return (
                      <button key={iso} type="button" role="gridcell" data-date={iso} tabIndex={iso === date ? 0 : -1} aria-selected={iso === date} aria-current={iso === todayIso ? "date" : undefined}
                        aria-label={`${formatDay(iso)}${cellItems.length ? ` · ${cellItems.length} ${cellItems.length === 1 ? "item" : "items"}: ${cellItems.map(i => i.title).join(", ")}` : ""}`} className="v2-cal-cell" data-out={!inMonth || undefined} data-weekend={c >= 5 || undefined}
                        onClick={() => { select(iso); switchView("day"); }}>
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
                    <button key={iso} type="button" aria-pressed={iso === date} aria-current={iso === todayIso ? "date" : undefined} aria-label={`${formatDay(iso)}${dayItems.length ? ` · ${dayItems.length} ${dayItems.length === 1 ? "item" : "items"}: ${dayItems.map(i => i.title).join(", ")}` : ""}`} onClick={() => select(iso)} className="v2-cal-strip-day">
                      <span>{WD[weekdayIndex(iso)]}</span><b className="v2-num">{Number(iso.slice(8))}</b><span className="v2-cal-strip-dot" data-has={dayItems.length > 0 || undefined} aria-hidden="true" />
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
      {sheetOpen && <CalendarSheet label={showEditor ? (editor?.mode === "edit" ? "Edit event" : "Add event") : "Selected item"} locked={showEditor && editorLocked} onClose={showEditor ? closeEditor : closeDetail}>{detail}</CalendarSheet>}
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
/** All-day first (app dates, then Google all-day), then timed events by start. */
function sortDay(items: AppDateItem[]) {
  return [...items].sort((a, b) => Number(isAllDay(b)) - Number(isAllDay(a)) || (a.google?.start ?? "").localeCompare(b.google?.start ?? "") || a.title.localeCompare(b.title, "ko"));
}

function DayList({ items, date, selectedId, onSelect, emptyText = "Nothing on this day." }: { items: AppDateItem[]; date: string; selectedId: string | null; onSelect: (id: string) => void; googleShown?: boolean; emptyText?: string }) {
  const allDay = sortDay(items.filter(isAllDay)), timed = sortDay(items.filter(item => !isAllDay(item)));
  const row = (item: AppDateItem, time: string | null) => (
    <li key={item.id}>
      <button type="button" data-item-id={item.id} className="v2-cal-day-row" aria-pressed={item.id === selectedId} onClick={() => onSelect(item.id)}>
        {time !== null && <b className="v2-cal-day-time v2-num">{time}</b>}
        <span className={`v2-cal-day-box v2-cal-item-${item.category}`} data-google={item.kind === "google" || undefined} data-deadline={item.deadline || undefined}>
          <span className="v2-cal-item-title">{item.title}</span>
          {item.kind !== "google" && <span className="v2-meta">{item.kind === "lesson" ? `Lesson${item.lesson?.supplement ? " · supplement" : ""}${item.lesson?.studiedOn.length ? " · studied" : ""}` : item.kind === "lam_review" ? `Revisit${item.material ? "" : " · materials not linked"}` : item.label}{item.done ? " · done" : ""}</span>}
        </span>
      </button>
    </li>
  );
  return (
    <div className="v2-cal-day">
      <h2 className="v2-section-label">{formatDay(date)}</h2>
      {items.length === 0 ? <p className="v2-empty">{emptyText}</p> : <>
        {allDay.length > 0 && <div className="v2-cal-group"><p className="v2-cal-group-label">All day</p><ul className="v2-cal-day-list">{allDay.map(item => row(item, null))}</ul></div>}
        {timed.length > 0 && <div className="v2-cal-group">{allDay.length > 0 && <p className="v2-cal-group-label">Timed</p>}<ul className="v2-cal-day-list">{timed.map(item => row(item, item.time?.split("–")[0] ?? ""))}</ul></div>}
      </>}
    </div>
  );
}

// English dates (UX-10). Event times stay in Asia/Seoul; app dates are calendar dates (no time zone shift).
const hhmm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const fmt = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(new Date(`${iso}T00:00:00Z`));
function formatMonth(iso: string) { return fmt(iso, { year: "numeric", month: "long" }); }
/** "Oct."-style abbreviation for the month watermark; May has nothing to shorten. */
function monthAbbr(iso: string) { const m = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.", "Sep.", "Oct.", "Nov.", "Dec."]; return m[Number(iso.slice(5, 7)) - 1]; }
function formatDay(iso: string) { return fmt(iso, { weekday: "short", month: "short", day: "numeric" }); }
function formatShort(iso: string) { return fmt(iso, { month: "short", day: "numeric" }); }

function GoogleDetail({ event, date, time, canWrite, canDelete, reconnectAction, onEdit, onDelete }: { event: GoogleEvent; date: string; time?: string; canWrite: boolean; canDelete: boolean; reconnectAction?: {href:string;label:string}; onEdit: () => void; onDelete?: () => void }) {
  // Edit and delete share the event-level limits (organizer, recurring, guests); the connection may allow one and not the other.
  const blocked = !event.organizerSelf ? "You’re not the organizer, so this event is view-only." : event.recurring ? "Edit or delete recurring events in Google Calendar." : event.otherAttendeeCount > 0 ? "Edit or delete events with guests in Google Calendar." : null;
  const reason = blocked ?? (!canWrite ? "The current connection can’t save changes." : null);
  const deleteReason = blocked ?? (!canDelete ? "The current connection can’t delete events." : null);
  const note = reason ?? (onDelete ? deleteReason : null);
  return (
    <>
      <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{event.title || "(No title)"}</h2>
      <p className="v2-text v2-num">{formatDay(date)} · {time}</p>
      {event.location && <p className="v2-meta" style={{ margin: 0 }}>{event.location}</p>}
      {event.description && <p className="v2-body v2-plain">{event.description}</p>}
      <div className="v2-cal-actions">
        <button type="button" className="v2-btn" onClick={onEdit} disabled={Boolean(reason)} aria-describedby={reason ? "gcal-edit-reason" : undefined}><Pencil size={15} aria-hidden="true" />Edit</button>
        {onDelete && <button type="button" className="v2-btn v2-cal-delete" onClick={onDelete} disabled={Boolean(deleteReason)} aria-describedby={deleteReason ? "gcal-edit-reason" : undefined}><Trash2 size={15} aria-hidden="true" />Delete</button>}
        {event.htmlLink && <a href={event.htmlLink} className="v2-btn" target="_blank" rel="noopener noreferrer" aria-label="Open in Google Calendar (new tab)"><ExternalLink size={15} aria-hidden="true" />Google</a>}
      </div>
      {note && <p id="gcal-edit-reason" className="v2-meta" style={{ margin: 0 }}>{note} {!blocked && (!canWrite || !canDelete) && reconnectAction && <a className="v2-btn v2-btn-soft" href={reconnectAction.href} target="_blank" rel="noopener noreferrer">{reconnectAction.label}</a>}</p>}
      <details className="v2-details">
        <summary>Details</summary>
        <dl className="v2-cal-facts">
          <div><dt>Guests</dt><dd>{event.otherAttendeeCount ? event.otherAttendeeCount : "None"}</dd></div>
          <div><dt>Time zone</dt><dd>Asia/Seoul (KST)</dd></div>
          <div><dt>Calendar</dt><dd>{event.calendarId && event.calendarId !== "primary" ? event.calendarId : "Primary"}{event.source === "local_fixture" ? " · sample" : ""}</dd></div>
          <div><dt>Note</dt><dd>Deleting asks you to confirm first and removes the event from Google Calendar. Inviting guests and notifications aren’t done from this site.</dd></div>
        </dl>
      </details>
    </>
  );
}

/** The chosen date with no item selected: what the day holds, or plainly that it holds nothing. */
/**
 * Study record status for a LAM Research item (UX-11). Planned and done are told apart from real data only: a lesson is
 * "Studied" when a saved study record has the same Day, "Scheduled" when its lesson date is still ahead, otherwise "No study
 * record yet". A revisit comes from a saved record; revisits are not marked done in this app, so none is claimed. Records can
 * be written and edited from the same saved ledger in LAM Onboarding.
 */
function StudyRecord({ item, material }: { item: AppDateItem; material: Material | null }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  const lesson = item.lesson;
  const [tone, label]: [BadgeTone, string] = lesson
    ? (lesson.studiedOn.length ? ["done", "Studied"] : item.date > today ? ["neutral", "Scheduled"] : ["unverified", "No study record yet"])
    : [item.date > today ? "neutral" : "deadline", item.date > today ? "Revisit planned" : item.date === today ? "Revisit today" : "Revisit date passed"];
  const logHref = material ? `${material.href}${material.href.includes("?") ? "&" : "?"}log=1#lesson-log` : null;
  return <section className="v2-cal-material v2-cal-record" aria-labelledby={`rec-${item.id}`}>
    <div className="v2-home-sec-head"><h3 id={`rec-${item.id}`} className="v2-section-label">Study record</h3><StatusBadge tone={tone}>{label}</StatusBadge></div>
    <p className="v2-meta" style={{ margin: 0 }}>{lesson
      ? (lesson.studiedOn.length ? `Saved for ${lesson.studiedOn.map(formatShort).join(", ")}.` : "No record is saved for this lesson’s Day.")
      : "From your saved study record (revisit date)."}</p>
    <div className="v2-cal-actions">
      {(material || item.kind === "lam_review") && <Link href={material?.href ?? `/projects?module=lam&pt=learning&entry=${encodeURIComponent(item.id.slice(4))}`} className="v2-btn v2-btn-ghost">View or edit records</Link>}
      {logHref && lesson && <Link href={logHref} className="v2-btn" onClick={() => { try { sessionStorage.setItem(LESSON_FROM_CALENDAR, window.location.href); } catch { /* ignore */ } }}>Log a session</Link>}
      <Link href="/projects?module=lam&pt=learning" className="v2-btn v2-btn-ghost">Open LAM Onboarding</Link>
    </div>
  </section>;
}

function DaySummary({ date, items, emptyText = "Nothing on this day." }: { date: string; items: AppDateItem[]; emptyText?: string }) {
  const google = items.filter(i => i.kind === "google").length, learn = items.filter(i => i.category === "learn").length;
  return <div className="v2-cal-daysum">
    <h2 className="v2-h2 v2-num">{formatDay(date)}</h2>
    {items.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>{emptyText}</p>
      : <p className="v2-meta" style={{ margin: 0 }}>{[google ? `Google ${google}` : null, learn ? `LAM Research ${learn}` : null].filter(Boolean).join(" · ")} · Tap an item to see its material and links.</p>}
  </div>;
}

/**
 * LAM Research item (a class on its lesson date, or a revisit date from a study record). Hierarchy: date → title →
 * linked material → open → study record.
 * The saved lesson opens in the app (primary); Gmail is a secondary link. No material is a distinct state, not an empty day.
 */
function LearnDetail({ item }: { item: AppDateItem }) {
  const lesson = item.lesson, material = item.material ?? null;
  return (
    <>
      <p className="v2-cal-when v2-num"><b>{formatDay(item.date)}</b><span className="v2-meta">{lesson ? `Lesson date${lesson.day !== null ? ` · Day ${lesson.day}` : ""}${lesson.supplement ? " · supplement mail" : ""}` : "Revisit date"}</span></p>
      <h2 className="v2-h2" style={{ fontSize: 20, lineHeight: "28px" }}>{lesson ? lesson.topic : item.title}</h2>
      <section className="v2-cal-material" aria-labelledby={`mat-${item.id}`}>
        <h3 id={`mat-${item.id}`} className="v2-section-label">Linked material</h3>
        {material ? <>
          <p className="v2-cal-material-title"><BookOpen size={16} aria-hidden="true" /><span className="v2-break-any">{material.title}</span></p>
          {material.diary && <p className="v2-meta" style={{ margin: 0 }}>Learning section{material.diary.heading ? ` “${material.diary.heading}”` : ""} of a morning diary mail{material.diary.fullMailUrl ? "; Gmail opens the full mail" : ""}.</p>}
          {material.receivedOn && <p className="v2-meta v2-num" style={{ margin: 0 }}>Mail received {formatShort(material.receivedOn)}</p>}
          <div className="v2-cal-actions">
            <Link href={material.href} className="v2-btn v2-btn-primary" onClick={() => { try { sessionStorage.setItem(LESSON_FROM_CALENDAR, window.location.href); } catch { /* ignore */ } }}>Open material</Link>
            {material.original ? <a href={material.original} className="v2-btn v2-btn-ghost" target="_blank" rel="noopener noreferrer" aria-label="Open the lesson mail in Gmail (new tab)"><ExternalLink size={15} aria-hidden="true" />Gmail</a>
              : <span className="v2-meta">No mail link</span>}
          </div>
        </> : <p className="v2-empty" style={{ padding: 12 }}>Materials not linked to this date.{item.kind === "lam_review" ? " Once the lesson with the same Day is saved, it opens here." : ""}</p>}
      </section>
      {lesson && <dl className="v2-lam-facts v2-num">
        <div><dt>Lesson</dt><dd>{formatShort(item.date)}</dd></div>
        <div><dt>Mail received</dt><dd>{lesson.receivedOn ? formatShort(lesson.receivedOn) : "—"}</dd></div>
        <div><dt>Studied</dt><dd>{lesson.studiedOn.length ? lesson.studiedOn.map(formatShort).join(", ") : "Not yet"}</dd></div>
      </dl>}
      {material?.id && <ReadLesson key={material.id} lessonId={material.id} />}
      <StudyRecord item={item} material={material} />
    </>
  );
}

/**
 * The full lesson, on demand (UX-12): the same LessonContent as LAM Onboarding › 학습 (same API, parser and blocks), mounted
 * only when opened so browsing dates never downloads every lesson body.
 */
function ReadLesson({ lessonId }: { lessonId: string }) {
  const [open, setOpen] = useState(false);
  return <details className="v2-details v2-cal-lesson" onToggle={e => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
    <summary>Read the lesson</summary>
    {open && <div className="v2-cal-lesson-body"><LessonContent key={lessonId} lessonId={lessonId} /></div>}
  </details>;
}
