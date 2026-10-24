"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type Fields = { kind: string; title: string; receivedOn: string; topic: string; sourceRef: string; summary: string; body: string };
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const EMPTY: Fields = { kind: "other", title: "", receivedOn: TODAY, topic: "", sourceRef: "", summary: "", body: "" };

/**
 * Manual owner-scoped capture through the existing library API. Never fetches the supplied original URL.
 * UX-18: lives in a project's materials (no longer on Home) and links the new material to that project.
 */
export default function LibraryCapture({ projectId }: { projectId?: string }) {
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ message: string; error?: boolean }>({ message: "Paste the text or a link to it. Links aren’t opened or checked." });
  const set = (key: keyof Fields, value: string) => setFields(previous => ({ ...previous, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (saving) return;
    setSaving(true); setStatus({ message: "Saving…" });
    try {
      const response = await fetch("/api/library", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...fields, ...(projectId ? { projectId } : {}), topic: fields.topic || null, sourceRef: fields.sourceRef || null, summary: fields.summary || null, body: fields.body || null }) });
      const result = await response.json().catch(() => null) as { item?: { id: string }; duplicateId?: string; error?: string } | null;
      if (response.status === 409 && result?.duplicateId) { router.push(`/library/${encodeURIComponent(result.duplicateId)}`); return; }
      if (!response.ok || !result?.item?.id) throw new Error(result?.error ?? "Couldn’t save. What you typed is kept.");
      router.push(`/library/${encodeURIComponent(result.item.id)}`); router.refresh();
    } catch (error) { setStatus({ message: error instanceof Error ? error.message : "Couldn’t save. What you typed is kept.", error: true }); }
    finally { setSaving(false); }
  }

  return <details className="v2-details v2-inline-panel">
    <summary>Save a material</summary>
    <form onSubmit={submit} className="v2-settings">
      <div className="v2-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
        <Field label="Type"><select className="v2-control" value={fields.kind} onChange={event => set("kind", event.target.value)}><option value="learning_sheet">Lesson</option><option value="briefing">Briefing</option><option value="research">Research</option><option value="other">Other</option></select></Field>
        <Field label="Received on"><input className="v2-control" type="date" required value={fields.receivedOn} onChange={event => set("receivedOn", event.target.value)} /></Field>
      </div>
      <Field label="Title"><input className="v2-control" required maxLength={200} value={fields.title} onChange={event => set("title", event.target.value)} /></Field>
      <Field label="Topic"><input className="v2-control" maxLength={80} value={fields.topic} onChange={event => set("topic", event.target.value)} /></Field>
      <Field label="Link (optional)"><input className="v2-control" type="url" placeholder="https://…" value={fields.sourceRef} onChange={event => set("sourceRef", event.target.value)} /></Field>
      <Field label="Summary (optional)"><textarea className="v2-control" rows={3} maxLength={4000} value={fields.summary} onChange={event => set("summary", event.target.value)} /></Field>
      <Field label="Text"><textarea className="v2-control" rows={5} maxLength={40000} value={fields.body} onChange={event => set("body", event.target.value)} /></Field>
      <div className="v2-form-actions"><span role="status" aria-live="polite" className={status.error ? "v2-alert v2-alert-danger" : "v2-meta"}>{status.message}</span><button type="submit" className="v2-btn v2-btn-primary" disabled={saving}>{saving ? "Saving…" : "Save material"}</button></div>
    </form>
  </details>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="v2-label" style={{ display: "grid", gap: 6 }}>{label}{children}</label>; }
