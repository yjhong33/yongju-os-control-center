"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CalendarView, { ALL_DAY, type AppDateItem, type CalendarActions, type CalendarConnection, type GoogleEvent } from "./calendar-view";
import EventEditor from "./event-editor";
import HomeEventActions from "./home-event-actions";
import "./home-event-actions.css";
import { createPermission, type CalendarStatus } from "./create-permission";
import { CALENDAR_STATE, LOCAL_CALENDAR, addDays, createCalendarHttpSource, createLocalCalendarSource, googleEventKey, monthGrid } from "@/lib/integrations/calendar.mjs";
import { usePrefs, useT } from "../settings/preferences";

type Props = { todayIso: string; initialDate?: string; initialView?: "month" | "week" | "day"; initialEventId?: string; initialCalendarId?: string; initialNew?: boolean };
/** A month opened here is synced again only after this long (same cadence as the background sync). */
const MONTH_SYNC_MS = 5 * 60 * 1000;

const KST = (iso: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).replace(" ", "T");

function toItem(e: GoogleEvent): AppDateItem {
  const date = e.allDay ? e.start : KST(e.start).slice(0, 10);
  const end = e.allDay ? "" : KST(e.end);
  // An end on another day (e.g. 00:00 → next day 00:00) keeps its date so it never reads as "00:00–00:00".
  const time = e.allDay ? ALL_DAY : `${KST(e.start).slice(11, 16)}–${end.slice(0, 10) === date ? "" : `${Number(end.slice(5, 7))}/${Number(end.slice(8, 10))} `}${end.slice(11, 16)}`;
  const local = e.calendarId === LOCAL_CALENDAR;
  return { id: googleEventKey(e.eventId,e.calendarId??"primary"), date, title: e.title || "(No title)", kind: "google", category: "personal", label: local ? "Calendar" : "Google Calendar", source: local ? "Calendar" : "Google Calendar", href: e.htmlLink ?? "/calendar", done: false, deadline: false, time, google: e };
}

/** /calendar on the confirmed Calendar API: status → cached events for the visible month → create/edit when canWrite. */
export default function CalendarLive(props: Props) {
  const sun = usePrefs().weekStart === "sun"; // the month grid read from Google matches the one shown
  const source = useMemo(() => createCalendarHttpSource(), []);
  // Events kept in the app (2026-11-28, user: "usable right away without Google Calendar"): always read, editable by anyone;
  // new events go here while Google isn't connected, and to Google once it is.
  const local = useMemo(() => createLocalCalendarSource(), []);
  const [localRead, setLocalRead] = useState<{ month: string | null; items: AppDateItem[] }>({ month: null, items: [] });
  const [connection, setConnection] = useState<CalendarConnection>({ state: "not_connected", canWrite: false, lastSuccessAt: null, configured: false });
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [eventRead,setEventRead]=useState<{month:string|null;items:AppDateItem[];error:boolean}>({month:null,items:[],error:false});
  const [month, setMonth] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const refresh = () => setReload(n => n + 1);
    window.addEventListener('focus', refresh); window.addEventListener('yongju-calendar-refresh', refresh);
    window.addEventListener('yongju-gmail-refresh', refresh);
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('yongju-calendar-refresh', refresh); window.removeEventListener('yongju-gmail-refresh', refresh); };
  }, []);



  useEffect(() => {
    let alive = true;
    source.status().then((s: CalendarStatus) => {
      if (!alive) return;
      setStatus(s);
      setConnection({ state: (s.state in CALENDAR_STATE ? s.state : "error") as CalendarConnection["state"], canWrite: Boolean(s.canWrite), lastSuccessAt: s.lastSuccessAt ?? null, configured: Boolean(s.configured) });
    }, () => { if (alive) { setStatus({ state: "error" }); setConnection(c => ({ ...c, state: "error" })); } });
    return () => { alive = false; };
  }, [source, reload]);

  const connected = connection.state === "connected" || connection.state === "cached";
  useEffect(() => {
    if (!connected || !month) return;
    let alive = true;
    const grid = monthGrid(month, sun);
    source.events(grid[0][0], addDays(grid.at(-1)![6], 1)).then((res: { events: GoogleEvent[] }) => { if (alive) setEventRead({month,items:(res.events??[]).map(toItem),error:false}); }, () => { if (alive) setEventRead({month,items:[],error:true}); });
    return () => { alive = false; };
  }, [source, connected, month, reload, sun]);

  useEffect(() => {
    if (!month) return;
    let alive = true;
    const grid = monthGrid(month, sun);
    local.events(grid[0][0], addDays(grid.at(-1)![6], 1)).then((res: { events: GoogleEvent[] }) => { if (alive) setLocalRead({ month, items: (res.events ?? []).map(toItem) }); },
      () => { if (alive) setLocalRead({ month, items: [] }); }); // not deployed yet / offline: Google events still show
    return () => { alive = false; };
  }, [local, month, reload, sun]);

  // Every month, not only the background window (2026-11-21): the background sync keeps today −7 … +60 days fresh, so
  // months outside it (earlier history, later plans) were never read from Google. Opening a month now syncs that month's
  // grid (≤ 42 days, POST /api/calendar/sync — the existing contract, primary calendar) and then shows it. Quick swipes
  // through months only sync where you stop; each month is synced at most once per 5 minutes in this tab.
  const syncedAt = useRef(new Map<string, number>());
  const [monthSync, setMonthSync] = useState<{ month: string; phase: "syncing" | "failed" } | null>(null);
  const [syncRetry, setSyncRetry] = useState(0);
  useEffect(() => {
    if (!connected || !month) return;
    const grid = monthGrid(month, sun), from = grid[0][0], to = addDays(grid.at(-1)![6], 1), key = `${from}/${to}`;
    const last = syncedAt.current.get(key);
    if (last && Date.now() - last < MONTH_SYNC_MS) return;
    let alive = true;
    const timer = setTimeout(() => {
      syncedAt.current.set(key, Date.now());
      setMonthSync({ month, phase: "syncing" });
      source.sync(from, to).then(() => { if (alive) { setMonthSync(null); setReload(n => n + 1); } },
        () => { syncedAt.current.delete(key); if (alive) setMonthSync({ month, phase: "failed" }); });
    }, 350);
    return () => { alive = false; clearTimeout(timer); };
  }, [source, connected, month, syncRetry, sun]);

  const onMonthChange = useCallback((iso: string) => setMonth(iso), []);
  // Manual create/edit capabilities come from the server; legacy canWrite stays false in manual mode.
  const t = useT();
  const permission = createPermission(status, t);
  // UX-09: "+ 일정" always opens the form; the form itself says whether it can save (permission / read-only), so the user
  // sees the fields and the reason instead of a dead button. Nothing is shown as saved unless the server re-read it.
  // Which store an editor saves to: an app event stays in the app; a new one goes to Google only while Google can take it.
  const toLocal = (editor: { mode: "new" } | { mode: "edit"; event: GoogleEvent }) => editor.mode === "edit" ? editor.event.calendarId === LOCAL_CALENDAR : !(connected && permission.canCreate);
  const actions: CalendarActions = {
    onMonthChange,
    createReason: null,
    createEvent: true as const,
    ...(permission.canEdit ? { editEvent: true as const } : permission.action ? {editPermissionAction:permission.action} : {}),
    // Delete (2026-11-21): the same confirmed, idempotent DELETE /api/calendar/events/:id flow as Home's event menu.
    ...(permission.canEdit && status?.canDelete === true ? { deleteEvent: true as const } : {}),
    renderDelete: (event, date, close, done) => <HomeEventActions key={event.eventId} event={event} mode="delete" day={date} source={event.calendarId === LOCAL_CALENDAR ? local : source} onSaved={() => { setReload(n => n + 1); done(); }} onClose={close} />,
    renderEditor: (editor, close, onLockChange) => toLocal(editor)
      ? <EventEditor key={editor.mode === "edit" ? editor.event.eventId : `new-${editor.date}`} editor={editor} source={local} onSaved={() => setReload(n => n + 1)} onClose={close} onLockChange={onLockChange} permission={{ canSave: true, reason: null, action: null }} />
      : <EventEditor key={editor.mode === "edit" ? editor.event.eventId : `new-${editor.date}`} editor={editor} source={source} onSaved={() => setReload(n => n + 1)} onClose={close} onLockChange={onLockChange}
      permission={{ canSelectCalendar: status?.canSelectCalendar, needsSelectionAuthorization: status?.needsCalendarSelectionAuthorization, canSave: editor.mode === "edit" ? permission.canEdit : permission.canCreate, reason: status === null ? "Checking Google Calendar…" : editor.mode === "edit" && !permission.canEdit ? permission.reason ?? "This connection can’t edit events." : permission.reason, action: permission.action }} />,
  };
  const google=eventRead.month===month?eventRead.items:[];
  const mine=localRead.month===month?localRead.items:[];
  // A Google error never hides the app's own events; only "loading" waits for both.
  const sourceState=status?.state==="error"&&!mine.length?"error":(!status||connected&&eventRead.month!==month||localRead.month!==month?"loading":connected&&eventRead.error&&!mine.length?"error":"ready");
  const syncing = monthSync?.month === month ? monthSync.phase : null;
  return <>{connected&&eventRead.month===month&&eventRead.error&&<p role="alert" className="v2-alert v2-alert-danger">{t("Couldn’t load Google Calendar events.", "Google 캘린더 일정을 불러오지 못했어요.")} <button type="button" className="v2-btn" onClick={()=>setReload(n=>n+1)}>{t("Try again", "다시 시도")}</button></p>}
    {syncing === "failed" && <p role="status" className="v2-alert">{t("Couldn’t update this month from Google; showing what was saved.", "이번 달을 Google에서 새로 받지 못해 저장된 일정을 보여 드려요.")} <button type="button" className="v2-btn" onClick={() => { syncedAt.current.clear(); setMonthSync(null); setSyncRetry(n => n + 1); }}>{t("Try again", "다시 시도")}</button></p>}
    <CalendarView {...props} sourceState={sourceState} syncing={syncing === "syncing"} items={[...google, ...mine]} connection={connection} actions={actions} /></>;
}
