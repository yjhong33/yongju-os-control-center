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
export default function EventEditor({ editor, source, onSaved, onClose, closeOnSave = false, permission = { canSave: true, reason: null } }: { editor: EditorState; source: Source; onSaved: () => void; onClose: () => void; closeOnSave?: boolean; permission?: { canSave: boolean; reason: string | null } }) {
  const original: GoogleEvent | null = editor.mode === "edit" ? editor.event : null;
  const [form, setForm] = useState(() => ({
    title: original?.title ?? "", location: original?.location ?? "", description: original?.description ?? "",
    date: original ? dateOf(original.start) : editor.date, allDay: original?.allDay ?? false,
    startTime: original ? timeOf(original.start) : "09:00", endTime: original ? timeOf(original.end) : "10:00",
  }));
  const [ids] = useState(() => ({ opId: crypto.randomUUID(), eventId: original?.eventId ?? newEventId() }));
  const [state, setState] = useState<{ phase: "idle" | "saving" | "unknown" | "verifying"; message?: string; error?: boolean }>({ phase: "idle" });
  const set = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));
  const invalid = !form.title.trim() ? "제목을 입력해 주세요." : !form.allDay && form.endTime <= form.startTime ? "종료 시각이 시작보다 늦어야 합니다." : null;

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
      if (!Object.keys(changes).length) { setState({ phase: "idle", message: "바뀐 내용이 없습니다." }); return; }
      request = source.update(original.eventId, { opId: ids.opId, etag: original.etag, changes });
    }
    request.then(() => {
      onSaved();
      if (closeOnSave) { notify(`‘${form.title.trim()}’ 일정을 Google Calendar에 추가했습니다.`); onClose(); return; }
      setState({ phase: "idle", message: "Google Calendar에 저장하고 다시 읽어 확인했습니다." });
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
      if (res.state === "succeeded") { setState({ phase: "idle", message: "재조회로 저장된 것을 확인했습니다." }); onSaved(); }
      else setState({ phase: "unknown", message: "아직 결과를 확인하지 못했습니다. 다시 저장하지 말고 잠시 후 다시 확인해 주세요.", error: true });
    }, () => setState({ phase: "unknown", message: "확인 요청이 실패했습니다. 입력은 그대로 두었습니다.", error: true }));
  };

  const busy = state.phase === "saving" || state.phase === "verifying";
  return (
    <form className="v2-weekly-form" aria-busy={busy || undefined} onSubmit={e => { e.preventDefault(); save(); }} noValidate>
      <h2 className="v2-h2">{original ? "일정 수정" : "새 일정"}</h2>
      {!permission.canSave && <p id="event-save-blocked" className="v2-alert v2-alert-info" role="status" style={{ margin: 0 }}>{permission.reason ?? "지금은 저장할 수 없습니다."} <Link href="/settings#gcal-h">Google Calendar 연결 관리</Link></p>}
      {/* Target calendar: the contract allows only the owner's primary Google calendar (docs/contracts/calendar.md). */}
      <p className="v2-cal-target"><span className="v2-meta">캘린더</span><b>Google 기본 캘린더</b></p>
      <label className="v2-label">제목<input className="v2-control" value={form.title} maxLength={300} required aria-required="true" autoFocus={editor.mode === "new"} onChange={e => set({ title: e.target.value })} disabled={busy} /></label>
      <label className="v2-label">날짜<input type="date" className="v2-control" value={form.date} onChange={e => set({ date: e.target.value })} disabled={busy} /></label>
      <label className="v2-label" style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}><input type="checkbox" checked={form.allDay} onChange={e => set({ allDay: e.target.checked })} disabled={busy} style={{ width: 20, height: 20 }} />종일</label>
      {!form.allDay && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <label className="v2-label">시작<input type="time" className="v2-control" value={form.startTime} onChange={e => set({ startTime: e.target.value })} disabled={busy} /></label>
        <label className="v2-label">종료<input type="time" className="v2-control" value={form.endTime} onChange={e => set({ endTime: e.target.value })} disabled={busy} /></label>
      </div>}
      <label className="v2-label">장소<input className="v2-control" value={form.location} onChange={e => set({ location: e.target.value })} disabled={busy} /></label>
      <label className="v2-label">메모<textarea className="v2-control" rows={3} value={form.description} onChange={e => set({ description: e.target.value })} disabled={busy} /></label>
      <div className="v2-form-actions">
        <button type="submit" className="v2-btn v2-btn-primary" disabled={busy || state.phase === "unknown" || !permission.canSave} aria-describedby={permission.canSave ? undefined : "event-save-blocked"}>{state.phase === "saving" ? "저장 중…" : "저장"}</button>
        {state.phase === "unknown" || state.phase === "verifying" ? <button type="button" className="v2-btn" onClick={verify} disabled={state.phase === "verifying"}>{state.phase === "verifying" ? "확인 중…" : "결과 확인"}</button> : null}
        <button type="button" className="v2-btn" onClick={onClose} disabled={busy}>닫기</button>
      </div>
      <div aria-live="polite">{state.message && <p className={`v2-alert ${state.error ? "v2-alert-danger" : "v2-alert-info"}`} role={state.error ? "alert" : "status"} style={{ margin: 0 }}>{state.message}</p>}</div>
    </form>
  );
}
