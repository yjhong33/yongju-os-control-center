"use client";

import { FormEvent, useEffect, useState } from "react";

type Step = { id: string; title: string; note: string | null; status: string; isNext: boolean; position: number; dueOn: string | null; revisitOn: string | null; waitReason: string | null; verification: string | null; evidence: { kind: string; ref: string | null; note: string | null } | null; archivedAt: string | null; version: string };
type StepResponse = { items: Step[]; nextStep: Step | null };
const labels: Record<string, string> = { todo: "할 일", doing: "진행 중", waiting: "대기", blocked: "막힘", done: "완료" };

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
  const load = () => fetch(endpoint, { cache: "no-store" }).then(async r => { const body = await r.json() as StepResponse & { code?: string }; if (!r.ok) throw new Error(body.code ?? "request_failed"); setItems(body.items); return body; }).catch(() => { setError("단계 목록을 불러오지 못했습니다. 입력 내용은 유지됩니다."); return null; });
  useEffect(() => { void load(); }, [endpoint]);

  async function add(event: FormEvent) {
    event.preventDefault(); setError(""); setPending(true);
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientId: crypto.randomUUID(), title, ...(dueOn ? { dueOn } : {}), makeNext: items.filter(s => !s.archivedAt).length === 0 }) });
      const body = await r.json() as { code?: string; item: Step }; if (!r.ok) throw new Error(body.code ?? "request_failed");
      setTitle(""); setDueOn(""); const refreshed = await load(); if (body.item.isNext) await onNextAction?.(refreshed?.nextStep?.title ?? null);
    } catch { setError("단계를 저장하지 못했습니다. 입력한 단계는 남아 있으니 다시 시도해 주세요."); }
    finally { setPending(false); }
  }

  async function change(step: Step, changes: Record<string, unknown>) {
    setError(""); setPending(true);
    try {
      const r = await fetch(`${endpoint}/${encodeURIComponent(step.id)}${changes.makeNext ? "/make-next" : ""}`, { method: changes.makeNext ? "POST" : "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(changes.makeNext ? {} : { expectedUpdatedAt: step.version, ...changes }) });
      const body = await r.json() as { code?: string }; if (!r.ok) throw new Error(body.code ?? "request_failed"); const refreshed = await load(); if (changes.makeNext || (step.isNext && (changes.status === "done" || changes.archived))) await onNextAction?.(refreshed?.nextStep?.title ?? null); return true;
    } catch (cause) { setError(cause instanceof Error && cause.message === "version_conflict" ? "다른 곳에서 단계가 바뀌었습니다. 최신 상태를 다시 읽었습니다." : "단계를 저장하지 못했습니다. 다시 시도해 주세요."); await load(); return false; }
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
    } catch { setError("단계 순서를 저장하지 못했습니다. 최신 목록을 다시 읽었습니다."); await load(); }
    finally { setPending(false); }
  }

  async function complete(step: Step) {
    const draft = evidence[step.id] ?? { kind: "text" as const, ref: "", note: "" };
    const payload = draft.kind ? { kind: draft.kind, ...(draft.kind === "text" ? {} : { ref: draft.ref }), ...(draft.note ? { note: draft.note } : {}) } : null;
    if (payload && draft.kind !== "text" && !draft.ref.trim()) { setError("선택한 증거의 참조 값을 입력해 주세요."); return; }
    const saved = await change(step, { status: "done", ...(payload ? { evidence: payload } : {}) });
    if (saved) setEvidence(current => { const next = { ...current }; delete next[step.id]; return next; });
  }

  return <section aria-label="프로젝트 단계" className="v2-stack" style={{ gap: 8 }}>
    <h3 className="v2-section-label" style={{ margin: 0 }}>목표를 움직이는 단계</h3>
    {activeItems.map((step, stepIndex) => <article key={step.id} className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <strong className="v2-text">{step.isNext ? "→ " : ""}{step.title}</strong>
        <span className="v2-meta">{labels[step.status] ?? step.status}{step.dueOn ? ` · 기한 ${step.dueOn}` : ""}{step.verification === "unverified" ? " · 확인 전" : ""}</span>
      </div>
      {step.note && <p className="v2-meta" style={{ margin: 0 }}>{step.note}</p>}
      {step.waitReason && <p className="v2-meta" style={{ margin: 0 }}>{step.waitReason}{step.revisitOn ? ` · 다시 볼 날 ${step.revisitOn}` : ""}</p>}
      {step.evidence && <p className="v2-meta" style={{ margin: 0 }}>완료 증거 · {step.evidence.note || step.evidence.ref || step.evidence.kind}</p>}
      {editing[step.id] && <div className="v2-form-actions">
        <label className="v2-label">단계 이름<input className="v2-control" maxLength={160} value={editing[step.id].title} onChange={event => setEditing(current => ({ ...current, [step.id]: { ...current[step.id], title: event.target.value } }))} /></label>
        <label className="v2-label">메모<textarea className="v2-control" maxLength={1500} value={editing[step.id].note} onChange={event => setEditing(current => ({ ...current, [step.id]: { ...current[step.id], note: event.target.value } }))} /></label>
        <label className="v2-label">기한<input className="v2-control" type="date" value={editing[step.id].dueOn} onChange={event => setEditing(current => ({ ...current, [step.id]: { ...current[step.id], dueOn: event.target.value } }))} /></label>
        <button className="v2-btn v2-btn-primary" type="button" disabled={pending || !editing[step.id].title.trim()} onClick={() => void change(step, { title: editing[step.id].title, note: editing[step.id].note || null, dueOn: editing[step.id].dueOn || null }).then(saved => { if (saved) setEditing(current => { const next = { ...current }; delete next[step.id]; return next; }); })}>단계 내용 저장</button>
        <button className="v2-btn" type="button" onClick={() => setEditing(current => { const next = { ...current }; delete next[step.id]; return next; })}>취소</button>
      </div>}
      {step.status !== "done" && evidence[step.id] && <div className="v2-form-actions">
        <label className="v2-label">완료 증거<select className="v2-control" value={evidence[step.id].kind} onChange={event => setEvidence(current => ({ ...current, [step.id]: { ...current[step.id], kind: event.target.value as typeof current[string]["kind"] } }))}><option value="text">짧은 설명</option><option value="note">메모 ID</option><option value="url">원문 URL</option><option value="library">자료 ID</option><option value="">증거 없이 완료</option></select></label>
        {evidence[step.id].kind && evidence[step.id].kind !== "text" && <label className="v2-label">참조 값<input className="v2-control" maxLength={2048} value={evidence[step.id].ref} onChange={event => setEvidence(current => ({ ...current, [step.id]: { ...current[step.id], ref: event.target.value } }))} /></label>}
        {evidence[step.id].kind && <label className="v2-label">설명 (선택)<input className="v2-control" maxLength={1000} value={evidence[step.id].note} onChange={event => setEvidence(current => ({ ...current, [step.id]: { ...current[step.id], note: event.target.value } }))} /></label>}
        <button className="v2-btn v2-btn-primary" type="button" disabled={pending} onClick={() => void complete(step)}>완료 기록</button>
        <button className="v2-btn" type="button" onClick={() => setEvidence(current => { const next = { ...current }; delete next[step.id]; return next; })}>취소</button>
      </div>}
      <div className="v2-form-actions">
        <button className="v2-btn" type="button" disabled={pending} onClick={() => setEditing(current => ({ ...current, [step.id]: { title: step.title, note: step.note ?? "", dueOn: step.dueOn ?? "" } }))}>단계 편집</button>
        <button className="v2-btn" type="button" disabled={pending || stepIndex === 0} onClick={() => void reorder(step, -1)}>위로</button>
        <button className="v2-btn" type="button" disabled={pending || stepIndex === activeItems.length - 1} onClick={() => void reorder(step, 1)}>아래로</button>
        {!step.isNext && step.status !== "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { makeNext: true })}>다음 행동으로 지정</button>}
        {step.status === "todo" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { status: "doing" })}>진행 시작</button>}
        {step.status === "doing" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { status: "todo" })}>할 일로 되돌리기</button>}
        {step.status !== "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => setWaiting(current => ({ ...current, [step.id]: { status: "waiting", reason: step.waitReason ?? "", revisitOn: step.revisitOn ?? "" } }))}>대기·막힘 설정</button>}
        {step.status !== "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => setEvidence(current => ({ ...current, [step.id]: current[step.id] ?? { kind: "text", ref: "", note: "" } }))}>단계 완료</button>}
        {step.status === "done" && <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { status: "todo" })}>완료 되돌리기</button>}
        <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { archived: true })}>단계 보관</button>
      </div>
      {waiting[step.id] && <div className="v2-form-actions">
        <label className="v2-label">상태<select className="v2-control" value={waiting[step.id].status} onChange={event => setWaiting(current => ({ ...current, [step.id]: { ...current[step.id], status: event.target.value as "waiting" | "blocked" } }))}><option value="waiting">대기</option><option value="blocked">막힘</option></select></label>
        <label className="v2-label">이유<input className="v2-control" maxLength={300} value={waiting[step.id].reason} onChange={event => setWaiting(current => ({ ...current, [step.id]: { ...current[step.id], reason: event.target.value } }))} /></label>
        <label className="v2-label">다시 볼 날<input className="v2-control" type="date" value={waiting[step.id].revisitOn} onChange={event => setWaiting(current => ({ ...current, [step.id]: { ...current[step.id], revisitOn: event.target.value } }))} /></label>
        <button className="v2-btn v2-btn-primary" type="button" disabled={pending || !waiting[step.id].reason.trim() || !waiting[step.id].revisitOn} onClick={() => void change(step, { status: waiting[step.id].status, waitReason: waiting[step.id].reason, revisitOn: waiting[step.id].revisitOn }).then(saved => { if (saved) setWaiting(current => { const next = { ...current }; delete next[step.id]; return next; }); })}>대기 상태 저장</button>
        <button className="v2-btn" type="button" onClick={() => setWaiting(current => { const next = { ...current }; delete next[step.id]; return next; })}>취소</button>
      </div>}
    </article>)}
    {items.filter(step => step.archivedAt).length > 0 && <details><summary>보관한 단계 {items.filter(step => step.archivedAt).length}개</summary><ul>{items.filter(step => step.archivedAt).map(step => <li key={step.id}>{step.title} <button className="v2-btn" type="button" disabled={pending} onClick={() => void change(step, { archived: false })}>복원</button></li>)}</ul></details>}
    <form className="v2-form" onSubmit={add}>
      <label className="v2-label">새 단계<input className="v2-control" value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required /></label>
      <label className="v2-label">단계 기한 (선택)<input className="v2-control" type="date" value={dueOn} onChange={event => setDueOn(event.target.value)} /></label>
      <button className="v2-btn" type="submit" disabled={pending || !title.trim()}>{pending ? "저장 중…" : "단계 추가"}</button>
    </form>
    {error && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>{error}</p>}
  </section>;
}
