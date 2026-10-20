"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type Fields = { kind: string; title: string; receivedOn: string; topic: string; sourceRef: string; summary: string; body: string };
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const EMPTY: Fields = { kind: "other", title: "", receivedOn: TODAY, topic: "", sourceRef: "", summary: "", body: "" };

/** Manual owner-scoped capture through the existing library API. Never fetches the supplied original URL. */
export default function LibraryCapture() {
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ message: string; error?: boolean }>({ message: "원문 또는 원문 링크를 입력하세요. 링크 접근 여부는 확인하지 않습니다." });
  const set = (key: keyof Fields, value: string) => setFields(previous => ({ ...previous, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (saving) return;
    setSaving(true); setStatus({ message: "저장 중…" });
    try {
      const response = await fetch("/api/library", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...fields, topic: fields.topic || null, sourceRef: fields.sourceRef || null, summary: fields.summary || null, body: fields.body || null }) });
      const result = await response.json().catch(() => null) as { item?: { id: string }; duplicateId?: string; error?: string } | null;
      if (response.status === 409 && result?.duplicateId) { router.push(`/library/${encodeURIComponent(result.duplicateId)}`); return; }
      if (!response.ok || !result?.item?.id) throw new Error(result?.error ?? "저장하지 못했습니다. 입력은 그대로 보존했습니다.");
      router.push(`/library/${encodeURIComponent(result.item.id)}`); router.refresh();
    } catch (error) { setStatus({ message: error instanceof Error ? error.message : "저장하지 못했습니다. 입력은 그대로 보존했습니다.", error: true }); }
    finally { setSaving(false); }
  }

  return <details className="v2-details v2-inline-panel">
    <summary>자료 직접 저장</summary>
    <form onSubmit={submit} className="v2-settings">
      <div className="v2-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
        <Field label="자료 종류"><select className="v2-control" value={fields.kind} onChange={event => set("kind", event.target.value)}><option value="learning_sheet">학습지</option><option value="briefing">브리핑</option><option value="research">리서치</option><option value="other">기타</option></select></Field>
        <Field label="받은 날짜"><input className="v2-control" type="date" required value={fields.receivedOn} onChange={event => set("receivedOn", event.target.value)} /></Field>
      </div>
      <Field label="제목"><input className="v2-control" required maxLength={200} value={fields.title} onChange={event => set("title", event.target.value)} /></Field>
      <Field label="주제"><input className="v2-control" maxLength={80} value={fields.topic} onChange={event => set("topic", event.target.value)} /></Field>
      <Field label="원문 링크 (선택)"><input className="v2-control" type="url" placeholder="https://…" value={fields.sourceRef} onChange={event => set("sourceRef", event.target.value)} /></Field>
      <Field label="요약 (선택)"><textarea className="v2-control" rows={3} maxLength={4000} value={fields.summary} onChange={event => set("summary", event.target.value)} /></Field>
      <Field label="저장할 원문"><textarea className="v2-control" rows={5} maxLength={40000} value={fields.body} onChange={event => set("body", event.target.value)} /></Field>
      <div className="v2-form-actions"><span role="status" aria-live="polite" className={status.error ? "v2-alert v2-alert-danger" : "v2-meta"}>{status.message}</span><button type="submit" className="v2-btn v2-btn-primary" disabled={saving}>{saving ? "저장 중…" : "자료 저장"}</button></div>
    </form>
  </details>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="v2-label" style={{ display: "grid", gap: 6 }}>{label}{children}</label>; }
