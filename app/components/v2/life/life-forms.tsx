"use client";

import { FormEvent, ReactNode, useState } from "react";
import { Archive, LoaderCircle, Plus } from "lucide-react";
import { useT } from "../settings/preferences";

// Shared forms and rows for 목표·영역 (설정 › 추가 관리) and 프로젝트 추가. Moved from the old /life workspace (UX-02); behaviour unchanged.
export type Domain = { id: string; name: string; archivedAt: string | null };
export type Goal = { id: string; domainId: string | null; title: string; description: string | null; targetDate: string | null; status: string; updatedAt: string; archivedAt: string | null; provenance:string };
const goalStatus: Record<string, string> = { active: "Active", paused: "Paused", completed: "Completed" };

/**
 * A form that saves through POST /api/life. `compose` (2026-11-26, user: "forms feel stiff and nerdy — softer, simpler"):
 * a writing card with no field labels — a large title line and a body that reads like paper — and 취소 | 저장 at the foot.
 */
export function CreateForm({ type, label, button, children, onDone, onCancel, compose = false }: { type: string; label: string; button: string; children: ReactNode; onDone?: () => void; onCancel?: () => void; compose?: boolean }) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(null); setPending(true);
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...values, type }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage({ tone: "error", text: t("Couldn’t save. Check what you entered.", "저장하지 못했어요. 입력한 내용을 확인해 주세요.") }); void result; return; }
      form.reset(); setMessage({ tone: "ok", text: t("Saved.", "저장했어요.") }); window.dispatchEvent(new Event("yongju-private-refresh")); onDone?.();
    } catch { setMessage({ tone: "error", text: t("The connection dropped. Try again.", "연결이 끊겼어요. 다시 시도해 주세요.") }); }
    finally { setPending(false); }
  }
  return <form onSubmit={submit} className={`v2-form v2-create-form${compose ? " v2-compose" : ""}`}>
    {compose ? <h3 className="v2-sr-only">{label}</h3> : <h3 className="v2-section-label">{label}</h3>}
    {children}
    <div className="v2-form-actions">
      {onCancel && <button type="button" className="v2-btn v2-btn-ghost" disabled={pending} onClick={onCancel}>{t("Cancel", "취소")}</button>}
      <button type="submit" disabled={pending} className="v2-btn v2-btn-primary">{pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : compose ? null : <Plus size={16} aria-hidden="true" />}{pending ? t("Saving…", "저장 중…") : button}</button>
    </div>
    {message && <p role={message.tone === "error" ? "alert" : "status"} className={`v2-status ${message.tone === "error" ? "v2-status-error" : ""}`}>{message.text}</p>}
  </form>;
}

export function Field({ name, label, placeholder, type = "text", required, defaultValue, autoFocus }: { name: string; label: string; placeholder?: string; type?: string; required?: boolean; defaultValue?: string; autoFocus?: boolean }) {
  return <label className="v2-label">{label}<input name={name} type={type} required={required} defaultValue={defaultValue} autoFocus={autoFocus} placeholder={placeholder} maxLength={type === "date" ? undefined : name === "name" ? 80 : name === "description" ? 1500 : 160} className="v2-control" /></label>;
}

export function TextAreaField({ name, label, placeholder, required }: { name: string; label: string; placeholder?: string; required?: boolean }) {
  return <label className="v2-label">{label}<textarea name={name} required={required} maxLength={5000} rows={5} placeholder={placeholder} className="v2-control" /></label>;
}

export function SelectField({ name, label, options, placeholder }: { name: string; label: string; options: Array<{ id: string; name: string }>; placeholder: string }) {
  return <label className="v2-label">{label}<select name={name} defaultValue="" className="v2-control"><option value="">{placeholder}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>;
}

export function DomainRow({ domain, goals }: { domain: Domain; goals: Goal[] }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(domain.name);
  const [message, setMessage] = useState("");
  async function update(body: { name?: string; archive?: boolean }) {
    setMessage("");
    try {
      const response = await fetch(`/api/life/domains/${encodeURIComponent(domain.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage(result.error ?? "Couldn’t change it."); return false; }
      window.dispatchEvent(new Event("yongju-private-refresh")); setEditing(false); return true;
    } catch { setMessage("Check the connection and try again."); return false; }
  }
  if (domain.archivedAt) return <article className="v2-row v2-meta"><span>{domain.name} · archived</span></article>;
  return <article className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <div><p className="v2-text" style={{ fontWeight: 500 }}>{domain.name}</p><p className="v2-meta" style={{ margin: 0 }}>{goals.length} goals</p></div>
      <div style={{ display: "flex", gap: 4 }}>
        <button type="button" className="v2-btn v2-btn-ghost" onClick={() => setEditing((value) => !value)}>Rename</button>
        <button type="button" className="v2-btn v2-btn-ghost" onClick={() => { if (window.confirm("Archive this area? Linked goals and records are kept.")) void update({ archive: true }); }}><Archive size={14} aria-hidden="true" />Archive</button>
      </div>
    </div>
    {editing && <div className="v2-form-actions"><input aria-label="Area name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="v2-control" style={{ flex: 1, minWidth: 160 }} /><button type="button" className="v2-btn v2-btn-primary" onClick={() => void update({ name })}>Save</button><button type="button" className="v2-btn" onClick={() => setEditing(false)}>Cancel</button></div>}
    {message && <p role="status" className="v2-status v2-status-error">{message}</p>}
  </article>;
}

export function GoalRow({ goal, domains }: { goal: Goal; domains: Domain[] }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(goal.title);
  const [description, setDescription] = useState(goal.description ?? "");
  const [domainId, setDomainId] = useState(goal.domainId ?? "");
  const [targetDate, setTargetDate] = useState(goal.targetDate ?? "");
  const [status, setStatus] = useState(goal.status);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function update(changes: Record<string, unknown>) {
    setPending(true); setMessage("");
    try {
      const response = await fetch(`/api/goals/${encodeURIComponent(goal.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: goal.updatedAt, ...changes }) });
      const body = await response.json() as { code?: string };
      if (!response.ok) { setMessage(body.code === "version_conflict" ? "It changed elsewhere. Check the latest and save again." : "Couldn’t save the goal."); return false; }
      setEditing(false); window.dispatchEvent(new Event("yongju-private-refresh")); return true;
    } catch { setMessage("The connection dropped. Try again."); return false; }
    finally { setPending(false); }
  }
  return <article className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
    <div className="v2-row-main"><p className="v2-text" style={{ fontWeight: 500 }}>{goal.title}{goal.archivedAt ? " · archived" : ""}</p><p className="v2-meta v2-num" style={{ margin: "2px 0 0" }}>{[goal.targetDate ? `by ${goal.targetDate}` : "No date", goalStatus[goal.status] ?? goal.status, domains.find(domain => domain.id === goal.domainId)?.name].filter(Boolean).join(" · ")}</p>{goal.description && <p className="v2-body" style={{ marginTop: 4 }}>{goal.description}</p>}</div>
    <div className="v2-form-actions">
      {!goal.archivedAt && <button className="v2-btn" type="button" onClick={() => setEditing(value => !value)}>{editing ? "Close edit" : "Edit goal"}</button>}
      <button className="v2-btn" type="button" disabled={pending} onClick={() => void update({ archived: !goal.archivedAt })}>{goal.archivedAt ? "Restore goal" : "Archive goal"}</button>
    </div>
    {editing && <form className="v2-form" onSubmit={event => { event.preventDefault(); void update({ title, description, domainId: domainId || null, targetDate: targetDate || null, status }); }}>
      <label className="v2-label">Goal<input className="v2-control" value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required /></label>
      <label className="v2-label">Description<textarea className="v2-control" value={description} onChange={event => setDescription(event.target.value)} maxLength={1500} rows={3} /></label>
      <label className="v2-label">Area<select className="v2-control" value={domainId} onChange={event => setDomainId(event.target.value)}><option value="">No area</option>{domains.filter(domain => !domain.archivedAt).map(domain => <option key={domain.id} value={domain.id}>{domain.name}</option>)}</select></label>
      <label className="v2-label">Target date<input className="v2-control" type="date" value={targetDate} onChange={event => setTargetDate(event.target.value)} /></label>
      <label className="v2-label">Status<select className="v2-control" value={status} onChange={event => setStatus(event.target.value)}><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label>
      <button className="v2-btn v2-btn-primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save goal"}</button>
    </form>}
    {message && <p role="alert" className="v2-status v2-status-error">{message}</p>}
  </article>;
}

export function Empty({ title, detail }: { title: string; detail?: string }) {
  return <p className="v2-empty"><strong>{title}</strong>{detail}</p>;
}

// Provenance is internal bookkeeping; it is no longer shown as a badge (UI direction 2026-11-22: no explanatory labels).
export function ProvenanceBadge(props: { value?: string }) {
  void props;
  return null;
}
