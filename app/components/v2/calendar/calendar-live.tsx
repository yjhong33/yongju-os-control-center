"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { diarySection } from "../lam/lesson-source";
import CalendarView, { ALL_DAY, type AppDateItem, type CalendarActions, type CalendarConnection, type GoogleEvent, type Shown } from "./calendar-view";
import EventEditor from "./event-editor";
import HomeEventActions from "./home-event-actions";
import "./home-event-actions.css";
import { createPermission, type CalendarStatus } from "./create-permission";
import { CALENDAR_STATE, calendarSource, addDays, createCalendarHttpSource, googleEventKey, buildAppDateItems, monthGrid } from "@/lib/integrations/calendar.mjs";
import {usePrivateRead,PrivateReadState} from "../private-read";

type StudyRecord = { topic?:string;reviewDate?:string|null; id: string; dayNumber: number | null; studyDate: string };
type Props = { todayIso: string; initialDate?: string; initialView?: "month" | "week" | "day"; initialEventId?: string; initialCalendarId?: string; initialShow?: Shown[]; items: AppDateItem[]; studyRecords?: StudyRecord[]; loadFailed?: boolean };
type LibraryRow = { id: string; kind: string; title: string; receivedOn: string; summary?: unknown; section?: unknown; lessonDate?: string | null; dayNumber?: number | null; gmailRelation?: string | null; topic: string | null; sourceRef?: string | null; originalUrl?: string | null };
type Lesson = LibraryRow & { lessonDate: string | null; day: number | null; topic: string | null; relation: string; records: StudyRecord[] };

/**
 * Lam classes from the same saved materials (GET /api/library, learning sheets) and the same buildLessonIndex as the Lam
 * project's 학습 tab, so Day·topic and dates match. A class is placed only on its stated 수업 날짜 — never on the arrival or
 * study date — and opens the real lesson detail in the Lam project.
 */
const lessonHref = (id: string) => `/projects?module=lam&pt=learning&lesson=${encodeURIComponent(id)}&from=calendar`;
/** The material a Lam item opens: the saved lesson (in-app, primary) and its Gmail original when one is stored. */
const materialOf = (l: Lesson) => ({ id:l.id, title: l.title, diary: diarySection(l), href: lessonHref(l.id), original: (l.originalUrl ?? l.sourceRef) && /^https:\/\//.test((l.originalUrl ?? l.sourceRef)!) ? (l.originalUrl ?? l.sourceRef)! : null, receivedOn: l.receivedOn ?? null });
function lessonItems(lessons: Lesson[]): AppDateItem[] {
  return lessons.filter(l => l.lessonDate && /^\d{4}-\d{2}-\d{2}$/.test(l.lessonDate)).map(l => {
    const topic = l.topic ?? l.title;
    return { id: `lesson-${l.id}`, date: l.lessonDate!, title: `${l.day !== null ? `Day ${l.day} · ` : ""}${topic}`, kind: "lesson", category: "learn", label: "LAM Research", source: "Lesson date", href: lessonHref(l.id), done: false, deadline: false, material: materialOf(l),
      lesson: { day: l.day, topic, receivedOn: l.receivedOn ?? null, studiedOn: l.records.map(r => r.studyDate), supplement: l.relation === "supplement" } };
  });
}
const KST = (iso: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).replace(" ", "T");

function toItem(e: GoogleEvent): AppDateItem {
  const date = e.allDay ? e.start : KST(e.start).slice(0, 10);
  const end = e.allDay ? "" : KST(e.end);
  // An end on another day (e.g. 00:00 → next day 00:00) keeps its date so it never reads as "00:00–00:00".
  const time = e.allDay ? ALL_DAY : `${KST(e.start).slice(11, 16)}–${end.slice(0, 10) === date ? "" : `${Number(end.slice(5, 7))}/${Number(end.slice(8, 10))} `}${end.slice(11, 16)}`;
  return { id: googleEventKey(e.eventId,e.calendarId??"primary"), date, title: e.title || "(No title)", kind: "google", category: "personal", label: "Google Calendar", source: "Google Calendar", href: e.htmlLink ?? "/calendar", done: false, deadline: false, time, google: e };
}

/** /calendar on the confirmed Calendar API: status → cached events for the visible month → create/edit when canWrite. */
export default function CalendarLive(props: Props) {
  const [activeSource,setActiveSource]=useState<"google"|"lam">(calendarSource(props.initialShow));
  const learning=usePrivateRead<{entries:StudyRecord[];lessons:Lesson[];unlinked?:Lesson[];projectId:string|null}>("/api/lam-journal");
  const records=useMemo(()=>learning.data?.entries??props.studyRecords??[],[learning.data,props.studyRecords]);
  const source = useMemo(() => createCalendarHttpSource(), []);
  const [connection, setConnection] = useState<CalendarConnection>({ state: "not_connected", canWrite: false, lastSuccessAt: null, configured: false });
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [eventRead,setEventRead]=useState<{month:string|null;items:AppDateItem[];error:boolean}>({month:null,items:[],error:false});
  const lessons=useMemo(()=>learning.data?.lessons??[],[learning.data]);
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
    const grid = monthGrid(month);
    source.events(grid[0][0], addDays(grid.at(-1)![6], 1)).then((res: { events: GoogleEvent[] }) => { if (alive) setEventRead({month,items:(res.events??[]).map(toItem),error:false}); }, () => { if (alive) setEventRead({month,items:[],error:true}); });
    return () => { alive = false; };
  }, [source, connected, month, reload]);

  const onMonthChange = useCallback((iso: string) => setMonth(iso), []);
  // Manual create/edit capabilities come from the server; legacy canWrite stays false in manual mode.
  const permission = createPermission(status);
  // UX-09: "+ 일정" always opens the form; the form itself says whether it can save (permission / read-only), so the user
  // sees the fields and the reason instead of a dead button. Nothing is shown as saved unless the server re-read it.
  const actions: CalendarActions = {
    onMonthChange, onSourceChange:setActiveSource,
    createReason: status && connected ? permission.reason : null,
    ...(permission.canCreate ? { createEvent: true as const } : {}),
    ...(permission.canEdit ? { editEvent: true as const } : permission.action ? {editPermissionAction:permission.action} : {}),
    // Delete (2026-11-21): the same confirmed, idempotent DELETE /api/calendar/events/:id flow as Home's event menu.
    ...(permission.canEdit && status?.canDelete === true ? { deleteEvent: true as const } : {}),
    renderDelete: (event, date, close, done) => <HomeEventActions key={event.eventId} event={event} mode="delete" day={date} source={source} onSaved={() => { setReload(n => n + 1); done(); }} onClose={close} />,
    renderEditor: (editor, close, onLockChange) => <EventEditor key={editor.mode === "edit" ? editor.event.eventId : `new-${editor.date}`} editor={editor} source={source} onSaved={() => setReload(n => n + 1)} onClose={close} onLockChange={onLockChange}
      permission={{ canSelectCalendar: status?.canSelectCalendar, needsSelectionAuthorization: status?.needsCalendarSelectionAuthorization, canSave: editor.mode === "edit" ? permission.canEdit : permission.canCreate, reason: status === null ? "Checking Google Calendar…" : editor.mode === "edit" && !permission.canEdit ? permission.reason ?? "This connection can’t edit events." : permission.reason, action: permission.action }} />,
  };
  // Lam 복습 dates (from study records) open the lesson with the same Day when there is one; otherwise "자료 미연결".
  const learnItems = useMemo(() => {
    const dayOf = new Map(records.map(r => [`lam-${r.id}`, r.dayNumber]));
    const byDay = new Map<number, Lesson>();
    for (const l of lessons) if (l.day !== null && (!byDay.has(l.day) || l.relation !== "supplement")) byDay.set(l.day, l);
    const appItems=learning.data?buildAppDateItems({goals:[],lamEntries:learning.data.entries.map(e=>({...e,topic:e.topic??"",reviewDate:e.reviewDate??null}))}):props.items;
    return (appItems as AppDateItem[]).map((item) => {
      if (item.kind !== "lam_review") return item;
      const day = dayOf.get(item.id) ?? null, lesson = day !== null ? byDay.get(day) : undefined;
      return { ...item, label: "LAM Research · revisit", material: lesson ? materialOf(lesson) : null };
    });
  }, [props.items, learning.data, records, lessons]);
  const google=eventRead.month===month?eventRead.items:[];
  const sourceState=activeSource==="lam"?(learning.loading?"loading":learning.error?"error":"ready"):status?.state==="error"?"error":(!status||connected&&eventRead.month!==month?"loading":connected&&eventRead.error?"error":"ready");
  return <>{activeSource==="lam"&&<PrivateReadState read={learning}/>} {activeSource==="google"&&connected&&eventRead.month===month&&eventRead.error&&<p role="alert" className="v2-alert v2-alert-danger">Couldn’t load Google Calendar events. <button type="button" className="v2-btn" onClick={()=>setReload(n=>n+1)}>Try again</button></p>}<CalendarView {...props} loadFailed={!learning.data&&props.loadFailed} learnState={learning.data?"ready":learning.error?"failed":"loading"} learnUnlinked={learning.data?.unlinked?.length??0} onRetryLearn={learning.retry} sourceState={sourceState} items={[...lessonItems(lessons.filter(l=>Boolean(l.lessonDate))), ...learnItems, ...google]} connection={connection} actions={actions} /></>;
}
