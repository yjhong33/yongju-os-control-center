"use client";

import { useRouter } from "next/navigation";
import { FormEvent, ReactNode, useState } from "react";
import { Archive, CalendarDays, LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { ArchiveNoteButton, useNoteArchive } from "@/app/components/note-archive-actions";
import { StatusBadge } from "@/app/components/v2/ui";
import ExecutionPanel from "@/app/components/v2/project/execution-panel";
import NextActionSummary from "@/app/components/v2/project/next-action-summary";

type Domain = { id: string; name: string; archivedAt: string | null };
type Goal = { id: string; domainId: string | null; title: string; description: string | null; targetDate: string | null; status: string; updatedAt: string; archivedAt: string | null; provenance:string };
type Project = { id: string; goalId: string | null; title: string; description: string | null; status: string; targetDate: string | null; updatedAt: string; archivedAt: string | null; provenance:string };
type Entry = { id: string; occurredAt: string; title: string; body: string; goalId: string | null; projectId: string | null; sourceType: string; createdAt: string; provenance:string };

const projectStatus: Record<string, { label: string; tone: "primary" | "neutral" | "done" }> = {
  active: { label: "진행 중", tone: "primary" }, paused: { label: "대기", tone: "neutral" }, completed: { label: "완료", tone: "done" },
};

export default function LifeWorkspace({ data, footprint }: { data: { domains: Domain[]; goals: Goal[]; projects: Project[]; journal: Entry[] }; footprint: Entry[] }) {
  const archiveState = useNoteArchive();
  return (
    <div className="v2-grid v2-grid-split">
      <div className="v2-stack">
        <section id="projects" className="v2-panel" style={{ scrollMarginTop: 20 }}>
          <SectionHeading title="프로젝트" detail="목표를 앞으로 움직일 프로젝트입니다. 상태·다음 행동·실행 예정일은 각 프로젝트의 실행 상태에서 바꿉니다." />
          <div>
            {data.projects.length === 0 ? <Empty title="아직 프로젝트가 없습니다" detail="아래 프로젝트 추가에서 첫 프로젝트를 만들면 목표와 기록을 연결할 수 있습니다." /> : data.projects.map((project) => <article key={project.id} data-project-id={project.id} className="v2-row" style={{ alignItems: "flex-start" }}>
              <div className="v2-row-main">
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}><h3 className="v2-text" style={{ fontWeight: 700 }}>{project.title}</h3><StatusBadge tone={projectStatus[project.status]?.tone ?? "neutral"}>{project.archivedAt ? "보관됨" : projectStatus[project.status]?.label ?? project.status}</StatusBadge><ProvenanceBadge value={project.provenance}/></div>
                <p className="v2-meta" style={{ margin: "2px 0 0" }}>{data.goals.find((goal) => goal.id === project.goalId)?.title ?? "목표 미연결"} · <NextActionSummary projectId={project.id} /></p>
                {project.description && <p className="v2-body" style={{ marginTop: 4 }}>{project.description}</p>}
                <ExecutionPanel project={project} goals={data.goals} />
              </div>
            </article>)}
          </div>
          <CreateForm type="project" label="프로젝트 추가" button="프로젝트 저장">
            <Field name="title" label="프로젝트 이름" placeholder="예: CVD 장비 핵심 용어 익히기" required />
            <SelectField name="goalId" label="연결할 목표 (선택)" options={data.goals.map(({ id, title }) => ({ id, name: title }))} placeholder="목표 없이 시작" />
            <Field name="description" label="프로젝트 설명 (선택)" placeholder="무엇을 해내려는 프로젝트인가요?" />
          </CreateForm>
        </section>

        <section id="goals" className="v2-panel" style={{ scrollMarginTop: 20 }}>
          <SectionHeading title="영역과 목표" detail="원하는 삶의 영역과 이루고 싶은 결과를 정리합니다. 목표 날짜는 홈의 '지금 할 일'에 쓰입니다." />
          <div>
            {data.domains.length === 0 ? <Empty title="아직 삶의 영역이 없습니다" detail="커리어, 학습, 건강 등 원하는 이름으로 첫 영역을 만들어 보세요." /> : data.domains.map((domain) => <DomainRow key={domain.id} domain={domain} goals={data.goals.filter((goal) => goal.domainId === domain.id)} />)}
          </div>
          {data.goals.length > 0 && <div><h3 className="v2-section-label" style={{ margin: "4px 0" }}>목표 목록</h3>{data.goals.map((goal) => <GoalRow key={goal.id} goal={goal} domains={data.domains} />)}</div>}
          <details className="v2-details">
            <summary>영역·목표 추가</summary>
            <div className="v2-stack" style={{ gap: 12 }}>
              <CreateForm type="domain" label="영역 만들기" button="영역 저장"><Field name="name" label="영역 이름" placeholder="예: 학습과 역량" required /></CreateForm>
              <CreateForm type="goal" label="목표 추가" button="목표 저장">
                <Field name="title" label="목표" placeholder="이루고 싶은 결과" required />
                <SelectField name="domainId" label="삶의 영역" options={data.domains.filter((item) => !item.archivedAt).map(({ id, name }) => ({ id, name }))} placeholder="영역 선택" />
                <Field name="targetDate" label="목표 날짜 (선택)" type="date" />
                <Field name="description" label="성공의 모습 (선택)" placeholder="어떤 상태가 되면 달성인가요?" />
              </CreateForm>
            </div>
          </details>
        </section>
      </div>

      <div className="v2-stack">
        <section id="footsteps" className="v2-panel" style={{ scrollMarginTop: 20 }}>
          <SectionHeading title="나의 발자취" detail="한 일과 배운 점을 날짜순으로 남깁니다. 메모는 지우지 않고 보관하며, 보관함에서 복원할 수 있습니다." />
          <CreateForm type="journal" label="오늘 기록하기" button="발자취 저장">
            <Field name="title" label="오늘 남길 제목" placeholder="예: 장비 교육에서 알게 된 점" required />
            <Field name="occurredAt" label="날짜" type="date" defaultValue={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date())} required />
            <SelectField name="goalId" label="연결할 목표 (선택)" options={data.goals.map(({ id, title }) => ({ id, name: title }))} placeholder="목표 선택" />
            <SelectField name="projectId" label="연결할 프로젝트 (선택)" options={data.projects.map(({ id, title }) => ({ id, name: title }))} placeholder="프로젝트 선택" />
            <TextAreaField name="body" label="무엇을 했고, 무엇을 배웠나요?" placeholder="사실과 느낀 점, 다음 행동을 적어 보세요." required />
          </CreateForm>
          <div className="v2-section-head"><h3 className="v2-section-label">시간순 기록</h3><Link href="/archive" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>메모 보관함</Link></div>
          {archiveState.feedback}
          <div>
            {footprint.length === 0 ? <Empty title="아직 쌓인 발자취가 없습니다" detail="첫 기록을 남기면 이곳에서 다시 볼 수 있습니다." /> : footprint.map((entry) => <article key={`${entry.sourceType}-${entry.id}`} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%" }}>
                <time className="v2-meta v2-num" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CalendarDays size={13} aria-hidden="true" />{entry.occurredAt}</time>
                <StatusBadge tone={entry.sourceType === "lam_journal" ? "learn" : "neutral"}>{entry.sourceType === "lam_journal" ? "Lam 학습일지 · 원본" : "내 기록"}</StatusBadge><ProvenanceBadge value={entry.provenance}/>
              </div>
              <h4 className="v2-text" style={{ margin: 0, fontWeight: 700 }}>{entry.title}</h4>
              <p className="v2-body">{entry.body}</p>
              {entry.sourceType !== "lam_journal" && <div style={{ alignSelf: "flex-end" }}><ArchiveNoteButton id={entry.id} title={entry.title} {...archiveState} /></div>}
            </article>)}
          </div>
        </section>
        <p className="v2-meta" style={{ margin: 0 }}>이전 AI 요청 기록은 <Link href="/workroom">보관함 › 이전 AI 기록</Link>에서 읽기 전용으로 볼 수 있습니다.</p>
      </div>
    </div>
  );
}

function CreateForm({ type, label, button, children }: { type: string; label: string; button: string; children: ReactNode }) {
  const router = useRouter();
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
      form.reset(); setMessage({ tone: "ok", text: "저장했습니다." }); router.refresh();
    } catch { setMessage({ tone: "error", text: "연결이 잠시 끊겼습니다. 입력 내용은 남아 있으니 다시 시도해 주세요." }); }
    finally { setPending(false); }
  }
  return <form onSubmit={submit} className="v2-form" style={{ padding: 14, borderRadius: 12, background: "var(--v2-bg)" }}><h3 className="v2-section-label">{label}</h3>{children}<div className="v2-form-actions"><button type="submit" disabled={pending} className="v2-btn v2-btn-primary">{pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{button}</button>{message && <p role="status" aria-live="polite" className={`v2-status ${message.tone === "error" ? "v2-status-error" : "v2-status-ok"}`}>{message.text}</p>}</div></form>;
}

function Field({ name, label, placeholder, type = "text", required, defaultValue }: { name: string; label: string; placeholder?: string; type?: string; required?: boolean; defaultValue?: string }) {
  return <label className="v2-label">{label}<input name={name} type={type} required={required} defaultValue={defaultValue} placeholder={placeholder} maxLength={type === "date" ? undefined : name === "name" ? 80 : name === "description" ? 1500 : 160} className="v2-control" /></label>;
}

function TextAreaField({ name, label, placeholder, required }: { name: string; label: string; placeholder?: string; required?: boolean }) {
  return <label className="v2-label">{label}<textarea name={name} required={required} maxLength={5000} rows={5} placeholder={placeholder} className="v2-control" /></label>;
}

function SelectField({ name, label, options, placeholder }: { name: string; label: string; options: Array<{ id: string; name: string }>; placeholder: string }) {
  return <label className="v2-label">{label}<select name={name} defaultValue="" className="v2-control"><option value="">{placeholder}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>;
}

function DomainRow({ domain, goals }: { domain: Domain; goals: Goal[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(domain.name);
  const [message, setMessage] = useState("");
  async function update(body: { name?: string; archive?: boolean }) {
    setMessage("");
    try {
      const response = await fetch(`/api/life/domains/${encodeURIComponent(domain.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage(result.error ?? "변경하지 못했습니다."); return false; }
      router.refresh(); setEditing(false); return true;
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

function GoalRow({ goal, domains }: { goal: Goal; domains: Domain[] }) {
  const router = useRouter();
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
      setEditing(false); router.refresh(); return true;
    } catch { setMessage("연결이 끊겼습니다. 입력한 내용은 남아 있으니 다시 시도해 주세요."); return false; }
    finally { setPending(false); }
  }
  return <article className="v2-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
    <div className="v2-row-main"><p className="v2-text" style={{ fontWeight: 500 }}>{goal.title}{goal.archivedAt ? " · 보관됨" : ""}</p><p className="v2-meta v2-num" style={{ margin: "2px 0 0" }}>{domains.find(domain => domain.id === goal.domainId)?.name ?? "영역 미연결"}{goal.targetDate ? ` · ${goal.targetDate}까지` : ""} · {goal.status} · {goal.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</p>{goal.description && <p className="v2-body" style={{ marginTop: 4 }}>{goal.description}</p>}</div>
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

function SectionHeading({ title, detail }: { title: string; detail: string }) {
  return <div><h2 className="v2-h2">{title}</h2><p className="v2-meta" style={{ margin: "2px 0 0" }}>{detail}</p></div>;
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return <p className="v2-empty"><strong>{title}</strong>{detail}</p>;
}

function ProvenanceBadge({ value }: { value?: string }) {
  return <StatusBadge tone={value === "user_authored" ? "done" : "unverified"}>{value === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>;
}
