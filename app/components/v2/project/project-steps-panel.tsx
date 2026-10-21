"use client";

import { FormEvent, useEffect, useState } from "react";

type Step = { id: string; title: string; note: string | null; status: string; isNext: boolean; position: number; dueOn: string | null; revisitOn: string | null; waitReason: string | null; verification: string | null; evidence: { kind: string; ref: string | null; note: string | null } | null; archivedAt: string | null; version: string };
type StepResponse = { items: Step[]; nextStep: Step | null };
const labels: Record<string, string> = { todo: "To do", doing: "In progress", waiting: "Waiting", blocked: "Blocked", done: "Done" };

export default function ProjectStepsPanel({ projectId, onNextAction }: { projectId: string; onNextAction?: (nextAction: string | null) => Promise<void> }) {
  const [items, setItems] = useState<Step[]>([]);
  const [title, setTitle] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState<Record<string, { status: "waiting" | "blocked"; reason: string; revisitOn: string }>>({});
  const [editing, setEditing] = useState<Record<string, { title: string; note: string; dueOn: string }>>({});
  const [evidence, setEvidence] = useState<Record<string, { kind: "" | "note" | "url" | "text" | "library"; ref: string; note: string }>>({});
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/steps`;
  const activeItems = items.filter(step => !step.archivedAt).slice().sort((a, b) => a.position - b.position);
  const load = () => fetch(endpoint, { cache: "no-store" }).then(async r => { const body = await r.json() as StepResponse & { code?: string }; if (!r.ok) throw new Error(body.code ?? "request_failed"); setItems(body.items); return body; }).catch(() => { setError("Couldn’t load steps. What you typed is kept."); return null; });
  useEffect(() => { void load(); }, [endpoint]);

  async function add(event: FormEvent) {
    event.preventDefault(); setError(""); setPending(true);
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: crypto.randomUUID(), title, ...(dueOn ? { dueOn } : {}), makeNext: items.filter(s => !s.archivedAt).length === 0 }) });
      const body = await r.json() as { code?: string; item: Step }; if (!r.ok) throw new Error(body.code ?? "request_failed");
      setTitle(""); setDueOn(""); const refreshed = await load(); if (body.item.isNext) await onNextAction?.(refreshed?.nextStep?.title ?? null);
    } catch { setError("Couldn’t save the step. It’s still here; please try again."); }
    finally { setPending(false); }
  }

  async function change(step: Step, changes: Record<string, unknown>) {
    setError(""); setPending(true);
    try {
      const r = await fetch(`${endpoint}/${encodeURIComponent(step.id)}${changes.makeNext ? "/make-next" : ""}`, { method: changes.makeNext ? "POST" : "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(changes.makeNext ? {} : { expectedUpdatedAt: step.version, ...changes }) });
      const body = await r.json() as { code?: string }; if (!r.ok) throw new Error(body.code ?? "request_failed"); const refreshed = await load(); if (changes.makeNext || (step.isNext && (changes.status === "done" || changes.archived))) await onNextAction?.(refreshed?.nextStep?.title ?? null); return true;
    } catch (cause) { setError(cause instanceof Error && cause.message === "version_conflict" ? "The step changed elsewhere. The latest state was reloaded." : "Couldn’t save the step. Please try again."); await load(); return false; }
    finally { setPending(false); }
  }

  async function reorder(step: Step, direction: -1 | 1) {
    const active = items.filter(item => !item.archivedAt).slice().sort((a, b) => a.position - b.position);
    const index = active.findIndex(item => item.id === step.id), destination = index + direction;
    if (destination < 0 || destination >= active.length) return;
    [active[index], active[destination]] = [active[destination], active[index]];
    setPending(true); setError("");
    try {
      const r = await fetch(`${endpoint}/reorder`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ order: active.map(item => item.id), expectedVersions: Object.fromEntries(active.map(item => [item.id, item.version])) }) });
      const body = await r.json() as { code?: string }; if (!r.ok) throw new Error(body.code ?? "request_failed"); await load();
    } catch { setError("Couldn’t save the order. The latest list was reloaded."); await load(); }
    finally { setPending(false); }
  }

  async function complete(step: Step) {
    const draft = evidence[step.id] ?? { kind: "text" as const, ref: "", note: "" };
    const payload = draft.kind ? { kind: draft.kind, ...(draft.kind === "text" ? {} : { ref: draft.ref }), ...(draft.note ? { note: draft.note } : {}) } : null;
    if (payload && draft.kind !== "text" && !draft.ref.trim()) { setError("Enter the reference for the chosen evidence."); return; }
    const saved = await change(step, { status: "done", ...(payload ? { evidence: payload } : {}) });
    if (saved) setEvidence(current => { const next = { ...current }; delete next[step.id]; return next; });
  }

  return <section aria-label="Project steps" className="v2-stack" style={{ gap: 8 }}>
    <h3 className="v2-section-label" style={{ margin: 0 }}>Steps</h3>
    {activeItems.map((step, stepIndex) => <article key={step.id} className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <strong className="v2-text">{step.isNext ? "→ " : ""}{step.title}</strong>
        <span className="v2-meta">{labels[step.status] ?? step.status}{step.dueOn ? ` · due ${step.dueOn}` : ""}{step.verification === "unverified" ? " · unverified" : ""}</span>
      </div>
      {step.note && <p className="v2-meta" style={{ margin: 0 }}>{step.note}</p>}
      {step.waitReason && <p className="v2-meta" style={{ margin: 0 }}>{step.waitReason}{step.revisitOn ? ` · revisit ${step.revisitOn}` : ""}</p>}
      {step.evidence && <p className="v2-meta" style={{ margin: 0 }}>Evidence · {step.evidence.note || step.evidence.ref || step.evidence.kind}</p>}
      {editing[step.id] && <div className="v2-form-actions">
        <label className="v2-label">Step name<input className="v2-control" maxLength={160} value={editing[step.id].title} onChange={event => setEditing(current => ({ ...current, [step.id]: { ...current[step.id], title: event.target.value } }))} /></label>
        <label className="v2-label">Note<textarea className="v2-control" maxLength={1500} value={editing[step.id].note} onChange={event => setEditing(current => ({ ...current, [step.id]: { ...current[step.id], note: event.target.value } }))} /></label>
        <label className="v2-label">Due date<input className="v2-control" type="date" value={editing[step.id].dueOn} onChange={event => setEditing(current => ({ ...current, [step.id]: { ...current[step.id], dueOn: event.target.value } }))} /></label>
        <button className="v2-btn v2-btn-primary" type="button" disabled={pending || !editing[step.id].title.trim()} onClick={() => void change(step, { title: editing[step.id].title, note: editing[step.id].note || null, dueOn: editing[step.id].dueOn || null }).then(saved => { if (saved) setEditing(current => { const next = { ...current }; delete next[step.id]; return next; }); })}>Save step</button>
        <button className="v2-btn" type="button" onClick={() => setEditing(current => { const next = { ...current }; delete next[step.id]; return next; })}>Cancel</button>
      </div>}
      {step.status !== "done" && evidence[step.id] && <div className="v2-form-actions">
        <label className="v2-label">Evidence<select className="v2-control" value={evidence[step.id].kind} onChange={event => setEvidence(current => ({ ...current, [step.id]: { ...current[step.id], kind: event.target.value as typeof current[string]["kind"] } }))}><option value="text">Short description</option><option value="note">Note ID</option><option value="url">Source URL</option><option value="library">Material ID</option><option value="">Done without evidence</option></select></label>
        {evidence[step.id].kind && evidence[step.id].kind !== "text" && <label className="v2-label">Reference<input className="v2-control" maxLength={2048} value={evidence[step.id].ref} onChange={event => setEvidence(current => ({ ...current, [step.id]: { ...current[step.id], ref: event.target.value } }))} /></label>}
        {evidence[step.id].kind && <label className="v2-label">Description (optional)<input className="v2-control" maxLength={1000} value={evidence[step.id].note} onChange={event => setEvidence(current => ({ ...current, [step.id]: { ...current[step.id], note: event.target.value } }))} /></label>}
        <button className="v2-btn v2-btn-primary" type="button" disabled={pending} onClick={() => void complete(step)}>Record done</button>
        <button className="v2-btn" type="button" onClick={() => setEvidence(current => { const next = { ...current }; delete next[step.id]; return next; })}>Cancel</button>
      </div>}
      <div className="v2-form-actions">
        <button className="v2-btn" type="button" disabled={pending} onClick={() => setEditing(current => ({ ...current, [step.id]: { title: step.title, note: step.note ?? "", dueOn: step.dueOn ?? "" } }))}>Edit step</button>
        <button className="v2-btn" type="button" disabled={pending || stepIndex === 0} onClick={() => void reorder(step, -1)}>Move up</button>
        <button className="v2-btn" type="button" disabled={pending || stepIndex === activeItems.length - 1} onClick={() => void reorder(step, 1)}>Move down</button>
        {!step.isNext && step.status !== "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { makeNext: true })}>Make next action</button>}
        {step.status === "todo" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { status: "doing" })}>Start</button>}
        {step.status === "doing" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { status: "todo" })}>Back to to-do</button>}
        {step.status !== "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => setWaiting(current => ({ ...current, [step.id]: { status: "waiting", reason: step.waitReason ?? "", revisitOn: step.revisitOn ?? "" } }))}>Set waiting or blocked</button>}
        {step.status !== "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => setEvidence(current => ({ ...current, [step.id]: current[step.id] ?? { kind: "text", ref: "", note: "" } }))}>Complete step</button>}
        {step.status === "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { status: "todo" })}>Undo done</button>}
        <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { archived: true })}>Archive step</button>
      </div>
      {waiting[step.id] && <div className="v2-form-actions">
        <label className="v2-label">Status<select className="v2-control" value={waiting[step.id].status} onChange={event => setWaiting(current => ({ ...current, [step.id]: { ...current[step.id], status: event.target.value as "waiting" | "blocked" } }))}><option value="waiting">Waiting</option><option value="blocked">Blocked</option></select></label>
        <label className="v2-label">Reason<input className="v2-control" maxLength={300} value={waiting[step.id].reason} onChange={event => setWaiting(current => ({ ...current, [step.id]: { ...current[step.id], reason: event.target.value } }))} /></label>
        <label className="v2-label">Revisit on<input className="v2-control" type="date" value={waiting[step.id].revisitOn} onChange={event => setWaiting(current => ({ ...current, [step.id]: { ...current[step.id], revisitOn: event.target.value } }))} /></label>
        <button className="v2-btn v2-btn-primary" type="button" disabled={pending || !waiting[step.id].reason.trim() || !waiting[step.id].revisitOn} onClick={() => void change(step, { status: waiting[step.id].status, waitReason: waiting[step.id].reason, revisitOn: waiting[step.id].revisitOn }).then(saved => { if (saved) setWaiting(current => { const next = { ...current }; delete next[step.id]; return next; }); })}>Save waiting state</button>
        <button className="v2-btn" type="button" onClick={() => setWaiting(current => { const next = { ...current }; delete next[step.id]; return next; })}>Cancel</button>
      </div>}
    </article>)}
    {items.filter(step => step.archivedAt).length > 0 && <details><summary>Archived steps · {items.filter(step => step.archivedAt).length}</summary><ul>{items.filter(step => step.archivedAt).map(step => <li key={step.id}>{step.title} <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { archived: false })}>Restore</button></li>)}</ul></details>}
    <form className="v2-form" onSubmit={add}>
      <label className="v2-label">New step<input className="v2-control" value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required /></label>
      <label className="v2-label">Step due date (optional)<input className="v2-control" type="date" value={dueOn} onChange={event => setDueOn(event.target.value)} /></label>
      <button className="v2-btn" type="submit" disabled={pending || !title.trim()}>{pending ? "Saving…" : "Add step"}</button>
    </form>
    {error && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>{error}</p>}
  </section>;
}
