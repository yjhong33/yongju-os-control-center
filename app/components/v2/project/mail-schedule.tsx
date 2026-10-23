"use client";

import { useState } from "react";
import { ExternalLink, Mail } from "lucide-react";
import { StatusBadge } from "../ui";
import { gmailErrorText } from "../settings/gmail-errors";

/** project_mail_actions row from GET /api/project-mail-actions?projectId= (createdBy: 'user' | 'agent_assisted'). */
export type MailAction = { id: string; messageId: string; actionKey: string; title: string; evidenceExcerpt: string; dueOn: string | null; dueState: string; dueEvidence: string | null; state: string; projectStepId: string | null; createdBy?: string; version: number; subject: string; originalUrl: string; receivedAt?: number; relatedActionId?: string | null };
export type ScheduleStep = { id: string; title: string; status: string; dueOn: string | null; archivedAt: string | null; version?: string };
type Note = { text: string; error?: boolean; undo?: () => void };
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const ISO = /\b(\d{4}-\d{2}-\d{2})\b/g;

/**
 * Dates from mail (UX-18, docs/contracts/ux-18-gmail-learning.md). The server adds a task by itself only when the mail
 * states one ISO date with a deadline word ("Auto-added from mail"); anything less clear stays a candidate under
 * "Needs checking". Every row shows the quote it came from and a link to the original. The owner can change the date
 * (on its task — a later re-read never overwrites it), exclude it, and undo. Nothing is written to Google Calendar.
 */
export default function MailSchedule({ projectId, actions, steps, reload, today }: { projectId: string; actions: MailAction[]; steps: ScheduleStep[]; reload: () => void; today: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [editing, setEditing] = useState<string | null>(null), [draftDate, setDraftDate] = useState("");
  const dated = actions.filter(a => a.dueState !== "none" || a.createdBy === "agent_assisted");
  if (!dated.length) return null;
  const stepOf = (a: MailAction) => a.projectStepId ? steps.find(s => s.id === a.projectStepId) : undefined;
  const viewOf = (a: MailAction) => { const s = stepOf(a); return s ? (s.archivedAt ? "cancelled" : s.status === "done" ? "done" : "open") : a.state; };
  const clear = dated.filter(a => ["open", "done"].includes(viewOf(a)) && a.state !== "cancelled");
  const check = dated.filter(a => a.state === "candidate");
  const excluded = dated.filter(a => a.state === "cancelled" || viewOf(a) === "cancelled");

  const patchAction = async (a: MailAction, body: Record<string, unknown>) => {
    const r = await fetch(`/api/project-mail-actions/${encodeURIComponent(a.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: a.version, ...body }) });
    const d = await r.json().catch(() => null) as { code?: string; item?: { version: number } } | null;
    if (!r.ok) throw new Error(d?.code ?? "storage_unavailable");
    return d?.item;
  };
  const run = async (key: string, work: () => Promise<Note>) => {
    setBusy(key); setNote(null);
    try { setNote(await work()); reload(); window.dispatchEvent(new Event("yongju-private-refresh")); }
    catch (e) { const code = e instanceof Error ? e.message : "storage_unavailable"; setNote({ text: `${gmailErrorText(code)} Refresh to check the saved state before trying again.`, error: true }); if (code === "version_conflict") reload(); }
    finally { setBusy(null); }
  };
  const transition = (a: MailAction, next: string, message: string, back?: string) => run(a.id, async () => {
    const saved = await patchAction(a, { state: next, ...(next === "open" ? { confirmed: true } : {}) });
    return { text: message, undo: back && saved ? () => void transition({ ...a, state: next, version: saved.version }, back, "Undone.") : undefined };
  });
  const changeDate = (a: MailAction, step: ScheduleStep) => run(a.id, async () => {
    const before = step.dueOn;
    const r = await fetch(`/api/projects/${encodeURIComponent(projectId)}/steps/${encodeURIComponent(step.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt: step.version, dueOn: draftDate || null }) });
    const d = await r.json().catch(() => null) as { code?: string; item?: ScheduleStep } | null;
    if (!r.ok) throw new Error(d?.code ?? "storage_unavailable");
    setEditing(null);
    const saved = d?.item;
    return { text: `Date changed to ${draftDate ? md(draftDate) : "no date"}. Re-reading the mail won’t change it back.`, undo: saved?.version ? () => { setDraftDate(before ?? ""); void changeDateTo(step, saved.version!, before); } : undefined };
  });
  const changeDateTo = (step: ScheduleStep, version: string, dueOn: string | null) => run(step.id, async () => {
    const r = await fetch(`/api/projects/${encodeURIComponent(projectId)}/steps/${encodeURIComponent(step.id)}`, { method: "PATCH", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedUpdatedAt: version, dueOn }) });
    if (!r.ok) throw new Error((await r.json().catch(() => null) as { code?: string } | null)?.code ?? "storage_unavailable");
    return { text: "Undone. The earlier date is back." };
  });
  const confirmDate = (a: MailAction, date: string) => run(a.id, async () => {
    await patchAction(a, { state: "candidate", dueState: "confirmed", dueOn: date, dueEvidence: a.evidenceExcerpt });
    return { text: `Date ${md(date)} confirmed from the quote. Add it as a task when you’re ready.` };
  });

  const source = (a: MailAction) => <div className="v2-mail-source">
    <q className="v2-meta">{a.evidenceExcerpt}</q>
    <span className="v2-meta v2-mail-source-line"><Mail size={12} aria-hidden="true" /><span className="v2-break-any">{a.subject || "(No subject)"}</span> · <a href={a.originalUrl} target="_blank" rel="noopener noreferrer" className="v2-inline-link">Original<ExternalLink size={12} aria-hidden="true" /></a></span>
  </div>;
  const badge = (a: MailAction) => a.createdBy === "agent_assisted" ? <StatusBadge tone="primary">Auto-added from mail</StatusBadge> : <StatusBadge tone="neutral">Added by you from mail</StatusBadge>;

  return <section className="v2-section" aria-labelledby={`mail-sched-${projectId}`}>
    <div className="v2-home-sec-head"><h2 id={`mail-sched-${projectId}`} className="v2-section-label">From mail</h2><span className="v2-meta v2-num">{clear.length} dated{check.length ? ` · ${check.length} to check` : ""}</span></div>
    {note && <p role={note.error ? "alert" : "status"} className={note.error ? "v2-alert v2-alert-danger" : "v2-meta v2-sched-note"} style={{ margin: 0 }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" disabled={busy !== null} onClick={note.undo}>Undo</button></>}</p>}

    {check.length > 0 && <>
      <h3 className="v2-section-label" style={{ fontSize: 13 }}>Needs checking</h3>
      <ul className="v2-list">{check.map(a => {
        const dates = [...new Set([...a.evidenceExcerpt.matchAll(ISO)].map(m => m[1]))];
        const confirmed = a.dueState === "confirmed" && a.dueOn;
        return <li key={a.id} className="v2-row v2-row-stack" data-mail-action={a.id}>
          <span className="v2-row-main"><span className="v2-row-title">{a.title}</span>
            <span className="v2-meta">{confirmed ? `Date ${md(a.dueOn!)} · confirmed from the quote` : a.dueOn ? `Possible date ${md(a.dueOn)} · not confirmed` : "Date unclear in the mail"}{a.createdBy === "agent_assisted" ? " · found automatically" : ""}</span>
            {a.relatedActionId && <span className="v2-meta">Related to an earlier schedule in this thread.</span>}{source(a)}</span>
          <span className="v2-row-actions">
            {!confirmed && dates.length === 1 && <button type="button" className="v2-btn" disabled={busy !== null} onClick={() => void confirmDate(a, dates[0])}>Confirm {md(dates[0])}</button>}
            <button type="button" className="v2-btn v2-btn-primary" disabled={busy !== null} onClick={() => void transition(a, "open", "Added as a task.", "cancelled")}>Add as task</button>
            <button type="button" className="v2-btn v2-btn-ghost" disabled={busy !== null} onClick={() => void transition(a, "cancelled", "Dismissed. It stays under Excluded.", "candidate")}>Dismiss</button>
          </span>
        </li>;
      })}</ul>
    </>}

    {clear.length > 0 && <ul className="v2-list" aria-label="Dates from mail">{clear.map(a => {
      const step = stepOf(a), date = step?.dueOn ?? a.dueOn, changed = Boolean(step && a.dueOn && step.dueOn !== a.dueOn);
      return <li key={a.id} className="v2-row v2-row-stack" data-mail-action={a.id}>
        <span className="v2-row-main"><span className="v2-row-title">{date && <span className="v2-num">{md(date)} · </span>}{step?.title ?? a.title}</span>
          <span className="v2-meta" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>{badge(a)}{viewOf(a) === "done" ? "Done" : date && date < today ? "Past" : "Upcoming"}{changed ? ` · date changed by you (mail said ${md(a.dueOn!)})` : ""}</span>
          {a.relatedActionId && <span className="v2-meta">Related to an earlier schedule in this thread.</span>}{source(a)}</span>
        {editing === a.id && step ? <span className="v2-row-actions">
          <label className="v2-field" style={{ margin: 0 }}><span className="v2-sr-only">New date for {a.title}</span><input type="date" value={draftDate} onChange={e => setDraftDate(e.target.value)} /></label>
          <button type="button" className="v2-btn v2-btn-primary" disabled={busy !== null || draftDate === (step.dueOn ?? "")} onClick={() => void changeDate(a, step)}>Save date</button>
          <button type="button" className="v2-btn v2-btn-ghost" disabled={busy !== null} onClick={() => setEditing(null)}>Cancel</button>
        </span> : <span className="v2-row-actions">
          {step?.version && viewOf(a) === "open" && <button type="button" className="v2-btn" disabled={busy !== null} onClick={() => { setDraftDate(step.dueOn ?? ""); setEditing(a.id); }}>Change date</button>}
          {a.state === "open" && <button type="button" className="v2-btn v2-btn-ghost" disabled={busy !== null} onClick={() => void transition(a, "cancelled", "Excluded. Its task left your list; it stays under Excluded.", "open")}>Exclude</button>}
        </span>}
      </li>;
    })}</ul>}

    {excluded.length > 0 && <details className="v2-details"><summary>Excluded · {excluded.length}</summary>
      <ul className="v2-list">{excluded.map(a => <li key={a.id} className="v2-row v2-row-stack" data-mail-action={a.id}>
        <span className="v2-row-main"><span className="v2-row-title">{a.title}</span>{a.relatedActionId && <span className="v2-meta">Related to an earlier schedule in this thread.</span>}{source(a)}</span>
        {a.state === "cancelled" && <button type="button" className="v2-btn" disabled={busy !== null} onClick={() => void transition(a, a.projectStepId ? "open" : "candidate", "Restored.")}>Restore</button>}
      </li>)}</ul>
    </details>}
    <p className="v2-meta" style={{ margin: 0 }}>Only a single date written like 2026-11-05 next to a deadline is added by itself. Times, changes and cancellations wait here for you. Nothing is added to Google Calendar.</p>
  </section>;
}
