"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarApiError, calendarCreatePayload, describeCalendarError, eventTimes, newEventId, addDays } from "@/lib/integrations/calendar.mjs";
import type { EditorState, GoogleEvent } from "./calendar-view";
import { notify } from "../notice";

type Source = ReturnType<typeof import("@/lib/integrations/calendar.mjs").createCalendarHttpSource>;
const seoul=(iso:string)=>new Date(iso).toLocaleString("sv-SE",{timeZone:"Asia/Seoul"}).replace(" ","T");
const timeOf = (iso: string) => (iso.includes("T") ? seoul(iso).slice(11, 16) : "09:00");
const dateOf = (iso: string) => (iso.includes("T")?seoul(iso):iso).slice(0, 10);

/**
 * Google 일정 생성·수정 (primary, 주최자 본인·참석자 없음·비반복만). Saves only on [저장]; sendUpdates is always none.
 * opId/eventId are created once per form and reused on retry; calendar_unknown → verify only, never resend.
 * `closeOnSave` (home quick add): after the server re-reads the saved event, the form closes and a notice says so.
 */
/** `permission`: whether this form may save (create needs canCreate, edit needs canWrite) and, if not, why — shown in the form. */
export default function EventEditor({ editor, source, onSaved, onClose, closeOnSave = false, onLockChange, permission = { canSave: true, reason: null, action: null } }: { editor: EditorState; source: Source; onSaved: () => void; onClose: () => void; closeOnSave?: boolean; onLockChange?: (locked:boolean)=>void; permission?: { canSave: boolean; reason: string | null; canSelectCalendar?: boolean; needsSelectionAuthorization?: boolean; action?: { href: string; label: string } | null } }) {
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
  const targetAllowed=permission.canSelectCalendar?targets.selection&&!targets.loading&&!targets.error&&targets.items.some(c=>c.id===calendarId&&c.canCreate):calendarId==="primary";
  const [ids,setIds] = useState(() => ({ opId: crypto.randomUUID(), eventId: original?.eventId ?? newEventId() }));
  const [state, setState] = useState<{ phase: "idle" | "saving" | "unknown" | "verifying"; message?: string; error?: boolean }>({ phase: "idle" });
  const set = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));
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
  const invalid = !form.title.trim() ? "Enter a title." : form.endDate<form.date ? "The end date must not be before the start." : !form.allDay && form.endDate===form.date && form.endTime <= form.startTime ? "The end time must be after the start." : null;

  const advanceEdit = (result: unknown) => {
    if (!original) return true;
    const event=result && typeof result==="object" ? (result as {event?:GoogleEvent}).event : null;
    if (!event || event.eventId!==original.eventId || typeof event.etag!=="string" || !event.etag) {
      setState({phase:"unknown",message:"The saved version could not be loaded. Check the result before editing again.",error:true});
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
      if (!Object.keys(changes).length) { setState({ phase: "idle", message: "Nothing changed." }); return; }
      request = source.update(original.eventId, { calendarId, opId: ids.opId, etag: original.etag, changes });
    }
    request.then(result => {
      if(!advanceEdit(result)) return;
      onSaved();
      if (closeOnSave) { notify(`${original ? "Updated" : "Added"} “${form.title.trim()}” ${original ? "in" : "to"} Google Calendar.`); onClose(); return; }
      setState({ phase: "idle", message: "Saved to Google Calendar and confirmed." });
    })
      .catch((error: unknown) => {
        const code = error instanceof CalendarApiError ? error.code : "request_failed";
        setState(code === "calendar_unknown" ? { phase: "unknown", message: describeCalendarError(code), error: true } : { phase: "idle", message: describeCalendarError(code), error: true });
        if (code === "event_conflict") onSaved();
      });
  };

  const verify = () => {
    setState({ phase: "verifying" });
    source.verify(ids.opId).then((res: { state?: string;event?:GoogleEvent }) => {
      if (res.state === "succeeded") { if(!advanceEdit(res))return; setState({ phase: "idle", message: "Confirmed: it was saved." }); onSaved(); }
      else setState({ phase: "unknown", message: "The result isn’t known yet. Don’t save again; check again shortly.", error: true });
    }, () => setState({ phase: "unknown", message: "The check failed. What you typed is kept.", error: true }));
  };

  const busy = state.phase === "saving" || state.phase === "verifying";
  const locked = busy || state.phase === "unknown";
  useEffect(()=>{onLockChange?.(locked);},[locked,onLockChange]);
  return (
    <form className="v2-weekly-form" aria-busy={busy || undefined} onSubmit={e => { e.preventDefault(); save(); }} noValidate>
      <h2 className="v2-h2">{original ? "Edit event" : "New event"}</h2>
      {!permission.canSave && <p id="event-save-blocked" className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>{permission.reason ?? "Saving isn’t available right now."} {permission.action ? <a href={permission.action.href} target="_blank" rel="noopener noreferrer" className="v2-btn v2-btn-soft v2-perm-action">{permission.action.label}</a> : <Link href="/settings#gcal-h">Manage Google Calendar</Link>}</p>}
      {!original&&permission.canSelectCalendar?<>
        <label className="v2-label">Calendar<select className="v2-control" value={calendarId} disabled={locked||targets.loading} onChange={e=>setCalendarId(e.target.value)}>
          {!targets.items.length&&<option value="">{targets.loading?"Loading calendars…":"No writable calendar"}</option>}
          {targets.items.map(c=><option key={c.id} value={c.id} disabled={!c.canCreate}>{c.title}{c.canCreate?"":" · Read only"}</option>)}
        </select></label>
        {targets.error&&<p role="alert" className="v2-meta">Couldn’t load calendar permissions. <button type="button" className="v2-link-btn" disabled={locked} onClick={()=>{setTargets(t=>({...t,loading:true,error:false}));setTargetRetry(n=>n+1);}}>Try again</button></p>}
      </>:<p className="v2-cal-target"><span className="v2-meta">Calendar</span><b>Google · {calendarId==="primary"?"Primary":calendarId}</b></p>}
      {original&&permission.canSelectCalendar&&!targetAllowed&&<p role="status" className="v2-meta">{targets.loading?"Checking calendar permission…":targets.error?"Couldn’t verify calendar access. Close and reopen the editor to retry.":"This calendar is read-only or no longer available."}</p>}
      {!original&&permission.needsSelectionAuthorization&&<p className="v2-meta" style={{margin:0}}><a href={source.selectionConnectUrl} target="_blank" rel="noopener noreferrer">Choose calendars and grant access</a> · Opens a new tab; return here after consent.</p>}
      <label className="v2-label">Title<input className="v2-control" value={form.title} maxLength={300} required aria-required="true" autoFocus={editor.mode === "new"} onChange={e => set({ title: e.target.value })} disabled={locked} /></label>
      <label className="v2-label">Date<input type="date" className="v2-control" value={form.date} onChange={e => set({ date: e.target.value, ...(form.endDate===form.date?{endDate:e.target.value}:{}) })} disabled={locked} /></label>
      <label className="v2-label">End date<input type="date" className="v2-control" min={form.date} value={form.endDate} onChange={e=>set({endDate:e.target.value})} disabled={locked}/></label>
      <label className="v2-label" style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}><input type="checkbox" checked={form.allDay} onChange={e => set({ allDay: e.target.checked })} disabled={locked} style={{ width: 20, height: 20 }} />All day</label>
      {!form.allDay && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <label className="v2-label">Start<input type="time" className="v2-control" value={form.startTime} onChange={e => setStart(e.target.value)} disabled={locked} /></label>
        <label className="v2-label">End<input type="time" className="v2-control" value={form.endTime} onChange={e => set({ endTime: e.target.value })} disabled={locked} /></label>
      </div>}
      <label className="v2-label">Location<input className="v2-control" value={form.location} onChange={e => set({ location: e.target.value })} disabled={locked} /></label>
      <label className="v2-label">Notes<textarea className="v2-control" rows={3} value={form.description} onChange={e => set({ description: e.target.value })} disabled={locked} /></label>
      <div className="v2-form-actions">
        <button type="submit" className="v2-btn v2-btn-primary" disabled={busy || state.phase === "unknown" || !permission.canSave || !targetAllowed} aria-describedby={permission.canSave ? undefined : "event-save-blocked"}>{state.phase === "saving" ? "Saving…" : "Save"}</button>
        {state.phase === "unknown" || state.phase === "verifying" ? <button type="button" className="v2-btn" onClick={verify} disabled={state.phase === "verifying"}>{state.phase === "verifying" ? "Checking…" : "Check result"}</button> : null}
        <button type="button" className="v2-btn" onClick={onClose} disabled={locked}>Close</button>
      </div>
      <div aria-live="polite">{state.message && <p className={`v2-alert ${state.error ? "v2-alert-danger" : "v2-alert-info"}`} role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.message}</p>}</div>
    </form>
  );
}
