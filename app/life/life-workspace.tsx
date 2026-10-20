"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Archive, CalendarDays, LoaderCircle, Plus, X } from "lucide-react";
import Link from "next/link";
import { ArchiveNoteButton, useNoteArchive } from "@/app/components/note-archive-actions";
import { StatusBadge } from "@/app/components/v2/ui";
import ExecutionPanel from "@/app/components/v2/project/execution-panel";
import NextActionSummary from "@/app/components/v2/project/next-action-summary";

type Domain = { id: string; name: string; archivedAt: string | null };
type Goal = { id: string; domainId: string | null; title: string; description: string | null; targetDate: string | null; status: string; updatedAt: string; archivedAt: string | null; provenance:string };
type Project = { id: string; goalId: string | null; title: string; description: string | null; status: string; targetDate: string | null; updatedAt: string; archivedAt: string | null; provenance:string };
type Entry = { id: string; occurredAt: string; title: string; body: string; goalId: string | null; projectId: string | null; sourceType: string; createdAt: string; provenance:string };

const goalStatus: Record<string, string> = { active: "진행 중", paused: "일시 중지", completed: "완료" };
const projectStatus: Record<string, { label: string; tone: "primary" | "neutral" | "done" }> = {
  active: { label: "진행 중", tone: "primary" }, paused: { label: "대기", tone: "neutral" }, completed: { label: "완료", tone: "done" },
};

export type LifeTab = "projects" | "goals" | "footsteps";

/** The three project tabs. Each owns one add button that opens its form in place (also opened by ?new=…). */
export default function LifeWorkspace({ tab, data, footprint, create, focusProject }: { tab: LifeTab; data: { domains: Domain[]; goals: Goal[]; projects: Project[]; journal: Entry[] }; footprint: Entry[]; create: string | null; focusProject: string | null }) {
  const archiveState = useNoteArchive();
  const [open, setOpen] = useState<string | null>(create);
  useEffect(() => {
    if (!focusProject) return;
    const node = document.querySelector(`[data-project-id="${CSS.escape(focusProject)}"]`);
    node?.scrollIntoView({ block: "start" });
  }, [focusProject, data.projects.length]);
  const toggle = (key: string) => setOpen(current => current === key ? null : key);
  const live = data.projects.filter(project => !project.archivedAt);
  const archived = data.projects.filter(project => project.archivedAt);

  if (tab === "projects") return (
    <section className="v2-tab-section" aria-labelledby="projects-h">
      <TabHead id="projects-h" title="프로젝트" detail="상태·다음 행동·실행 예정일은 각 프로젝트의 실행 상태에서 바꿉니다." action={<AddButton open={open === "project"} label="프로젝트 추가" onClick={() => toggle("project")} />} />
      {open === "project" && <CreateForm type="project" label="새 프로젝트" button="프로젝트 저장" onDone={() => setOpen(null)}>
        <Field name="title" label="프로젝트 이름" placeholder="예: CVD 장비 핵심 용어 익히기" required autoFocus />
        <SelectField name="goalId" label="연결할 목표 (선택)" options={data.goals.filter(goal => !goal.archivedAt).map(({ id, title }) => ({ id, name: title }))} placeholder="목표 없이 시작" />
        <Field name="description" label="프로젝트 설명 (선택)" placeholder="무엇을 해내려는 프로젝트인가요?" />
      </CreateForm>}
      <div className="v2-list">
        {live.length === 0 ? <Empty title="아직 프로젝트가 없습니다" detail="'프로젝트 추가'로 첫 프로젝트를 만들면 다음 행동과 기록을 연결할 수 있습니다." /> : live.map(project => <ProjectRow key={project.id} project={project} goals={data.goals} focused={project.id === focusProject} />)}
      </div>
      {archived.length > 0 && <details className="v2-details"><summary>보관한 프로젝트 {archived.length}개</summary><div className="v2-list">{archived.map(project => <ProjectRow key={project.id} project={project} goals={data.goals} focused={false} />)}</div></details>}
    </section>
  );

  if (tab === "goals") return (
    <section className="v2-tab-section" aria-labelledby="goals-h">
      <TabHead id="goals-h" title="영역·목표" detail="이루고 싶은 결과와 목표 날짜입니다. 목표 날짜는 홈의 '지금 할 일'과 캘린더에 쓰입니다." action={<span className="v2-quick-row"><AddButton open={open === "goal"} label="목표 추가" onClick={() => toggle("goal")} /><button type="button" className="v2-btn" aria-expanded={open === "domain"} onClick={() => toggle("domain")}>영역 추가</button></span>} />
      {open === "goal" && <CreateForm type="goal" label="새 목표" button="목표 저장" onDone={() => setOpen(null)}>
        <Field name="title" label="목표" placeholder="이루고 싶은 결과" required autoFocus />
        <Field name="targetDate" label="목표 날짜 (선택)" type="date" />
        <SelectField name="domainId" label="삶의 영역 (선택)" options={data.domains.filter((item) => !item.archivedAt).map(({ id, name }) => ({ id, name }))} placeholder="영역 선택" />
        <Field name="description" label="성공의 모습 (선택)" placeholder="어떤 상태가 되면 달성인가요?" />
      </CreateForm>}
      {open === "domain" && <CreateForm type="domain" label="새 영역" button="영역 저장" onDone={() => setOpen(null)}><Field name="name" label="영역 이름" placeholder="예: 학습과 역량" required autoFocus /></CreateForm>}
      <h3 className="v2-section-label">목표</h3>
      <div className="v2-list">{data.goals.length === 0 ? <Empty title="아직 목표가 없습니다" detail="'목표 추가'로 목표와 날짜를 정해 보세요." /> : data.goals.map((goal) => <GoalRow key={goal.id} goal={goal} domains={data.domains} />)}</div>
      <h3 className="v2-section-label">삶의 영역</h3>
      <div className="v2-list">{data.domains.length === 0 ? <Empty title="아직 삶의 영역이 없습니다" detail="커리어, 학습, 건강 등 원하는 이름으로 영역을 만들 수 있습니다." /> : data.domains.map((domain) => <DomainRow key={domain.id} domain={domain} goals={data.goals.filter((goal) => goal.domainId === domain.id)} />)}</div>
    </section>
  );

  return (
    <section className="v2-tab-section" aria-labelledby="footsteps-h">
      <TabHead id="footsteps-h" title="발자취" detail="한 일과 배운 점을 날짜순으로 남깁니다. 메모는 지우지 않고 보관하며, 보관함에서 복원할 수 있습니다." action={<AddButton open={open === "journal"} label="기록 추가" onClick={() => toggle("journal")} />} />
      {open === "journal" && <CreateForm type="journal" label="오늘 기록하기" button="발자취 저장" onDone={() => setOpen(null)}>
        <Field name="title" label="오늘 남길 제목" placeholder="예: 장비 교육에서 알게 된 점" required autoFocus />
        <Field name="occurredAt" label="날짜" type="date" defaultValue={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date())} required />
        <SelectField name="goalId" label="연결할 목표 (선택)" options={data.goals.map(({ id, title }) => ({ id, name: title }))} placeholder="목표 선택" />
        <SelectField name="projectId" label="연결할 프로젝트 (선택)" options={data.projects.map(({ id, title }) => ({ id, name: title }))} placeholder="프로젝트 선택" />
        <TextAreaField name="body" label="무엇을 했고, 무엇을 배웠나요?" placeholder="사실과 느낀 점, 다음 행동을 적어 보세요." required />
      </CreateForm>}
      <div className="v2-section-head"><h3 className="v2-section-label">시간순 기록</h3><Link href="/archive" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>메모 보관함</Link></div>
      {archiveState.feedback}
      <div className="v2-list">
        {footprint.length === 0 ? <Empty title="아직 쌓인 발자취가 없습니다" detail="첫 기록을 남기면 이곳에서 다시 볼 수 있습니다." /> : footprint.map((entry) => <article key={`${entry.sourceType}-${entry.id}`} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, width: "100%" }}>
            <time className="v2-meta v2-num" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CalendarDays size={13} aria-hidden="true" />{entry.occurredAt}</time>
            {entry.sourceType === "lam_journal" && <StatusBadge tone="learn">Lam 학습 기록</StatusBadge>}
            {entry.provenance !== "user_authored" && <ProvenanceBadge value={entry.provenance}/>}
          </div>
          <h4 className="v2-text" style={{ margin: 0, fontWeight: 700 }}>{entry.title}</h4>
          <p className="v2-body">{entry.body}</p>
          {entry.sourceType !== "lam_journal" && <div style={{ alignSelf: "flex-end" }}><ArchiveNoteButton id={entry.id} title={entry.title} {...archiveState} /></div>}
          {entry.sourceType === "lam_journal" && <Link href={`/lam-journal#${entry.id}`} className="v2-text-link" style={{ alignSelf: "flex-end" }}>Lam 학습에서 보기</Link>}
        </article>)}
      </div>
    </section>
  );
}

function TabHead({ id, title, detail, action }: { id: string; title: string; detail: string; action: ReactNode }) {
  return <div className="v2-tab-head"><div style={{ minWidth: 0 }}><h2 id={id} className="v2-h2">{title}</h2><p className="v2-meta" style={{ margin: "2px 0 0" }}>{detail}</p></div>{action}</div>;
}

function AddButton({ open, label, onClick }: { open: boolean; label: string; onClick: () => void }) {
  return <button type="button" className="v2-btn v2-btn-primary" aria-expanded={open} onClick={onClick}>{open ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{open ? "닫기" : label}</button>;
}

function ProjectRow({ project, goals, focused }: { project: Project; goals: Goal[]; focused: boolean }) {
  const goal = goals.find((item) => item.id === project.goalId);
  return <article data-project-id={project.id} data-focused={focused || undefined} className="v2-row v2-project-row">
    <div className="v2-row-main">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}><h3 className="v2-text" style={{ fontWeight: 700 }}>{project.title}</h3><StatusBadge tone={projectStatus[project.status]?.tone ?? "neutral"}>{project.archivedAt ? "보관됨" : projectStatus[project.status]?.label ?? project.status}</StatusBadge></div>
      <p className="v2-meta" style={{ margin: "2px 0 0" }}>{goal ? `${goal.title} · ` : ""}<NextActionSummary projectId={project.id} /></p>
      {project.description && <p className="v2-body" style={{ marginTop: 4 }}>{project.description}</p>}
      <ExecutionPanel project={project} goals={goals} defaultOpen={focused} />
    </div>
  </article>;
}

function CreateForm({ type, label, button, children, onDone }: { type: string; label: string; button: string; children: ReactNode; onDone?: () => void }) {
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

function Field({ name, label, placeholder, type = "text", required, defaultValue, autoFocus }: { name: string; label: string; placeholder?: string; type?: string; required?: boolean; defaultValue?: string; autoFocus?: boolean }) {
  return <label className="v2-label">{label}<input name={name} type={type} required={required} defaultValue={defaultValue} autoFocus={autoFocus} placeholder={placeholder} maxLength={type === "date" ? undefined : name === "name" ? 80 : name === "description" ? 1500 : 160} className="v2-control" /></label>;
}

function TextAreaField({ name, label, placeholder, required }: { name: string; label: string; placeholder?: string; required?: boolean }) {
  return <label className="v2-label">{label}<textarea name={name} required={required} maxLength={5000} rows={5} placeholder={placeholder} className="v2-control" /></label>;
}

function SelectField({ name, label, options, placeholder }: { name: string; label: string; options: Array<{ id: string; name: string }>; placeholder: string }) {
  return <label className="v2-label">{label}<select name={name} defaultValue="" className="v2-control"><option value="">{placeholder}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>;
}

function DomainRow({ domain, goals }: { domain: Domain; goals: Goal[] }) {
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

function GoalRow({ goal, domains }: { goal: Goal; domains: Domain[] }) {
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

function SectionHeading({ title, detail }: { title: string; detail: string }) {
  return <div><h2 className="v2-h2">{title}</h2><p className="v2-meta" style={{ margin: "2px 0 0" }}>{detail}</p></div>;
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return <p className="v2-empty"><strong>{title}</strong>{detail}</p>;
}

function ProvenanceBadge({ value }: { value?: string }) {
  return <StatusBadge tone={value === "user_authored" ? "done" : "unverified"}>{value === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>;
}
