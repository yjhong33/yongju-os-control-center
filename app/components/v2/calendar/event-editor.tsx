"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { CalendarApiError, calendarCreatePayload, describeCalendarError, eventTimes, newEventId, addDays } from "@/lib/integrations/calendar.mjs";
import type { EditorState, GoogleEvent } from "./calendar-view";
import { notify } from "../notice";
import { useT } from "../settings/preferences";

type Source = ReturnType<typeof import("@/lib/integrations/calendar.mjs").createCalendarHttpSource>;
const seoul=(iso:string)=>new Date(iso).toLocaleString("sv-SE",{timeZone:"Asia/Seoul"}).replace(" ","T");
const timeOf = (iso: string) => (iso.includes("T") ? seoul(iso).slice(11, 16) : "09:00");
const dateOf = (iso: string) => (iso.includes("T")?seoul(iso):iso).slice(0, 10);

/**
 * Google 일정 생성·수정 (primary, 주최자 본인·참석자 없음·비반복만). Saves only on [저장]; sendUpdates is always none.
 * opId/eventId are created once per form and reused on retry; calendar_unknown → verify only, never resend.
 * After the server re-reads the saved event, the form closes and a notice says so (2026-11-25, user: every window with a
 * Save button closes on a successful save; `closeOnSave={false}` keeps it open).
 */
/** `permission`: whether this form may save (create needs canCreate, edit needs canWrite) and, if not, why — shown in the form. */
export default function EventEditor({ editor, source, onSaved, onClose, closeOnSave = true, onLockChange, permission = { canSave: true, reason: null, action: null } }: { editor: EditorState; source: Source; onSaved: () => void; onClose: () => void; closeOnSave?: boolean; onLockChange?: (locked:boolean)=>void; permission?: { canSave: boolean; reason: string | null; canSelectCalendar?: boolean; needsSelectionAuthorization?: boolean; action?: { href: string; label: string } | null } }) {
  const t = useT();
  const [original,setOriginal] = useState<GoogleEvent | null>(() => editor.mode === "edit" ? editor.event : null);
  const [form, setForm] = useState(() => ({
    title: original?.title ?? "", location: original?.location ?? "", description: original?.description ?? "",
    date: original ? dateOf(original.start) : editor.date, endDate: original ? (original.allDay?addDays(dateOf(original.end),-1):dateOf(original.end)) : editor.date, allDay: original?.allDay ?? false,
    startTime: original ? timeOf(original.start) : "09:00", endTime: original ? timeOf(original.end) : "10:00",
  }));
  type Target={id:string;title:string;canCreate:boolean};
  const [calendarId,setCalendarId]=useState(original?.calendarId??"primary");
  const [targets,setTargets]=useState<{items:Target[];loading:boolean;error:boolean;selection:boolean}>({items:[],loading:true,error:false,selection:false});
  const [targetRetry,setTargetRetry]=useState(0);
  useEffect(()=>{
    if(!permission.canSelectCalendar)return;
    let alive=true;
    source.calendars().then((data:{items:Target[]})=>{if(!alive)return;setTargets({items:data.items,loading:false,error:false,selection:true});setCalendarId(cur=>!original&&cur==="primary"&&!data.items.some(c=>c.id===cur)?data.items.find(c=>c.canCreate)?.id??"":cur);},()=>{if(alive)setTargets({items:[],loading:false,error:true,selection:true});});
    return()=>{alive=false;};
  },[original,permission.canSelectCalendar,source,targetRetry]);
  const targetAllowed=permission.canSelectCalendar?targets.selection&&!targets.loading&&!targets.error&&targets.items.some(c=>c.id===calendarId&&c.canCreate):calendarId==="primary"||calendarId==="local"; // "local": an event kept in the app (2026-11-28)
  const [ids,setIds] = useState(() => ({ opId: crypto.randomUUID(), eventId: original?.eventId ?? newEventId() }));
  const [state, setState] = useState<{ phase: "idle" | "saving" | "unknown" | "verifying"; message?: string; error?: boolean }>({ phase: "idle" });
  const set = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));
  const titleId = useId();
  // UX-16: for a new event, choosing a start time moves the end to one hour later (the next day after 23:00, when the event
  // ended on its start day). Editing an existing event never moves its end, and a later manual End stays until Start changes.
  const setStart = (startTime: string) => setForm(f => {
    if (original || !/^\d{2}:\d{2}$/.test(startTime)) return { ...f, startTime };
    const minutes = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3)) + 60;
    const endTime = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    const next = addDays(f.date, 1), wrapped = f.endDate === next && f.endTime <= f.startTime; // an earlier overnight hour
    const endDate = minutes >= 1440 ? (f.endDate === f.date ? next : f.endDate) : wrapped ? f.date : f.endDate;
    return { ...f, startTime, endTime, endDate };
  });
  const invalid = !form.title.trim() ? t("Enter a title.", "제목을 입력해 주세요.") : form.endDate<form.date ? t("The end date must not be before the start.", "끝나는 날이 시작보다 빠를 수 없어요.") : !form.allDay && form.endDate===form.date && form.endTime <= form.startTime ? t("The end time must be after the start.", "끝나는 시간은 시작보다 늦어야 해요.") : null;

  const advanceEdit = (result: unknown) => {
    if (!original) return true;
    const event=result && typeof result==="object" ? (result as {event?:GoogleEvent}).event : null;
    if (!event || event.eventId!==original.eventId || typeof event.etag!=="string" || !event.etag) {
      setState({phase:"unknown",message:t("The saved version could not be loaded. Check the result before editing again.", "저장된 내용을 불러오지 못했어요. 결과를 확인한 뒤 다시 편집해 주세요."),error:true});
      return false;
    }
    setOriginal(event);
    setIds({opId:crypto.randomUUID(),eventId:event.eventId});
    return true;
  };

  const save = () => {
    if (!permission.canSave || !targetAllowed || state.phase === "saving" || state.phase === "unknown") return;
    if (invalid) { setState({ phase: "idle", message: invalid, error: true }); return; }
    setState({ phase: "saving" });
    const times = eventTimes(form);
    let request: Promise<unknown>;
    if (!original) {
      request = source.create(calendarCreatePayload({ opId: ids.opId, eventId: ids.eventId, calendarId, title: form.title.trim(), description: form.description, location: form.location, ...times }));
    } else {
      const changes: Record<string, unknown> = {};
      if (form.title !== original.title && form.title.trim() !== original.title) changes.title = form.title.trim();
      if (form.description !== original.description) changes.description = form.description;
      if (form.location !== original.location) changes.location = form.location;
      const datesChanged=form.date!==dateOf(original.start) || form.endDate!==(original.allDay?addDays(dateOf(original.end),-1):dateOf(original.end));
      const clocksChanged=!form.allDay && (form.startTime!==timeOf(original.start) || form.endTime!==timeOf(original.end));
      // Preserve source seconds/zone exactly for title-only edits; minute inputs must not silently rewrite untouched timestamps.
      if (datesChanged || clocksChanged || times.allDay !== original.allDay) Object.assign(changes, times);
      if (!Object.keys(changes).length) { if (closeOnSave) { onClose(); return; } setState({ phase: "idle", message: t("Nothing changed.", "바뀐 내용이 없어요.") }); return; }
      request = source.update(original.eventId, { calendarId, opId: ids.opId, etag: original.etag, changes });
    }
    request.then(result => {
      if(!advanceEdit(result)) return;
      onSaved();
      if (closeOnSave) { notify(t(`${original ? "Updated" : "Added"} “${form.title.trim()}”${"local" in source ? "" : ` ${original ? "in" : "to"} Google Calendar`}.`, `“${form.title.trim()}” 일정을 ${original ? "수정" : "추가"}했어요.`)); onClose(); return; }
      setState({ phase: "idle", message: t("Saved to Google Calendar and confirmed.", "Google 캘린더에 저장했어요.") });
    })
      .catch((error: unknown) => {
        const code = error instanceof CalendarApiError ? error.code : "request_failed";
        const message = t(describeCalendarError(code), describeCalendarError(code, false));
        setState(code === "calendar_unknown" ? { phase: "unknown", message, error: true } : { phase: "idle", message, error: true });
        if (code === "event_conflict") onSaved();
      });
  };

  const verify = () => {
    setState({ phase: "verifying" });
    source.verify(ids.opId).then((res: { state?: string;event?:GoogleEvent }) => {
      if (res.state === "succeeded") { if(!advanceEdit(res))return; onSaved(); if (closeOnSave) { notify(t(`Saved “${form.title.trim()}” to Google Calendar.`, `“${form.title.trim()}” 일정을 저장했어요.`)); onClose(); return; } setState({ phase: "idle", message: "Confirmed: it was saved." }); }
      else setState({ phase: "unknown", message: t("The result isn’t known yet. Don’t save again; check again shortly.", "아직 결과를 몰라요. 다시 저장하지 말고 잠시 뒤 확인해 주세요."), error: true });
    }, () => setState({ phase: "unknown", message: t("The check failed.", "확인하지 못했어요."), error: true }));
  };

  const busy = state.phase === "saving" || state.phase === "verifying";
  const locked = busy || state.phase === "unknown";
  useEffect(()=>{onLockChange?.(locked);},[locked,onLockChange]);
  return (
    <form className="v2-weekly-form" aria-busy={busy || undefined} onSubmit={e => { e.preventDefault(); save(); }} noValidate>
      <h2 className="v2-h2">{original ? t("Edit event", "일정 수정") : t("New event", "새 일정")}</h2>
      {!permission.canSave && <p id="event-save-blocked" className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>{permission.reason ?? t("Saving isn’t available right now.", "지금은 저장할 수 없어요.")} {permission.action ? <a href={permission.action.href} target="_blank" rel="noopener noreferrer" className="v2-btn v2-btn-soft v2-perm-action">{permission.action.label}</a> : <Link href="/settings#gcal-h">{t("Manage Google Calendar", "Google 캘린더 설정")}</Link>}</p>}
      {/* 2026-11-22 (user): no Calendar (account e-mail) field, Location or Notes. New events go to the default writable
          calendar chosen above; editing keeps the event's calendar, location and notes unchanged (they stay in the form). */}
      {!original&&permission.canSelectCalendar&&(targets.error||(!targets.loading&&!targetAllowed))&&<p role="alert" className="v2-meta">{targets.error?<>{t("Couldn’t load calendar permissions.", "캘린더 권한을 불러오지 못했어요.")} <button type="button" className="v2-link-btn" disabled={locked} onClick={()=>{setTargets(t=>({...t,loading:true,error:false}));setTargetRetry(n=>n+1);}}>{t("Try again", "다시 시도")}</button></>:t("No writable Google calendar.", "쓸 수 있는 Google 캘린더가 없어요.")}</p>}
      {original&&permission.canSelectCalendar&&!targetAllowed&&<p role="status" className="v2-meta">{targets.loading?t("Checking calendar permission…", "캘린더 권한 확인 중…"):targets.error?t("Couldn’t verify calendar access. Close and reopen the editor to retry.", "캘린더 권한을 확인하지 못했어요. 닫고 다시 열어 주세요."):t("This calendar is read-only or no longer available.", "읽기 전용이거나 더 이상 쓸 수 없는 캘린더예요.")}</p>}
      {/* All day sits on the Title label row instead of taking a row of its own (user request 2026-11-22). */}
      <div className="v2-label">
        <span className="v2-ev-labelrow"><label htmlFor={titleId}>{t("Title", "제목")}</label>
          <label className="v2-ev-allday"><input type="checkbox" checked={form.allDay} onChange={e => set({ allDay: e.target.checked })} disabled={locked} />{t("All day", "하루 종일")}</label></span>
        <input id={titleId} className="v2-control" value={form.title} maxLength={300} required aria-required="true" autoFocus={editor.mode === "new"} onChange={e => set({ title: e.target.value })} disabled={locked} />
      </div>
      {/* Date and End date on one row, like Start and End (user request 2026-11-22). */}
      <div className="v2-ev-pair">
        <label className="v2-label">{t("Date", "시작일")}<input type="date" className="v2-control" value={form.date} onChange={e => set({ date: e.target.value, ...(form.endDate===form.date?{endDate:e.target.value}:{}) })} disabled={locked} /></label>
        <label className="v2-label">{t("End date", "종료일")}<input type="date" className="v2-control" min={form.date} value={form.endDate} onChange={e=>set({endDate:e.target.value})} disabled={locked}/></label>
      </div>
      {!form.allDay && <div className="v2-ev-pair">
        <label className="v2-label">{t("Start", "시작")}<input type="time" className="v2-control" value={form.startTime} onChange={e => setStart(e.target.value)} disabled={locked} /></label>
        <label className="v2-label">{t("End", "종료")}<input type="time" className="v2-control" value={form.endTime} onChange={e => set({ endTime: e.target.value })} disabled={locked} /></label>
      </div>}
      <div className="v2-form-actions">
        <button type="submit" className="v2-btn v2-btn-primary" disabled={busy || state.phase === "unknown" || !permission.canSave || !targetAllowed} aria-describedby={permission.canSave ? undefined : "event-save-blocked"}>{state.phase === "saving" ? t("Saving…", "저장 중…") : t("Save", "저장")}</button>
        {state.phase === "unknown" || state.phase === "verifying" ? <button type="button" className="v2-btn" onClick={verify} disabled={state.phase === "verifying"}>{state.phase === "verifying" ? t("Checking…", "확인 중…") : t("Check result", "결과 확인")}</button> : null}
        <button type="button" className="v2-btn" onClick={onClose} disabled={locked}>{t("Close", "닫기")}</button>
      </div>
      <div aria-live="polite">{state.message && <p className={`v2-alert ${state.error ? "v2-alert-danger" : "v2-alert-info"}`} role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.message}</p>}</div>
    </form>
  );
}
