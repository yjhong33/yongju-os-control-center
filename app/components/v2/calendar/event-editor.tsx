"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarApiError, calendarCreatePayload, describeCalendarError, eventTimes, newEventId } from "@/lib/integrations/calendar.mjs";
import type { EditorState, GoogleEvent } from "./calendar-view";
import { notify } from "../notice";

type Source = ReturnType<typeof import("@/lib/integrations/calendar.mjs").createCalendarHttpSource>;
const timeOf = (iso: string) => (iso.includes("T") ? iso.slice(11, 16) : "09:00");
const dateOf = (iso: string) => iso.slice(0, 10);

/**
 * Google 일정 생성·수정 (primary, 주최자 본인·참석자 없음·비반복만). Saves only on [저장]; sendUpdates is always none.
 * opId/eventId are created once per form and reused on retry; calendar_unknown → verify only, never resend.
 * `closeOnSave` (home quick add): after the server re-reads the saved event, the form closes and a notice says so.
 */
/** `permission`: whether this form may save (create needs canCreate, edit needs canWrite) and, if not, why — shown in the form. */
export default function EventEditor({ editor, source, onSaved, onClose, closeOnSave = false, permission = { canSave: true, reason: null, action: null } }: { editor: EditorState; source: Source; onSaved: () => void; onClose: () => void; closeOnSave?: boolean; permission?: { canSave: boolean; reason: string | null; action?: { href: string; label: string } | null } }) {
  const original: GoogleEvent | null = editor.mode === "edit" ? editor.event : null;
  const [form, setForm] = useState(() => ({
    title: original?.title ?? "", location: original?.location ?? "", description: original?.description ?? "",
    date: original ? dateOf(original.start) : editor.date, allDay: original?.allDay ?? false,
    startTime: original ? timeOf(original.start) : "09:00", endTime: original ? timeOf(original.end) : "10:00",
  }));
  const [ids] = useState(() => ({ opId: crypto.randomUUID(), eventId: original?.eventId ?? newEventId() }));
  const [state, setState] = useState<{ phase: "idle" | "saving" | "unknown" | "verifying"; message?: string; error?: boolean }>({ phase: "idle" });
  const set = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));
  const invalid = !form.title.trim() ? "Enter a title." : !form.allDay && form.endTime <= form.startTime ? "The end time must be after the start." : null;

  const save = () => {
    if (!permission.canSave) return;
    if (invalid) { setState({ phase: "idle", message: invalid, error: true }); return; }
    setState({ phase: "saving" });
    const times = eventTimes(form);
    let request: Promise<unknown>;
    if (!original) {
      request = source.create(calendarCreatePayload({ opId: ids.opId, eventId: ids.eventId, title: form.title.trim(), description: form.description, location: form.location, ...times }));
    } else {
      const changes: Record<string, unknown> = {};
      if (form.title !== original.title) changes.title = form.title.trim();
      if (form.description !== original.description) changes.description = form.description;
      if (form.location !== original.location) changes.location = form.location;
      if (Date.parse(times.start) !== Date.parse(original.start) || Date.parse(times.end) !== Date.parse(original.end) || times.allDay !== original.allDay) Object.assign(changes, times);
      if (!Object.keys(changes).length) { setState({ phase: "idle", message: "Nothing changed." }); return; }
      request = source.update(original.eventId, { opId: ids.opId, etag: original.etag, changes });
    }
    request.then(() => {
      onSaved();
      if (closeOnSave) { notify(`Added “${form.title.trim()}” to Google Calendar.`); onClose(); return; }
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
    source.verify(ids.opId).then((res: { state?: string }) => {
      if (res.state === "succeeded") { setState({ phase: "idle", message: "Confirmed: it was saved." }); onSaved(); }
      else setState({ phase: "unknown", message: "The result isn’t known yet. Don’t save again; check again shortly.", error: true });
    }, () => setState({ phase: "unknown", message: "The check failed. What you typed is kept.", error: true }));
  };

  const busy = state.phase === "saving" || state.phase === "verifying";
  return (
    <form className="v2-weekly-form" aria-busy={busy || undefined} onSubmit={e => { e.preventDefault(); save(); }} noValidate>
      <h2 className="v2-h2">{original ? "Edit event" : "New event"}</h2>
      {!permission.canSave && <p id="event-save-blocked" className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>{permission.reason ?? "Saving isn’t available right now."} {permission.action ? <a href={permission.action.href} className="v2-btn v2-btn-soft v2-perm-action">{permission.action.label}</a> : <Link href="/settings#gcal-h">Manage Google Calendar</Link>}</p>}
      {/* Target calendar: the contract allows only the owner's primary Google calendar (docs/contracts/calendar.md). */}
      <p className="v2-cal-target"><span className="v2-meta">Calendar</span><b>Google · Primary</b></p>
      <label className="v2-label">Title<input className="v2-control" value={form.title} maxLength={300} required aria-required="true" autoFocus={editor.mode === "new"} onChange={e => set({ title: e.target.value })} disabled={busy} /></label>
      <label className="v2-label">Date<input type="date" className="v2-control" value={form.date} onChange={e => set({ date: e.target.value })} disabled={busy} /></label>
      <label className="v2-label" style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}><input type="checkbox" checked={form.allDay} onChange={e => set({ allDay: e.target.checked })} disabled={busy} style={{ width: 20, height: 20 }} />All day</label>
      {!form.allDay && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <label className="v2-label">Start<input type="time" className="v2-control" value={form.startTime} onChange={e => set({ startTime: e.target.value })} disabled={busy} /></label>
        <label className="v2-label">End<input type="time" className="v2-control" value={form.endTime} onChange={e => set({ endTime: e.target.value })} disabled={busy} /></label>
      </div>}
      <label className="v2-label">Location<input className="v2-control" value={form.location} onChange={e => set({ location: e.target.value })} disabled={busy} /></label>
      <label className="v2-label">Notes<textarea className="v2-control" rows={3} value={form.description} onChange={e => set({ description: e.target.value })} disabled={busy} /></label>
      <div className="v2-form-actions">
        <button type="submit" className="v2-btn v2-btn-primary" disabled={busy || state.phase === "unknown" || !permission.canSave} aria-describedby={permission.canSave ? undefined : "event-save-blocked"}>{state.phase === "saving" ? "Saving…" : "Save"}</button>
        {state.phase === "unknown" || state.phase === "verifying" ? <button type="button" className="v2-btn" onClick={verify} disabled={state.phase === "verifying"}>{state.phase === "verifying" ? "Checking…" : "Check result"}</button> : null}
        <button type="button" className="v2-btn" onClick={onClose} disabled={busy}>Close</button>
      </div>
      <div aria-live="polite">{state.message && <p className={`v2-alert ${state.error ? "v2-alert-danger" : "v2-alert-info"}`} role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.message}</p>}</div>
    </form>
  );
}
