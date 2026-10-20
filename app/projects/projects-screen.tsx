"use client";
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { ChevronRight, Link2, ListTodo, NotebookPen, Plus, X } from "lucide-react";
import { useProjects } from "@/app/components/v2/project/project-store";
import AppShell from "@/app/components/v2/app-shell";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";
import { StatusBadge } from "@/app/components/v2/ui";
import ProjectWorkspace from "@/app/components/v2/project/project-workspace";
import { CreateForm, Field, SelectField } from "@/app/components/v2/life/life-forms";
import DevHistory from "@/app/components/v2/project/dev-history";
import LamProject from "@/app/components/v2/lam/lam-project";
import { PROJECT_MODULES, moduleForProject } from "@/lib/projects/project-modules.mjs";

export type Project = { id: string; goalId: string | null; title: string; description: string | null; status: string; targetDate: string | null; updatedAt: string; archivedAt: string | null; provenance: string };
type Goal = { id: string; title: string; archivedAt: string | null };
type Journal = { id: string; occurredAt: string; title: string; body: string; projectId: string | null; createdAt: string };
export type LamEntry = { id: string; studyDate: string; dayNumber: number | null; topic: string; answer: string; quizScore: number | null; keyMistake: string | null; understanding: number | null; studyMinutes: number | null; hardestPart: string | null; reviewDate: string | null; nextDepth: string | null; createdAt: string; provenance: string };
export type LibraryItem = { id: string; kind: string; title: string; receivedOn: string; lessonDate?:string|null; gmailReceivedAt?:number|null; dayNumber?:number|null; gmailMessageId?:string|null; gmailThreadId?:string|null; gmailRelation?:string|null; relatedGmailMessageId?:string|null; readAt: string | null; projectId: string | null; topic: string | null; snippet: string | null; sourceRef: string | null; sourceService: string | null };
type LifeRead = { life: { goals: Goal[]; projects: Project[]; journal: Journal[] }; lamEntries: LamEntry[] };
type ModuleLink = { projectId: string; module: string; version: number; updatedAt: string };
type ModuleLinks = { ok: boolean; links: ModuleLink[] };
export type Params = Record<string, string>;
const STATUS: Record<string, string> = { paused: "대기", completed: "완료" };

function readParams(): Params {
  const url = new URL(window.location.href);
  const params: Params = Object.fromEntries(url.searchParams);
  // Old Lam links (/lam-journal#lam-<id>) arrive here through a redirect that keeps the fragment.
  const lam = /^#lam-(.+)$/.exec(url.hash);
  if (params.module === "lam" && lam && !params.entry) params.entry = decodeURIComponent(lam[1]);
  return params;
}

/** /projects (UX-02): one shell for the list, a project's detail (?id=) and a project screen opened directly (?module=). */
export default function ProjectsScreen() {
  const [params, setParams] = useState<Params>(() => readParams());
  useEffect(() => { const sync = () => setParams(readParams()); window.addEventListener("popstate", sync); return () => window.removeEventListener("popstate", sync); }, []);
  /** In-page navigation that the browser back button can undo; `replace` keeps search typing out of history. */
  const navigate = useCallback((next: Params, replace = false) => {
    const url = new URL(window.location.href);
    url.search = new URLSearchParams(Object.entries(next).filter(([, v]) => v)).toString();
    url.hash = "";
    window.history[replace ? "replaceState" : "pushState"](null, "", url);
    setParams(readParams());
    if (!replace) window.scrollTo({ top: 0 });
  }, []);
  const life = usePrivateRead<LifeRead>("/api/life?view=life");
  const library = usePrivateRead<{ items: LibraryItem[] }>("/api/library");
  const modules = usePrivateRead<ModuleLinks>("/api/project-modules");

  if (!life.data) return <AppShell active="projects"><PrivateReadState read={life} /></AppShell>;
  const { projects, goals, journal } = life.data.life;
  const serverLinks = modules.data?.links ?? [];
  const libraryItems = library.data?.items ?? [];
  const project = params.id ? projects.find(item => item.id === params.id) : undefined;
  const moduleId = params.module && params.module in PROJECT_MODULES ? params.module : project ? serverLinks.find(link=>link.projectId===project.id)?.module ?? null : null;

  return (
    <AppShell active="projects" maxWidth={1000}>
      <PrivateReadState read={library} />
      {params.id && !project ? <MissingProject navigate={navigate} />
        : project ? <ProjectDetail key={project.id} project={project} goals={goals} journal={journal} library={libraryItems} lamEntries={life.data.lamEntries} moduleId={moduleId} serverLink={serverLinks.find(link=>link.projectId===project.id)??null} modulesReady={modules.data!==null} modulesError={modules.error} refreshModules={modules.retry} params={params} navigate={navigate} />
        : params.module && moduleId ? <ModulePage moduleId={moduleId} projects={projects} serverLinks={serverLinks} lamEntries={life.data.lamEntries} library={libraryItems} params={params} navigate={navigate} />
        : <ProjectsList projects={projects} goals={goals} journal={journal} library={libraryItems} serverLinks={serverLinks} openNew={params.new === "1"} navigate={navigate} />}
    </AppShell>
  );
}

function href(params: Params) { const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString(); return `/projects${q ? `?${q}` : ""}`; }
/** Link that navigates in place but stays a real link (new tab, copy, keyboard). */
export function NavLink({ to, navigate, className, children, label }: { to: Params; navigate: (p: Params) => void; className?: string; children: React.ReactNode; label?: string }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); navigate(to); };
  return <a href={href(to)} className={className} onClick={onClick} aria-label={label}>{children}</a>;
}

/** The screen a project shows comes only from the account link (same rule as the detail); a browser-only choice is a migration candidate. */
function effectiveModule(projectId: string, serverLinks: ModuleLink[]) {
  return serverLinks.find(link => link.projectId === projectId)?.module ?? null;
}

function ProjectsList({ projects, goals, journal, library, serverLinks, openNew, navigate }: { projects: Project[]; goals: Goal[]; journal: Journal[]; library: LibraryItem[]; serverLinks:ModuleLink[]; openNew: boolean; navigate: (p: Params) => void }) {
  const [adding, setAdding] = useState(openNew);
  const { items: execution } = useProjects();
  const live = projects.filter(p => !p.archivedAt && p.status === "active");
  const rest = projects.filter(p => p.archivedAt || p.status !== "active");
  const kind = (p: Project) => { const m = effectiveModule(p.id, serverLinks); return m ? PROJECT_MODULES[m as keyof typeof PROJECT_MODULES]?.kind ?? null : null; };
  // Work projects (Lam 온보딩·특허 사업화) first; the YONGJU OS build log stays separate from work.
  const work = live.filter(p => kind(p) === "work"), dev = live.filter(p => kind(p) === "dev"), other = live.filter(p => !kind(p));
  const card = (p: Project) => <ProjectCard key={p.id} project={p} journal={journal} library={library} module={effectiveModule(p.id, serverLinks)} nextAction={execution[p.id]?.nextAction ?? null} navigate={navigate} />;
  return <>
    <header className="v2-page-head v2-page-head-split">
      <h1 className="v2-h1">프로젝트</h1>
      <button type="button" className="v2-btn v2-btn-primary" aria-expanded={adding} onClick={() => setAdding(v => !v)}>{adding ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{adding ? "닫기" : "프로젝트 추가"}</button>
    </header>
    {adding && <CreateForm type="project" label="새 프로젝트" button="프로젝트 저장" onDone={() => setAdding(false)}>
      <Field name="title" label="프로젝트 이름" placeholder="예: 특허 사업화" required autoFocus />
      <Field name="description" label="설명 (선택)" placeholder="이 프로젝트에서 다룰 일" />
      <SelectField name="goalId" label="연결할 목표 (선택)" options={goals.filter(g => !g.archivedAt).map(g => ({ id: g.id, name: g.title }))} placeholder="목표 없이 시작" />
    </CreateForm>}
    {live.length === 0 && !adding ? <div className="v2-empty v2-empty-actions"><strong>프로젝트가 없습니다</strong><span className="v2-quick-row"><button type="button" className="v2-btn v2-btn-primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />프로젝트 추가</button></span></div> : <>
      {work.length > 0 && <section className="v2-section" aria-label="업무 프로젝트"><div className="v2-project-grid">{work.map(card)}</div></section>}
      {other.length > 0 && <section className="v2-section" aria-labelledby="pl-other">{work.length > 0 && <h2 id="pl-other" className="v2-section-label">기타 프로젝트</h2>}<div className="v2-project-grid">{other.map(card)}</div></section>}
      {dev.length > 0 && <section className="v2-section" aria-labelledby="pl-dev"><h2 id="pl-dev" className="v2-section-label">개발 기록</h2><div className="v2-project-grid">{dev.map(card)}</div></section>}
    </>}
    {rest.length > 0 && <details className="v2-details"><summary>대기·완료·보관 {rest.length}개</summary><div className="v2-project-grid">{rest.map(card)}</div></details>}
  </>;
}

function ProjectCard({ project, journal, library, module, nextAction, navigate }: { project: Project; journal: Journal[]; library: LibraryItem[]; module: string | null; nextAction: string | null; navigate: (p: Params) => void }) {
  const memos = journal.filter(j => j.projectId === project.id);
  const materials = library.filter(l => l.projectId === project.id);
  const meta = module ? PROJECT_MODULES[module as keyof typeof PROJECT_MODULES] : null;
  return <NavLink to={{ id: project.id }} navigate={navigate} className="v2-project-card">
    <span className="v2-project-card-top"><span className="v2-project-card-title">{project.title}</span>{(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "보관됨" : STATUS[project.status]}</StatusBadge>}<ChevronRight size={18} aria-hidden="true" className="v2-row-chevron" /></span>
    {meta ? <span className="v2-project-card-desc">{meta.summary}</span> : project.description && <span className="v2-project-card-desc">{project.description}</span>}
    {nextAction && <span className="v2-project-card-line"><ListTodo size={14} aria-hidden="true" /><span>{nextAction}</span></span>}
    {!nextAction && memos[0] && <span className="v2-meta v2-project-card-line"><NotebookPen size={13} aria-hidden="true" />{memos[0].title}</span>}
    {(memos.length > 0 || materials.length > 0) && <span className="v2-meta v2-num">{[memos.length ? `메모 ${memos.length}` : null, materials.length ? `자료 ${materials.length}` : null].filter(Boolean).join(" · ")}</span>}
  </NavLink>;
}

function MissingProject({ navigate }: { navigate: (p: Params) => void }) {
  return <><NavLink to={{}} navigate={navigate} className="v2-back">‹ 프로젝트</NavLink><p className="v2-empty"><strong>프로젝트를 찾을 수 없습니다</strong>보관됐거나 테스트 자료로 분류됐을 수 있습니다. 목록에서 다시 골라 주세요.</p></>;
}

function ProjectDetail({ project, goals, journal, library, lamEntries, moduleId, serverLink, modulesReady, modulesError, refreshModules, params, navigate }: { project: Project; goals: Goal[]; journal: Journal[]; library: LibraryItem[]; lamEntries: LamEntry[]; moduleId: string | null; serverLink: ModuleLink|null; modulesReady:boolean; modulesError:number|null; refreshModules:()=>void; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const [pendingModule, setPendingModule] = useState<string|null|undefined>(undefined);
  const [moduleSaving,setModuleSaving]=useState(false);
  const [moduleError,setModuleError]=useState<string|null>(null);
  const screenModule=serverLink?.module??moduleId;
  const localLink=moduleForProject(project.id);
  const moduleCandidate=pendingModule!==undefined?pendingModule:localLink?.module??null;
  const choose = (next: string | null) => { setPendingModule(next); setModuleError(null); };
  const saveModule = async (nextModule:string|null) => {
    setModuleSaving(true);setModuleError(null);
    try {
      const response=await fetch(`/api/project-modules/${encodeURIComponent(project.id)}`,{method:nextModule?"PUT":"DELETE",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({expectedVersion:serverLink?.version??null,...(nextModule?{module:nextModule}:{})})});
      const payload=await response.json().catch(()=>({})) as {code?:string};
      if(!response.ok) { if(response.status===409)refreshModules(); setModuleError(response.status===409?"다른 기기의 연결이 먼저 저장됐습니다. 최신 상태를 확인해 다시 선택해 주세요.":payload.code==="module_already_linked"?"이 전용 화면은 다른 프로젝트에 연결되어 있습니다.":"계정 연결을 저장하지 못했습니다.");return; }
      setPendingModule(undefined);refreshModules();window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch { setModuleError("연결 상태를 확인하지 못했습니다. 선택은 이 브라우저에 보존했습니다."); }
    finally {setModuleSaving(false);}
  };
  return <>
    <div>
      <NavLink to={{}} navigate={navigate} className="v2-back">‹ 프로젝트</NavLink>
      <header className="v2-page-head" style={{ marginTop: 2 }}>
        <h1 className="v2-h1">{project.title}</h1>
        {(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "보관됨" : STATUS[project.status]}</StatusBadge>}
      </header>
      {project.description && <p className="v2-body" style={{ marginTop: 4 }}>{project.description}</p>}
    </div>

    <ProjectWorkspace project={project} goals={goals} journal={journal} library={library} lamEntries={lamEntries} module={screenModule} params={params} navigate={navigate} />
    {/* A lesson/record detail is its own screen; project settings return with ‹ 수업 목록. */}
    {screenModule === "lam" && (params.lesson || params.entry) ? null : <>

    <details className="v2-details" open={!screenModule}>
      <summary><Link2 size={14} aria-hidden="true" />전용 화면 연결{screenModule ? ` · ${PROJECT_MODULES[screenModule as keyof typeof PROJECT_MODULES].label}` : ""}</summary>
      <p className="v2-meta" style={{ margin: 0 }}>프로젝트 ID로 연결합니다. 제목으로 자동 연결하지 않습니다.{serverLink?" 이 연결은 계정에 저장되어 다른 기기에도 보입니다.":" 이 브라우저의 기존 선택은 보존되며, 계정 저장은 별도 확인 후 진행합니다."}</p>
      <div className="v2-settings-links">
        {Object.values(PROJECT_MODULES).map(m => <button key={m.id} type="button" className="v2-btn" aria-pressed={(pendingModule!==undefined?pendingModule:serverLink?.module??localLink?.module??null) === m.id} onClick={() => choose((pendingModule!==undefined?pendingModule:serverLink?.module??localLink?.module??null) === m.id ? null : m.id)}>{m.label}</button>)}
      </div>
      {!modulesReady&&<p className="v2-meta" role="status">계정 연결을 확인하는 중…</p>}
      {modulesError&&<p className="v2-meta" role="alert">계정별 연결을 불러오지 못했습니다. 이 브라우저의 기존 설정은 보존했습니다. <button type="button" className="v2-link-btn" onClick={refreshModules}>다시 확인</button></p>}
      {modulesReady&&((pendingModule!==undefined)||(!serverLink&&localLink))&&<div className="v2-inline-panel"><p className="v2-meta">{serverLink?`계정에 저장된 ${PROJECT_MODULES[serverLink.module as keyof typeof PROJECT_MODULES].label} 연결은 이 기기의 선택보다 우선합니다. 기존 브라우저 설정은 보존합니다.`:"이 브라우저의 기존 선택을 계정 연결로 이전할 수 있습니다. 이전 전까지는 서버 연결로 간주하지 않습니다."}</p><button type="button" className="v2-btn v2-btn-primary" disabled={moduleSaving} onClick={()=>void saveModule(moduleCandidate)}>{moduleSaving?"저장 중…":serverLink?"계정 연결 변경 저장":"이 브라우저 설정을 계정으로 이전"}</button></div>}
      {moduleError&&<p className="v2-meta" role="alert">{moduleError}</p>}
      <p className="v2-meta v2-num" style={{ margin: 0 }}>프로젝트 ID {project.id}</p>
    </details>
    </>}
  </>;
}

function ModulePage({ moduleId, projects, serverLinks, lamEntries, library, params, navigate }: { moduleId: string; projects: Project[]; serverLinks:ModuleLink[]; lamEntries: LamEntry[]; library: LibraryItem[]; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const linked = serverLinks.find(link=>link.module===moduleId)?.projectId;
  const project = projects.find(p => p.id === linked);
  const meta = PROJECT_MODULES[moduleId as keyof typeof PROJECT_MODULES];
  return <>
    <div>
      <NavLink to={project ? { id: project.id } : {}} navigate={navigate} className="v2-back">‹ {project ? project.title : "프로젝트"}</NavLink>
      <h1 className="v2-h1" style={{ marginTop: 2 }}>{meta.label}</h1>
      {!project && <p className="v2-meta" style={{ margin: "4px 0 0" }}>아직 프로젝트와 연결되지 않았습니다. 프로젝트 상세의 &lsquo;전용 화면 연결&rsquo;에서 고를 수 있습니다.</p>}
    </div>
    {moduleId === "yongju-os" ? <DevHistory /> : <LamProject projectId={project?.id ?? null} lamEntries={lamEntries} library={library} params={params} navigate={navigate} />}
  </>;
}
