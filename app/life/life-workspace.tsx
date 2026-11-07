"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, ReactNode, useState } from "react";
import { Archive, ArrowRight, CalendarDays, CircleDashed, FlaskConical, FolderKanban, History, LoaderCircle, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/button";

type Domain = { id: string; name: string; archivedAt: string | null };
type Goal = { id: string; domainId: string | null; title: string; description: string | null; targetDate: string | null; status: string };
type Project = { id: string; goalId: string | null; title: string; description: string | null; status: string };
type Entry = { id: string; occurredAt: string; title: string; body: string; goalId: string | null; projectId: string | null; sourceType: string; createdAt: string };

export default function LifeWorkspace({ data, footprint }: { data: { domains: Domain[]; goals: Goal[]; projects: Project[]; journal: Entry[] }; footprint: Entry[] }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
      <div className="space-y-6">
        <section id="goals" className="scroll-mt-5 rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
          <SectionHeading icon={<Target className="h-4 w-4" />} eyebrow="방향" title="영역과 목표" detail="원하는 삶의 영역과 이루고 싶은 결과를 정리합니다." />
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <CreateForm type="domain" label="영역 만들기" button="영역 저장"><Field name="name" label="영역 이름" placeholder="예: 학습과 역량" required /></CreateForm>
            <CreateForm type="goal" label="목표 추가" button="목표 저장">
              <Field name="title" label="목표" placeholder="이루고 싶은 결과" required />
              <SelectField name="domainId" label="삶의 영역" options={data.domains.filter((item) => !item.archivedAt).map(({ id, name }) => ({ id, name }))} placeholder="영역 선택" />
              <Field name="targetDate" label="목표 날짜 (선택)" type="date" />
              <Field name="description" label="성공의 모습 (선택)" placeholder="어떤 상태가 되면 달성인가요?" />
            </CreateForm>
          </div>
          <div className="mt-6 space-y-3">
            {data.domains.length === 0 ? <Empty title="아직 삶의 영역이 없습니다" detail="커리어, 학습, 건강 등 원하는 이름으로 첫 영역을 만들어 보세요." /> : data.domains.map((domain) => <DomainRow key={domain.id} domain={domain} goals={data.goals.filter((goal) => goal.domainId === domain.id)} />)}
          </div>
          {data.goals.length > 0 && <div className="mt-5 border-t border-white/8 pt-5"><h3 className="mb-3 text-sm font-medium text-slate-300">목표 목록</h3><div className="space-y-2">{data.goals.map((goal) => <article key={goal.id} className="flex items-start gap-3 rounded-xl bg-white/[.025] p-3"><CircleDashed className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" /><div className="min-w-0"><p className="font-medium text-slate-200">{goal.title}</p><p className="mt-1 text-sm text-slate-500">{data.domains.find((domain) => domain.id === goal.domainId)?.name ?? "영역 미지정"}{goal.targetDate ? ` · ${goal.targetDate}까지` : ""}</p>{goal.description && <p className="mt-2 text-sm leading-6 text-slate-400">{goal.description}</p>}</div></article>)}</div></div>}
        </section>

        <section id="projects" className="scroll-mt-5 rounded-3xl border border-white/8 bg-[#0b1729] p-5 sm:p-6">
          <SectionHeading icon={<FolderKanban className="h-4 w-4" />} eyebrow="실행" title="프로젝트" detail="목표를 앞으로 움직일 프로젝트를 추가합니다." />
          <div className="mt-5"><CreateForm type="project" label="프로젝트 추가" button="프로젝트 저장">
            <Field name="title" label="프로젝트 이름" placeholder="예: CVD 장비 핵심 용어 익히기" required />
            <SelectField name="goalId" label="연결할 목표 (선택)" options={data.goals.map(({ id, title }) => ({ id, name: title }))} placeholder="목표 없이 시작" />
            <Field name="description" label="프로젝트 설명 (선택)" placeholder="무엇을 해내려는 프로젝트인가요?" />
          </CreateForm></div>
          <Link href="/life/experiment" className="mt-5 flex min-h-16 items-center gap-3 rounded-2xl border border-cyan-300/25 bg-cyan-300/[.05] p-4 transition-colors hover:border-cyan-300/50 motion-reduce:transition-none">
            <FlaskConical aria-hidden className="h-5 w-5 shrink-0 text-cyan-300" />
            <span className="min-w-0 flex-1"><span className="block font-medium text-slate-100">10년 계획 · 첫 30일 실험</span><span className="mt-0.5 block text-sm text-slate-400">11.6 – 12.5 · Today · 습관 · 회고 · Insights</span></span>
            <span className="rounded-full bg-amber-300/14 px-2 py-1 text-[10px] font-extrabold tracking-[.06em] text-amber-300">DEMO</span>
            <ArrowRight aria-hidden className="h-4 w-4 text-slate-400" />
          </Link>
          <div className="mt-5 space-y-2">
            {data.projects.length === 0 ? <Empty title="진행 중인 프로젝트가 없습니다" detail="프로젝트를 만들면 목표와 기록을 한곳에서 따라갈 수 있습니다." /> : data.projects.map((project) => <article key={project.id} className="rounded-xl border border-white/6 bg-white/[.025] p-4"><div className="flex items-start gap-3"><FolderKanban className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" /><div><h3 className="font-medium text-slate-200">{project.title}</h3><p className="mt-1 text-sm text-slate-500">{data.goals.find((goal) => goal.id === project.goalId)?.title ?? "목표 미연결"}</p>{project.description && <p className="mt-2 text-sm leading-6 text-slate-400">{project.description}</p>}</div></div></article>)}
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section id="footsteps" className="scroll-mt-5 rounded-3xl border border-cyan-300/12 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,.08),transparent_42%),#0b1729] p-5 sm:p-6">
          <SectionHeading icon={<History className="h-4 w-4" />} eyebrow="기록" title="나의 발자취" detail="한 일과 배운 점을 날짜순으로 남깁니다." />
          <div className="mt-5"><CreateForm type="journal" label="오늘 기록하기" button="발자취 저장">
            <Field name="title" label="오늘 남길 제목" placeholder="예: 장비 교육에서 알게 된 점" required />
            <Field name="occurredAt" label="날짜" type="date" defaultValue={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date())} required />
            <SelectField name="goalId" label="연결할 목표 (선택)" options={data.goals.map(({ id, title }) => ({ id, name: title }))} placeholder="목표 선택" />
            <SelectField name="projectId" label="연결할 프로젝트 (선택)" options={data.projects.map(({ id, title }) => ({ id, name: title }))} placeholder="프로젝트 선택" />
            <TextAreaField name="body" label="무엇을 했고, 무엇을 배웠나요?" placeholder="사실과 느낀 점, 다음 행동을 적어 보세요." required />
          </CreateForm></div>
          <div className="mt-6 flex items-center justify-between gap-3"><h3 className="font-medium text-slate-200">시간순 기록</h3><span className="text-xs text-slate-500">최근 100개</span></div>
          <div className="mt-3 space-y-3">
            {footprint.length === 0 ? <Empty title="아직 쌓인 발자취가 없습니다" detail="첫 기록을 남기면 이곳에서 다시 볼 수 있습니다." /> : footprint.map((entry) => <article key={`${entry.sourceType}-${entry.id}`} className="rounded-2xl border border-white/7 bg-[#081426]/75 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><time className="inline-flex items-center gap-1.5 text-sm text-cyan-200"><CalendarDays className="h-3.5 w-3.5" />{entry.occurredAt}</time><span className={`rounded-full px-2.5 py-1 text-xs ${entry.sourceType === "lam_journal" ? "bg-indigo-300/10 text-indigo-200" : "bg-cyan-300/10 text-cyan-200"}`}>{entry.sourceType === "lam_journal" ? "Lam 학습일지 · 원본" : "내 기록"}</span></div><h4 className="mt-3 font-semibold text-slate-100">{entry.title}</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-400">{entry.body}</p></article>)}
          </div>
        </section>
        <div className="rounded-2xl border border-white/7 bg-white/[.025] p-4 text-sm leading-6 text-slate-400"><span className="font-medium text-slate-200">AI 작업실</span>에서 조사·문서 초안 같은 요청을 맡기고 검토할 수 있습니다. 일정 챙기기는 여기 발자취에 메모로 남겨 주세요.</div>
      </div>
    </div>
  );
}

function CreateForm({ type, label, button, children }: { type: string; label: string; button: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setPending(true);
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...values, type }) });
      const result = await response.json();
      if (!response.ok) { setMessage((typeof result === "object" && result !== null && "error" in result && typeof result.error === "string" ? result.error : undefined) ?? "저장하지 못했습니다. 입력 내용을 확인해 주세요."); return; }
      form.reset(); setMessage("저장했습니다."); router.refresh();
    } catch { setMessage("연결이 잠시 끊겼습니다. 입력 내용은 남아 있으니 다시 시도해 주세요."); }
    finally { setPending(false); }
  }
  return <form onSubmit={submit} className="rounded-2xl border border-white/7 bg-[#081426]/60 p-4"><h3 className="mb-3 text-sm font-semibold text-slate-200">{label}</h3><div className="space-y-3">{children}</div><div className="mt-4 flex flex-wrap items-center gap-3"><Button type="submit" disabled={pending} className="min-h-11 bg-cyan-300 text-[#07101f] hover:bg-cyan-200">{pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}{button}</Button>{message && <p role="status" aria-live="polite" className="text-sm text-slate-300">{message}</p>}</div></form>;
}

function Field({ name, label, placeholder, type = "text", required, defaultValue }: { name: string; label: string; placeholder?: string; type?: string; required?: boolean; defaultValue?: string }) {
  return <label className="block text-sm text-slate-300">{label}<input name={name} type={type} required={required} defaultValue={defaultValue} placeholder={placeholder} maxLength={type === "date" ? undefined : name === "name" ? 80 : name === "description" ? 1500 : 160} className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-300/15" /></label>;
}

function TextAreaField({ name, label, placeholder, required }: { name: string; label: string; placeholder?: string; required?: boolean }) {
  return <label className="block text-sm text-slate-300">{label}<textarea name={name} required={required} maxLength={5000} rows={5} placeholder={placeholder} className="mt-1.5 w-full resize-y rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base leading-6 text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none focus:ring-2 focus:ring-cyan-300/15" /></label>;
}

function SelectField({ name, label, options, placeholder }: { name: string; label: string; options: Array<{ id: string; name: string }>; placeholder: string }) {
  return <label className="block text-sm text-slate-300">{label}<select name={name} defaultValue="" className="mt-1.5 min-h-11 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base text-slate-100 focus:border-cyan-300/50 focus:outline-none"><option value="">{placeholder}</option>{options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>;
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
      const result = await response.json();
      if (!response.ok) { setMessage((typeof result === "object" && result !== null && "error" in result && typeof result.error === "string" ? result.error : undefined) ?? "변경하지 못했습니다."); return false; }
      router.refresh(); setEditing(false); return true;
    } catch { setMessage("연결을 확인하고 다시 시도해 주세요."); return false; }
  }
  if (domain.archivedAt) return <article className="flex items-center justify-between rounded-xl bg-white/[.02] px-3 py-2 text-sm text-slate-500"><span>{domain.name} · 보관됨</span></article>;
  return <article className="rounded-xl border border-white/6 bg-white/[.025] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-300/10 text-cyan-200"><Target className="h-4 w-4" /></span><div><p className="font-medium text-slate-200">{domain.name}</p><p className="text-xs text-slate-500">목표 {goals.length}개</p></div></div><div className="flex gap-1"><Button type="button" variant="ghost" size="sm" onClick={() => setEditing((value) => !value)} className="text-slate-400 hover:text-slate-100">이름 수정</Button><Button type="button" variant="ghost" size="sm" onClick={() => { if (window.confirm("이 영역을 보관할까요? 연결된 목표와 기록은 그대로 보존됩니다.")) void update({ archive: true }); }} className="text-slate-500 hover:text-amber-200"><Archive className="mr-1.5 h-3.5 w-3.5" />보관</Button></div></div>{editing && <div className="mt-3 flex flex-wrap gap-2"><input aria-label="영역 이름" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="min-h-10 flex-1 rounded-lg border border-white/10 bg-[#07101f] px-3 text-base" /><Button type="button" size="sm" onClick={() => void update({ name })} className="bg-cyan-300 text-[#07101f]">저장</Button><Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>취소</Button></div>}{message && <p role="status" className="mt-2 text-sm text-amber-200">{message}</p>}</article>;
}

function SectionHeading({ icon, eyebrow, title, detail }: { icon: ReactNode; eyebrow: string; title: string; detail: string }) {
  return <div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-cyan-300/80">{icon}{eyebrow}</p><h2 className="mt-2 text-xl font-semibold text-slate-100">{title}</h2><p className="mt-1 text-sm leading-6 text-slate-400">{detail}</p></div>;
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return <div className="rounded-xl border border-dashed border-white/10 px-4 py-5"><p className="font-medium text-slate-300">{title}</p><p className="mt-1 text-sm leading-6 text-slate-500">{detail}</p></div>;
}
