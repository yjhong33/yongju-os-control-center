"use client";
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { CalendarDays, ChevronRight, ExternalLink, FileText, Mail } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import ExecutionPanel from "./execution-panel";
import TodoPanel, { type TodoCandidate } from "./todo-panel";
import DevHistory from "./dev-history";
import LamProject, { Onboarding } from "../lam/lam-project";
import { CreateForm, Field, TextAreaField } from "../life/life-forms";
import { usePrivateRead } from "../private-read";
import type { LamEntry, LibraryItem, Params, Project } from "@/app/projects/projects-screen";
import { ONBOARDING_ITEMS } from "@/lib/projects/lam-onboarding-snapshot.mjs";
import { GRANT_PROGRAMS, PATENT_CASE, PATENT_DOCUMENTS, PATENT_NOTION, PATENT_REQUESTS, PATENT_SURVEY } from "@/lib/projects/patent-snapshot.mjs";

type Goal = { id: string; title: string; archivedAt: string | null };
type Journal = { id: string; occurredAt: string; title: string; body: string; projectId: string | null; createdAt: string };
type Step = { id: string; title: string; status: string; dueOn: string | null; archivedAt: string | null; evidence: { kind: string; ref: string | null } | null };
type Tab = { key: string; label: string };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const longDay = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${iso}T00:00:00Z`));

/** Tabs per kind of project. Common: 할 일 · 일정 · 자료·메일 · 기록; work projects add their own content. */
function tabsFor(module: string | null): Tab[] {
  if (module === "lam") return [{ key: "todo", label: "할 일" }, { key: "onboarding", label: "온보딩" }, { key: "learning", label: "학습" }, { key: "materials", label: "자료·메일" }, { key: "records", label: "기록" }];
  if (module === "patent") return [{ key: "todo", label: "할 일" }, { key: "schedule", label: "일정" }, { key: "patent", label: "특허·자료" }, { key: "grants", label: "지원사업" }, { key: "records", label: "기록" }];
  if (module === "yongju-os") return [{ key: "dev", label: "개발 기록" }, { key: "todo", label: "할 일" }, { key: "records", label: "기록" }];
  return [{ key: "todo", label: "할 일" }, { key: "schedule", label: "일정" }, { key: "materials", label: "자료·메일" }, { key: "records", label: "기록" }];
}

function candidatesFor(module: string | null): TodoCandidate[] {
  if (module === "patent") return [
    ...PATENT_REQUESTS.map(r => ({ ...r })),
    // Eligibility items from official notices become trackable only when the user registers them.
    ...GRANT_PROGRAMS.flatMap(g => g.eligibility.map((e, i) => ({ key: `${g.key}-elig-${i}`, title: `${g.name.split(" (")[0]} 자격 확인: ${e}`, due: null, basis: `${g.statusLabel} · 공식 공고 기준`, url: g.links[0].url, certainty: "candidate" }))),
  ];
  if (module === "lam") return ONBOARDING_ITEMS.filter(i => i.kind === "request" && i.certainty !== "confirmed").map(i => ({ key: `lam-${i.date}-${i.title.slice(0, 12)}`, title: i.title, due: null, basis: `${md(i.date)} 메일 · ${i.status}`, url: i.url, certainty: i.certainty }));
  return [];
}

/**
 * Common project detail body (UX-04). The tab lives in the URL (`pt`) so back/refresh return to it; Lam keeps its own
 * list/detail params inside the 학습 tab. Content comes only from saved data, dated surveys and official links.
 */
export default function ProjectWorkspace({ project, goals, journal, library, lamEntries, module, params, navigate }: {
  project: Project; goals: Goal[]; journal: Journal[]; library: LibraryItem[]; lamEntries: LamEntry[]; module: string | null; params: Params; navigate: (p: Params, replace?: boolean) => void;
}) {
  const tabs = tabsFor(module);
  // Lam lesson/record links (lesson=, entry=, lv=) always belong to the 학습 tab.
  const tab = tabs.some(t => t.key === params.pt) ? params.pt : params.lesson || params.entry || params.lv ? (tabs.some(t => t.key === "learning") ? "learning" : tabs[0].key) : tabs[0].key;
  const choose = (key: string) => navigate({ id: project.id, pt: key }, true);
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex(t => t.key === tab), d = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!d) return; event.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length].key; choose(next);
    requestAnimationFrame(() => document.getElementById(`pt-${next}`)?.focus());
  };
  const inLamDetail = tab === "learning" && Boolean(params.lesson || params.entry);
  return <>
    {!inLamDetail && <div className="v2-tabbar v2-project-tabs" role="tablist" aria-label="프로젝트 내용" onKeyDown={onKey}>
      {tabs.map(t => <button key={t.key} id={`pt-${t.key}`} type="button" role="tab" className="v2-tab-btn" aria-selected={tab === t.key} aria-controls="pt-panel" tabIndex={tab === t.key ? 0 : -1} onClick={() => choose(t.key)}>{t.label}</button>)}
    </div>}
    <div id="pt-panel" role="tabpanel" aria-labelledby={`pt-${tab}`} className="v2-project-panel">
      {tab === "todo" && <>
        <TodoPanel projectId={project.id} candidates={candidatesFor(module)} />
        <ExecutionPanel project={project} goals={goals} hideSteps summary="프로젝트 상태·실행 예정일" />
      </>}
      {tab === "schedule" && <Schedule projectId={project.id} module={module} />}
      {tab === "onboarding" && <Onboarding full />}
      {tab === "learning" && <LamProject projectId={project.id} lamEntries={lamEntries} library={library} params={params} navigate={navigate} part="learning" base={{ id: project.id, pt: "learning" }} />}
      {tab === "materials" && <Materials projectId={project.id} library={library} module={module} />}
      {tab === "patent" && <PatentDocs projectId={project.id} library={library} />}
      {tab === "grants" && <Grants />}
      {tab === "dev" && <DevHistory />}
      {tab === "records" && <Records project={project} journal={journal} lamEntries={module === "lam" ? lamEntries : []} navigate={navigate} />}
    </div>
  </>;
}

function Section({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="v2-section"><div className="v2-home-sec-head"><h2 className="v2-section-label">{title}</h2>{extra}</div>{children}</section>;
}

/** 일정: open to-dos with a due date plus dated items from the project's survey. Each date says whether it is confirmed. */
function Schedule({ projectId, module }: { projectId: string; module: string | null }) {
  const steps = usePrivateRead<{ items: Step[] }>(`/api/projects/${encodeURIComponent(projectId)}/steps`);
  const t = today();
  type Row = { date: string; title: string; note: string; certainty: "confirmed" | "expected" | "todo"; url?: string };
  const rows: Row[] = [
    ...(steps.data?.items ?? []).filter(s => !s.archivedAt && s.status !== "done" && s.dueOn).map(s => ({ date: s.dueOn!, title: s.title, note: "할 일 기한", certainty: "todo" as const })),
    ...(module === "patent" ? PATENT_CASE.timeline.map(e => ({ date: e.date, title: e.text, note: e.certainty === "expected" ? "안내 기준 예상일" : "특허법인 메일", certainty: e.certainty as "confirmed" | "expected", url: e.url })) : []),
    ...(module === "lam" ? ONBOARDING_ITEMS.map(i => ({ date: i.date, title: i.title, note: i.status, certainty: (i.certainty === "confirmed" ? "confirmed" : "expected") as "confirmed" | "expected", url: i.url })) : []),
  ];
  const upcoming = rows.filter(r => r.date >= t).sort((a, b) => a.date.localeCompare(b.date));
  const past = rows.filter(r => r.date < t).sort((a, b) => b.date.localeCompare(a.date));
  const badge = (c: Row["certainty"]): [BadgeTone, string] => c === "confirmed" ? ["done", "확정"] : c === "expected" ? ["unverified", "확인 필요"] : ["primary", "할 일"];
  const list = (items: Row[]) => <ul className="v2-list">{items.map((r, i) => <li key={`${r.date}-${i}`} className="v2-row v2-onb-row">
    <span className="v2-onb-date v2-num">{md(r.date)}</span>
    <span className="v2-row-main"><span className="v2-row-title">{r.title}</span><span className="v2-meta">{r.note}{r.url && <> · <a href={r.url} target="_blank" rel="noopener noreferrer">원문</a></>}</span></span>
    <StatusBadge tone={badge(r.certainty)[0]}>{badge(r.certainty)[1]}</StatusBadge>
  </li>)}</ul>;
  return <>
    {steps.error && <div className="v2-alert v2-alert-danger" role="alert">할 일 기한을 불러오지 못했습니다. <button type="button" className="v2-link-btn" onClick={steps.retry}>다시 시도</button></div>}
    <Section title="다가오는 날짜" extra={<Link href="/calendar">캘린더</Link>}>{upcoming.length ? list(upcoming) : <p className="v2-empty">다가오는 날짜가 없습니다. 할 일에 기한을 넣으면 여기에 모입니다.</p>}</Section>
    {past.length > 0 && <details className="v2-details"><summary>지난 날짜 {past.length}</summary>{list(past)}</details>}
    <p className="v2-meta" style={{ margin: 0 }}>Google Calendar 일정은 제목으로 프로젝트에 연결하지 않습니다. 여기 날짜는 Google Calendar에 만들어지지 않습니다.</p>
  </>;
}

type GmailStatus = { state: string; configured: boolean; lastReadAt: number | null };
/** Gmail state from Codex's /api/gmail/status. 404 = server not deployed yet; never shown as connected. */
function useGmailStatus() {
  const [s, setS] = useState<{ phase: "loading" | "missing" | "error" | "ready"; data?: GmailStatus }>({ phase: "loading" });
  useEffect(() => {
    let alive = true;
    fetch("/api/gmail/status", { cache: "no-store", credentials: "same-origin" }).then(async r => { if (!alive) return; if (r.status === 404) return setS({ phase: "missing" }); const d = await r.json().catch(() => null) as GmailStatus | null; setS(r.ok && d ? { phase: "ready", data: d } : { phase: "error" }); }, () => { if (alive) setS({ phase: "error" }); });
    return () => { alive = false; };
  }, []);
  return s;
}

function GmailLine({ scope }: { scope: string }) {
  const g = useGmailStatus();
  const [tone, label]: [BadgeTone, string] = g.phase === "loading" ? ["neutral", "확인 중"] : g.phase === "missing" ? ["unverified", "사이트 Gmail 미연결 · 서버 준비 전"] : g.phase === "error" ? ["danger", "상태 확인 실패"] : g.data!.state === "not_connected" ? ["unverified", "Gmail 미연결"] : g.data!.state === "error" ? ["danger", "Gmail 연결 확인 필요"] : g.data!.state === "authorized_read_pending" ? ["unverified", "연결됨 · 아직 가져온 메일 없음"] : ["done", "Gmail 읽기 확인됨"];
  return <p className="v2-meta v2-gmail-line"><Mail size={14} aria-hidden="true" /><StatusBadge tone={tone}>{label}</StatusBadge><span>{scope}</span><Link href="/settings#connections">연결 관리</Link></p>;
}

function LibraryList({ items, empty }: { items: LibraryItem[]; empty: string }) {
  if (!items.length) return <p className="v2-empty">{empty}</p>;
  return <ul className="v2-list">{items.map(item => <li key={item.id}><Link href={`/library/${encodeURIComponent(item.id)}`} className="v2-row"><FileText size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{item.title}</span><span className="v2-meta v2-num">{item.receivedOn} 도착{item.readAt ? "" : " · 안 읽음"}{item.sourceService === "gmail" ? " · Gmail" : ""}</span></span><ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" /></Link></li>)}</ul>;
}

function Materials({ projectId, library, module }: { projectId: string; library: LibraryItem[]; module: string | null }) {
  const linked = library.filter(l => l.projectId === projectId);
  const lessons = module === "lam" ? library.filter(l => l.kind === "learning_sheet") : [];
  return <>
    <GmailLine scope={module === "lam" ? "수업 메일(Study·Daily)" : "이 프로젝트 메일은 아직 가져오는 대상이 아닙니다"} />
    <Section title="이 프로젝트 자료" extra={<span className="v2-meta v2-num">{linked.length}</span>}><LibraryList items={linked} empty="이 프로젝트에 연결된 자료가 없습니다. 자료 상세에서 프로젝트를 연결하거나 홈 '자료 직접 저장'으로 남길 수 있습니다." /></Section>
    {module === "lam" && <Section title="수업 자료" extra={<span className="v2-meta v2-num">{lessons.length}</span>}><LibraryList items={lessons.slice(0, 8)} empty="저장된 수업 자료가 없습니다." /></Section>}
    {module === "lam" && <Section title="온보딩 메일 원문"><ul className="v2-list">{ONBOARDING_ITEMS.slice().sort((a, b) => b.date.localeCompare(a.date)).map(i => <li key={`${i.date}-${i.title}`}><a href={i.url} target="_blank" rel="noopener noreferrer" className="v2-row"><Mail size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{i.source}</span><span className="v2-meta v2-num">{md(i.date)} · {i.title}</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a></li>)}</ul></Section>}
  </>;
}

function PatentDocs({ projectId, library }: { projectId: string; library: LibraryItem[] }) {
  const linked = library.filter(l => l.projectId === projectId);
  const done = PATENT_CASE.timeline.filter(e => e.certainty === "confirmed").at(-1);
  return <>
    <section className="v2-panel v2-patent-case" aria-labelledby="patent-case-h">
      <p className="v2-meta v2-num" style={{ margin: 0 }}>특허출원 {PATENT_CASE.number} · {PATENT_CASE.ref}</p>
      <h2 id="patent-case-h" className="v2-h2">{PATENT_CASE.title}</h2>
      <p className="v2-meta" style={{ margin: 0 }}>최근 확인: {done ? `${md(done.date)} ${done.text}` : "없음"}</p>
      <details className="v2-details"><summary>진행 기록 {PATENT_CASE.timeline.length}</summary>
        <ol className="v2-patent-timeline">{PATENT_CASE.timeline.map(e => <li key={e.date + e.text} data-expected={e.certainty === "expected" || undefined}><span className="v2-num">{md(e.date)}</span><span>{e.text} {e.certainty === "expected" ? <StatusBadge tone="unverified">예상</StatusBadge> : null} <a href={e.url} target="_blank" rel="noopener noreferrer">원문</a></span></li>)}</ol>
      </details>
    </section>
    <GmailLine scope="특허 메일(Patents 라벨)은 아직 가져오는 대상이 아닙니다" />
    <Section title="문서" extra={<span className="v2-meta">메일 조사 {PATENT_SURVEY.surveyedAt}</span>}>
      <ul className="v2-list">{PATENT_DOCUMENTS.slice().sort((a, b) => b.date.localeCompare(a.date)).map(d => <li key={d.date + d.title}><a href={d.url} target="_blank" rel="noopener noreferrer" className="v2-row">
        <StatusBadge tone="neutral">{d.kind}</StatusBadge>
        <span className="v2-row-main"><span className="v2-row-title">{d.title}</span><span className="v2-meta v2-num">{md(d.date)} · {d.version}</span></span>
        <ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" />
      </a></li>)}</ul>
      <p className="v2-meta" style={{ margin: 0 }}>파일은 Gmail에 있고 이 사이트로 복사하지 않았습니다. 문서명·날짜·버전만 메일에서 확인한 내용입니다.</p>
    </Section>
    <Section title="이 프로젝트에 저장한 자료" extra={<span className="v2-meta v2-num">{linked.length}</span>}><LibraryList items={linked} empty="저장한 자료가 없습니다. 홈 '자료 직접 저장'에서 남긴 뒤 자료 상세에서 이 프로젝트를 연결할 수 있습니다." /></Section>
    <details className="v2-details"><summary>Notion 계획 문서</summary><ul className="v2-dev-links">{PATENT_NOTION.map(n => <li key={n.url}><a href={n.url} target="_blank" rel="noopener noreferrer">{n.title}<span className="v2-nowrap">{" "}↗</span></a></li>)}</ul></details>
  </>;
}

const GRANT_TONE: Record<string, [BadgeTone, string]> = { reference: ["neutral", "참고"], unannounced: ["unverified", "미발표"], open: ["done", "접수 중"] };
/** 지원사업 준비: official notices only. Past-year notices are reference; nothing is invented for an unannounced year. No submit/pay buttons. */
function Grants() {
  return <>
    <p className="v2-meta" style={{ margin: 0 }}>공식 공고 페이지에서 확인한 내용입니다(확인 {PATENT_SURVEY.surveyedAt}). 신청·제출·결제는 이 사이트에서 하지 않습니다. 자격 확인 항목은 &lsquo;할 일&rsquo; 탭의 후보에서 등록해 관리합니다.</p>
    {GRANT_PROGRAMS.map(g => <section key={g.key} className="v2-panel v2-grant" aria-labelledby={`grant-${g.key}`}>
      <div className="v2-settings-card-head"><h2 id={`grant-${g.key}`} className="v2-h2">{g.name}</h2><StatusBadge tone={GRANT_TONE[g.status][0]}>{g.statusLabel}</StatusBadge></div>
      <p className="v2-body">{g.summary}</p>
      {(g.notice || g.period) && <dl className="v2-grant-facts">
        {g.notice && <div><dt>공고</dt><dd>{g.notice}</dd></div>}
        {g.period && <div><dt>접수</dt><dd className="v2-num">{g.period}</dd></div>}
      </dl>}
      {g.eligibility.length > 0 && <div><p className="v2-section-label">자격 확인 항목</p><ul className="v2-grant-check">{g.eligibility.map(e => <li key={e}>{e}</li>)}</ul></div>}
      {g.documents.length > 0 && <div><p className="v2-section-label">필요한 자료</p><ul className="v2-grant-check">{g.documents.map(e => <li key={e}>{e}</li>)}</ul></div>}
      <div className="v2-settings-links">{g.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="v2-btn"><ExternalLink size={15} aria-hidden="true" />{l.title}</a>)}</div>
    </section>)}
    <p className="v2-meta" style={{ margin: 0 }}>작성한 사업계획서 등은 &lsquo;특허·자료&rsquo;의 저장한 자료로, 다음 행동은 &lsquo;할 일&rsquo;로 관리합니다.</p>
  </>;
}

function Records({ project, journal, lamEntries, navigate }: { project: Project; journal: Journal[]; lamEntries: LamEntry[]; navigate: (p: Params, replace?: boolean) => void }) {
  const [writing, setWriting] = useState(false);
  const memos = journal.filter(j => j.projectId === project.id);
  return <>
    <Section title="메모" extra={<button type="button" className="v2-btn v2-btn-ghost" aria-expanded={writing} onClick={() => setWriting(v => !v)}>{writing ? "닫기" : "메모 쓰기"}</button>}>
      {writing && <CreateForm type="journal" label="이 프로젝트 메모" button="메모 저장" onDone={() => setWriting(false)}>
        <input type="hidden" name="projectId" value={project.id} />
        <Field name="title" label="제목" required autoFocus />
        <Field name="occurredAt" label="날짜" type="date" defaultValue={today()} required />
        <TextAreaField name="body" label="내용" required />
      </CreateForm>}
      {memos.length === 0 ? <p className="v2-empty">이 프로젝트에 연결된 메모가 없습니다.</p>
        : <ul className="v2-list">{memos.slice(0, 20).map(m => <li key={m.id} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 2 }}><span className="v2-meta v2-num">{m.occurredAt}</span><span className="v2-row-title">{m.title}</span><p className="v2-body">{m.body}</p></li>)}</ul>}
      <Link href="/settings#records" className="v2-text-link">전체 메모·메모 보관함</Link>
    </Section>
    {lamEntries.length > 0 && <Section title="학습 기록" extra={<span className="v2-meta v2-num">{lamEntries.length}</span>}>
      <ul className="v2-list">{lamEntries.slice(0, 8).map(e => <li key={e.id}><button type="button" className="v2-row v2-lam-row" onClick={() => navigate({ id: project.id, pt: "learning", entry: e.id })}><CalendarDays size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{e.dayNumber ? `Day ${e.dayNumber} · ` : ""}{e.topic}</span><span className="v2-meta v2-num">학습 {longDay(e.studyDate)}{e.quizScore !== null ? ` · 퀴즈 ${e.quizScore}/6` : ""}</span></span></button></li>)}</ul>
    </Section>}
  </>;
}
