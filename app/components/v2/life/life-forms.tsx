"use client";

import { FormEvent, ReactNode, useState } from "react";
import { Archive, LoaderCircle, Plus } from "lucide-react";
import { StatusBadge } from "@/app/components/v2/ui";

// Shared forms and rows for 목표·영역 (설정 › 추가 관리) and 프로젝트 추가. Moved from the old /life workspace (UX-02); behaviour unchanged.
export type Domain = { id: string; name: string; archivedAt: string | null };
export type Goal = { id: string; domainId: string | null; title: string; description: string | null; targetDate: string | null; status: string; updatedAt: string; archivedAt: string | null; provenance:string };
const goalStatus: Record<string, string> = { active: "진행 중", paused: "일시 중지", completed: "완료" };

export function CreateForm({ type, label, button, children, onDone }: { type: string; label: string; button: string; children: ReactNode; onDone?: () => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(null); setPending(true);
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...values, type }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage({ tone: "error", text: result.error ?? "저장하지 못했습니다. 입력 내용을 확인해 주세요." }); return; }
      form.reset(); setMessage({ tone: "ok", text: "저장했습니다." }); window.dispatchEvent(new Event("yongju-private-refresh")); onDone?.();
    } catch { setMessage({ tone: "error", text: "연결이 잠시 끊겼습니다. 입력 내용은 남아 있으니 다시 시도해 주세요." }); }
    finally { setPending(false); }
  }
  return <form onSubmit={submit} className="v2-form v2-create-form"><h3 className="v2-section-label">{label}</h3>{children}<div className="v2-form-actions"><button type="submit" disabled={pending} className="v2-btn v2-btn-primary">{pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{button}</button>{message && <p role="status" aria-live="polite" className={`v2-status ${message.tone === "error" ? "v2-status-error" : "v2-status-ok"}`}>{message.text}</p>}</div></form>;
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
      if (!response.ok) { setMessage(result.error ?? "변경하지 못했습니다."); return false; }
      window.dispatchEvent(new Event("yongju-private-refresh")); setEditing(false); return true;
    } catch { setMessage("연결을 확인하고 다시 시도해 주세요."); return false; }
  }
  if (domain.archivedAt) return <article className="v2-row v2-meta"><span>{domain.name} · 보관됨</span></article>;
  return <article className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <div><p className="v2-text" style={{ fontWeight: 500 }}>{domain.name}</p><p className="v2-meta" style={{ margin: 0 }}>목표 {goals.length}개</p></div>
      <div style={{ display: "flex", gap: 4 }}>
        <button type="button" className="v2-btn v2-btn-ghost" onClick={() => setEditing((value) => !value)}>이름 수정</button>
        <button type="button" className="v2-btn v2-btn-ghost" onClick={() => { if (window.confirm("이 영역을 보관할까요? 연결된 목표와 기록은 그대로 보존됩니다.")) void update({ archive: true }); }}><Archive size={14} aria-hidden="true" />보관</button>
      </div>
    </div>
    {editing && <div className="v2-form-actions"><input aria-label="영역 이름" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="v2-control" style={{ flex: 1, minWidth: 160 }} /><button type="button" className="v2-btn v2-btn-primary" onClick={() => void update({ name })}>저장</button><button type="button" className="v2-btn" onClick={() => setEditing(false)}>취소</button></div>}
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
      if (!response.ok) { setMessage(body.code === "version_conflict" ? "다른 곳에서 바뀌었습니다. 최신 화면을 확인하고 입력을 다시 저장해 주세요." : "목표를 저장하지 못했습니다. 입력 내용은 남아 있습니다."); return false; }
      setEditing(false); window.dispatchEvent(new Event("yongju-private-refresh")); return true;
    } catch { setMessage("연결이 끊겼습니다. 입력한 내용은 남아 있으니 다시 시도해 주세요."); return false; }
    finally { setPending(false); }
  }
  return <article className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
    <div className="v2-row-main"><p className="v2-text" style={{ fontWeight: 500 }}>{goal.title}{goal.archivedAt ? " · 보관됨" : ""}</p><p className="v2-meta v2-num" style={{ margin: "2px 0 0" }}>{[goal.targetDate ? `${goal.targetDate}까지` : "날짜 없음", goalStatus[goal.status] ?? goal.status, domains.find(domain => domain.id === goal.domainId)?.name, goal.provenance === "user_authored" ? null : "출처 미확인"].filter(Boolean).join(" · ")}</p>{goal.description && <p className="v2-body" style={{ marginTop: 4 }}>{goal.description}</p>}</div>
    <div className="v2-form-actions">
      {!goal.archivedAt && <button className="v2-btn" type="button" onClick={() => setEditing(value => !value)}>{editing ? "수정 닫기" : "목표 수정"}</button>}
      <button className="v2-btn" type="button" disabled={pending} onClick={() => void update({ archived: !goal.archivedAt })}>{goal.archivedAt ? "목표 복원" : "목표 보관"}</button>
    </div>
    {editing && <form className="v2-form" onSubmit={event => { event.preventDefault(); void update({ title, description, domainId: domainId || null, targetDate: targetDate || null, status }); }}>
      <label className="v2-label">목표<input className="v2-control" value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required /></label>
      <label className="v2-label">설명<textarea className="v2-control" value={description} onChange={event => setDescription(event.target.value)} maxLength={1500} rows={3} /></label>
      <label className="v2-label">영역<select className="v2-control" value={domainId} onChange={event => setDomainId(event.target.value)}><option value="">영역 미연결</option>{domains.filter(domain => !domain.archivedAt).map(domain => <option key={domain.id} value={domain.id}>{domain.name}</option>)}</select></label>
      <label className="v2-label">목표 날짜<input className="v2-control" type="date" value={targetDate} onChange={event => setTargetDate(event.target.value)} /></label>
      <label className="v2-label">상태<select className="v2-control" value={status} onChange={event => setStatus(event.target.value)}><option value="active">진행 중</option><option value="paused">일시 중지</option><option value="completed">완료</option></select></label>
      <button className="v2-btn v2-btn-primary" type="submit" disabled={pending}>{pending ? "저장 중…" : "목표 저장"}</button>
    </form>}
    {message && <p role="alert" className="v2-status v2-status-error">{message}</p>}
  </article>;
}

export function Empty({ title, detail }: { title: string; detail: string }) {
  return <p className="v2-empty"><strong>{title}</strong>{detail}</p>;
}

export function ProvenanceBadge({ value }: { value?: string }) {
  return <StatusBadge tone={value === "user_authored" ? "done" : "unverified"}>{value === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>;
}
