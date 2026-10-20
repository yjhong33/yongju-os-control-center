"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import CalendarView, { type AppDateItem, type CalendarActions, type CalendarConnection, type GoogleEvent, type Shown } from "./calendar-view";
import EventEditor from "./event-editor";
import { createPermission, type CalendarStatus } from "./create-permission";
import { CALENDAR_STATE, addDays, createCalendarHttpSource, monthGrid } from "@/lib/integrations/calendar.mjs";
import { buildLessonIndex } from "@/lib/lam/lesson-parse.mjs";

type StudyRecord = { id: string; dayNumber: number | null; studyDate: string };
type Props = { todayIso: string; initialDate?: string; initialView?: "month" | "week" | "day"; initialEventId?: string; initialShow?: Shown[]; items: AppDateItem[]; studyRecords?: StudyRecord[]; loadFailed?: boolean };
type LibraryRow = { id: string; kind: string; title: string; receivedOn: string; lessonDate?: string | null; dayNumber?: number | null; gmailRelation?: string | null; topic: string | null };
type Lesson = LibraryRow & { lessonDate: string | null; day: number | null; topic: string | null; relation: string; records: StudyRecord[] };

/**
 * Lam classes from the same saved materials (GET /api/library, learning sheets) and the same buildLessonIndex as the Lam
 * project's 학습 tab, so Day·topic and dates match. A class is placed only on its stated 수업 날짜 — never on the arrival or
 * study date — and opens the real lesson detail in the Lam project.
 */
function lessonItems(rows: LibraryRow[], records: StudyRecord[]): AppDateItem[] {
  const lessons = buildLessonIndex(rows.filter(row => row.kind === "learning_sheet"), records) as Lesson[];
  return lessons.filter(l => l.lessonDate && /^\d{4}-\d{2}-\d{2}$/.test(l.lessonDate)).map(l => {
    const topic = l.topic ?? l.title;
    return { id: `lesson-${l.id}`, date: l.lessonDate!, title: `${l.day !== null ? `Day ${l.day} · ` : ""}${topic}`, kind: "lesson", category: "learn", label: "Lam 학습", source: "수업 날짜", href: `/projects?module=lam&pt=learning&lesson=${encodeURIComponent(l.id)}&from=calendar`, done: false, deadline: false,
      lesson: { day: l.day, topic, receivedOn: l.receivedOn ?? null, studiedOn: l.records.map(r => r.studyDate), supplement: l.relation === "supplement" } };
  });
}
const KST = (iso: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).replace(" ", "T");

function toItem(e: GoogleEvent): AppDateItem {
  const date = e.allDay ? e.start : KST(e.start).slice(0, 10);
  const end = e.allDay ? "" : KST(e.end);
  // An end on another day (e.g. 00:00 → next day 00:00) keeps its date so it never reads as "00:00–00:00".
  const time = e.allDay ? "종일" : `${KST(e.start).slice(11, 16)}–${end.slice(0, 10) === date ? "" : `${Number(end.slice(5, 7))}/${Number(end.slice(8, 10))} `}${end.slice(11, 16)}`;
  return { id: `g-${e.eventId}`, date, title: e.title || "(제목 없음)", kind: "google", category: "personal", label: "Google 일정", source: "Google Calendar", href: e.htmlLink ?? "/calendar", done: false, deadline: false, time, google: e };
}

/** /calendar on the confirmed Calendar API: status → cached events for the visible month → create/edit when canWrite. */
export default function CalendarLive(props: Props) {
  const source = useMemo(() => createCalendarHttpSource(), []);
  const [connection, setConnection] = useState<CalendarConnection>({ state: "not_connected", canWrite: false, lastSuccessAt: null, configured: false });
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [google, setGoogle] = useState<AppDateItem[]>([]);
  const [lessons, setLessons] = useState<AppDateItem[]>([]);
  const [month, setMonth] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const refresh = () => setReload(n => n + 1);
    window.addEventListener('yongju-calendar-refresh', refresh);
    window.addEventListener('yongju-gmail-refresh', refresh);
    return () => { window.removeEventListener('yongju-calendar-refresh', refresh); window.removeEventListener('yongju-gmail-refresh', refresh); };
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/library", { cache: "no-store", credentials: "same-origin" }).then(async response => {
      const data = await response.json().catch(() => null) as { items?: LibraryRow[] } | null;
      if (alive && response.ok && data) setLessons(lessonItems(data.items ?? [], props.studyRecords ?? []));
    }).catch(() => { /* Keep the last loaded Lam lesson dates. */ });
    return () => { alive = false; };
  }, [reload, props.studyRecords]);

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
    source.events(grid[0][0], addDays(grid.at(-1)![6], 1)).then((res: { events: GoogleEvent[] }) => { if (alive) setGoogle((res.events ?? []).map(toItem)); }, () => { if (alive) setGoogle([]); });
    return () => { alive = false; };
  }, [source, connected, month, reload]);

  const onMonthChange = useCallback((iso: string) => setMonth(iso), []);
  // Creating needs the server's create permission; editing an existing event still needs full write access (canWrite).
  const permission = createPermission(status);
  const actions: CalendarActions = {
    onMonthChange,
    createReason: status && connected ? permission.reason : null,
    ...(permission.canCreate ? { createEvent: true as const } : {}),
    ...(permission.canEdit ? { editEvent: true as const } : {}),
    ...(permission.canCreate || permission.canEdit ? {
      renderEditor: (editor, close) => <EventEditor key={editor.mode === "edit" ? editor.event.eventId : `new-${editor.date}`} editor={editor} source={source} onSaved={() => setReload(n => n + 1)} onClose={close} />,
    } : {}),
  };
  return <CalendarView {...props} items={[...lessons, ...props.items, ...google]} connection={connection} actions={actions} />;
}
