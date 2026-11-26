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
  const [status, setStatus] = useState<{ message: string; error?: boolean }>({ message: "" });
  const set = (key: keyof Fields, value: string) => setFields(previous => ({ ...previous, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (saving) return;
    setSaving(true); setStatus({ message: "" });
    try {
      const response = await fetch("/api/library", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...fields, ...(projectId ? { projectId } : {}), topic: fields.topic || null, sourceRef: fields.sourceRef || null, summary: fields.summary || null, body: fields.body || null }) });
      const result = await response.json().catch(() => null) as { item?: { id: string }; duplicateId?: string; error?: string } | null;
      if (response.status === 409 && result?.duplicateId) { router.push(`/library/${encodeURIComponent(result.duplicateId)}`); return; }
      if (!response.ok || !result?.item?.id) throw new Error("저장하지 못했어요. 다시 시도해 주세요.");
      router.push(`/library/${encodeURIComponent(result.item.id)}`); router.refresh();
    } catch (error) { setStatus({ message: error instanceof Error ? error.message : "저장하지 못했어요.", error: true }); }
    finally { setSaving(false); }
  }

  // 2026-11-26 (user: "today's notes need no date; softer forms"): saved today, so no date field; Korean; a compose card —
  // the kind as chips, a large title, the text like paper, and the optional bits below a hairline.
  const KINDS: Array<[string, string]> = [["learning_sheet", "학습"], ["briefing", "브리핑"], ["research", "리서치"], ["other", "기타"]];
  return <details className="v2-details v2-inline-panel">
    <summary>자료 저장</summary>
    <form onSubmit={submit} className="v2-form v2-create-form v2-compose">
      <div className="v2-compose-chips" role="radiogroup" aria-label="종류">{KINDS.map(([key, label]) =>
        <button key={key} type="button" role="radio" aria-checked={fields.kind === key} className="v2-30d-chip" onClick={() => set("kind", key)}>{label}</button>)}</div>
      <input className="v2-compose-title" required maxLength={200} value={fields.title} onChange={event => set("title", event.target.value)} placeholder="제목" aria-label="제목" />
      <textarea className="v2-compose-body" rows={5} maxLength={40000} value={fields.body} onChange={event => set("body", event.target.value)} placeholder="본문을 붙여 넣어 주세요" aria-label="본문" />
      <div className="v2-compose-more">
        <input className="v2-control" maxLength={80} value={fields.topic} onChange={event => set("topic", event.target.value)} placeholder="주제" aria-label="주제" />
        <input className="v2-control" type="url" value={fields.sourceRef} onChange={event => set("sourceRef", event.target.value)} placeholder="링크 https://…" aria-label="링크" />
        <textarea className="v2-control" rows={2} maxLength={4000} value={fields.summary} onChange={event => set("summary", event.target.value)} placeholder="요약" aria-label="요약" />
      </div>
      <div className="v2-form-actions">{status.message && <span role="status" aria-live="polite" className={status.error ? "v2-alert v2-alert-danger" : "v2-meta"}>{status.message}</span>}<button type="submit" className="v2-btn v2-btn-primary" disabled={saving}>{saving ? "저장 중…" : "저장"}</button></div>
    </form>
  </details>;
}
