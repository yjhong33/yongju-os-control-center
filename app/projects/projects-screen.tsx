"use client";
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { Archive, Check, ChevronRight, Link2, ListTodo, NotebookPen, Pencil, Plus, X } from "lucide-react";
import AppShell from "@/app/components/v2/app-shell";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";
import { useProjects } from "@/app/components/v2/project/project-store";
import { StatusBadge } from "@/app/components/v2/ui";
import { CreateForm, Field, SelectField } from "@/app/components/v2/life/life-forms";
import ProjectWorkspace from "@/app/components/v2/project/project-workspace";
import { PROJECT_MODULES, browserModuleCandidate, clearBrowserModuleCandidate } from "@/lib/projects/project-modules.mjs";

export type Project = { id: string; goalId: string | null; title: string; description: string | null; status: string; targetDate: string | null; updatedAt: string; archivedAt: string | null; provenance: string };
type Goal = { id: string; title: string; archivedAt: string | null };
type Journal = { id: string; occurredAt: string; title: string; body: string; projectId: string | null; createdAt: string };
export type LamEntry = { id: string; studyDate: string; dayNumber: number | null; topic: string; answer: string; quizScore: number | null; keyMistake: string | null; understanding: number | null; studyMinutes: number | null; hardestPart: string | null; reviewDate: string | null; nextDepth: string | null; createdAt: string; provenance: string };
export type LibraryItem = { id: string; kind: string; title: string; receivedOn: string; lessonDate?:string|null; gmailReceivedAt?:number|null; dayNumber?:number|null; gmailMessageId?:string|null; gmailThreadId?:string|null; gmailRelation?:string|null; relatedGmailMessageId?:string|null; readAt: string | null; projectId: string | null; topic: string | null; snippet: string | null; sourceRef: string | null; sourceService: string | null };
type LifeRead = { life: { goals: Goal[]; projects: Project[]; journal: Journal[] }; lamEntries: LamEntry[] };
export type Params = Record<string, string>;
type ModuleKind=keyof typeof PROJECT_MODULES;
type ModuleLink={projectId:string;module:ModuleKind;version:number;updatedAt:string};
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
  const moduleLinksRead=usePrivateRead<{ok:boolean;links:ModuleLink[]}>('/api/project-modules');
  const moduleLinks=moduleLinksRead.data?.links??null;
  const moduleLinkError=moduleLinksRead.error!==null;
  const refreshModuleLinks=moduleLinksRead.retry;

  if (!life.data) return <AppShell active="projects"><PrivateReadState read={life} /></AppShell>;
  const { projects, goals, journal } = life.data.life;
  const libraryItems = library.data?.items ?? [];
  const project = params.id ? projects.find(item => item.id === params.id) : undefined;
  const projectLink=project?moduleLinks?.find(link=>link.projectId===project.id)??null:null;
  const linkedProject=moduleLinks?.find(link=>link.module===params.module)??null;
  const moduleId = params.module && params.module in PROJECT_MODULES ? params.module : project ? projectLink?.module??null : null;

  return (
    <AppShell active="projects" maxWidth={1000}>
      <PrivateReadState read={library} />
      {params.id && !project ? <MissingProject navigate={navigate} />
        : project ? <ProjectDetail key={project.id} project={project} goals={goals} journal={journal} library={libraryItems} lamEntries={life.data.lamEntries} moduleId={moduleId} moduleLink={projectLink} legacyCandidate={browserModuleCandidate(project.id)} moduleLinkError={moduleLinkError} onModuleSaved={async next=>{await refreshModuleLinks();if(next)clearBrowserModuleCandidate(project.id);}} params={params} navigate={navigate} />
        : params.module && moduleId ? <ModulePage moduleId={moduleId} linkedProjectId={linkedProject?.projectId??null} projects={projects} goals={goals} journal={journal} lamEntries={life.data.lamEntries} library={libraryItems} params={params} navigate={navigate} />
        : <ProjectsList projects={projects} goals={goals} journal={journal} library={libraryItems} moduleLinks={moduleLinks??[]} openNew={params.new === "1"} navigate={navigate} />}
    </AppShell>
  );
}

function href(params: Params) { const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString(); return `/projects${q ? `?${q}` : ""}`; }
/** Link that navigates in place but stays a real link (new tab, copy, keyboard). */
export function NavLink({ to, navigate, className, children, label }: { to: Params; navigate: (p: Params) => void; className?: string; children: React.ReactNode; label?: string }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); navigate(to); };
  return <a href={href(to)} className={className} onClick={onClick} aria-label={label}>{children}</a>;
}

function ProjectsList({ projects, goals, journal, library, moduleLinks, openNew, navigate }: { projects: Project[]; goals: Goal[]; journal: Journal[]; library: LibraryItem[]; moduleLinks:ModuleLink[]; openNew: boolean; navigate: (p: Params) => void }) {
  const [adding, setAdding] = useState(openNew);
  const { items: execution } = useProjects();
  const live = projects.filter(p => !p.archivedAt && p.status === "active");
  const rest = projects.filter(p => p.archivedAt || p.status !== "active");
  const moduleFor = (project:Project) => moduleLinks.find(link=>link.projectId===project.id)?.module??null;
  const kind = (project:Project) => { const moduleId=moduleFor(project);return moduleId?PROJECT_MODULES[moduleId]?.kind??null:null; };
  const work=live.filter(project=>kind(project)==="work"),dev=live.filter(project=>kind(project)==="dev"),other=live.filter(project=>!kind(project));
  const card=(project:Project)=><ProjectCard key={project.id} project={project} journal={journal} library={library} linked={moduleFor(project)} nextAction={execution[project.id]?.nextAction??null} navigate={navigate}/>;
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
      {work.length>0&&<section className="v2-section" aria-label="업무 프로젝트"><div className="v2-project-grid">{work.map(card)}</div></section>}
      {other.length>0&&<section className="v2-section" aria-label="기타 프로젝트">{work.length>0&&<h2 className="v2-section-label">기타 프로젝트</h2>}<div className="v2-project-grid">{other.map(card)}</div></section>}
      {dev.length>0&&<section className="v2-section" aria-labelledby="pl-dev"><h2 id="pl-dev" className="v2-section-label">개발 기록</h2><div className="v2-project-grid">{dev.map(card)}</div></section>}
    </>}
    {rest.length > 0 && <details className="v2-details"><summary>대기·완료·보관 {rest.length}개</summary><div className="v2-project-grid">{rest.map(card)}</div></details>}
  </>;
}

function ProjectCard({ project, journal, library, linked, nextAction, navigate }: { project: Project; journal: Journal[]; library: LibraryItem[]; linked:ModuleKind|null; nextAction:string|null; navigate: (p: Params) => void }) {
  const memos = journal.filter(j => j.projectId === project.id);
  const materials = library.filter(l => l.projectId === project.id);
  const latest = memos[0];
  return <NavLink to={{ id: project.id }} navigate={navigate} className="v2-project-card">
    <span className="v2-project-card-top"><span className="v2-project-card-title">{project.title}</span>{(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "보관됨" : STATUS[project.status]}</StatusBadge>}<ChevronRight size={18} aria-hidden="true" className="v2-row-chevron" /></span>
    {linked ? <span className="v2-project-card-desc">{PROJECT_MODULES[linked].summary}</span> : project.description && <span className="v2-project-card-desc">{project.description}</span>}
    {nextAction && <span className="v2-project-card-line"><ListTodo size={14} aria-hidden="true" /><span>{nextAction}</span></span>}
    {!nextAction && latest && <span className="v2-meta v2-project-card-line"><NotebookPen size={13} aria-hidden="true" />{latest.title}</span>}
    {(memos.length > 0 || materials.length > 0) && <span className="v2-meta v2-num">{[memos.length ? `메모 ${memos.length}` : null, materials.length ? `자료 ${materials.length}` : null].filter(Boolean).join(" · ")}</span>}
  </NavLink>;
}

function MissingProject({ navigate }: { navigate: (p: Params) => void }) {
  return <><NavLink to={{}} navigate={navigate} className="v2-back">‹ 프로젝트</NavLink><p className="v2-empty"><strong>프로젝트를 찾을 수 없습니다</strong>보관됐거나 테스트 자료로 분류됐을 수 있습니다. 목록에서 다시 골라 주세요.</p></>;
}

function ProjectDetail({ project, goals, journal, library, lamEntries, moduleId, moduleLink, legacyCandidate, moduleLinkError, onModuleSaved, params, navigate }: { project: Project; goals: Goal[]; journal: Journal[]; library: LibraryItem[]; lamEntries: LamEntry[]; moduleId: string | null; moduleLink:ModuleLink|null; legacyCandidate:string|null; moduleLinkError:boolean; onModuleSaved:(next:string|null)=>Promise<void>; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const [savingModule,setSavingModule]=useState(false),[moduleError,setModuleError]=useState<string|null>(null);
  const [editingTitle,setEditingTitle]=useState(false),[titleDraft,setTitleDraft]=useState(project.title),[savingProject,setSavingProject]=useState(false),[projectError,setProjectError]=useState<string|null>(null);
  const screenModule=moduleId;
  const updateProject = async (changes:{title?:string;archived?:boolean}) => {
    setSavingProject(true);setProjectError(null);
    try {
      const response=await fetch(`/api/projects/${encodeURIComponent(project.id)}`,{method:'PATCH',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:project.updatedAt,...changes})});
      const result=await response.json() as {ok?:boolean;code?:string};
      if(!response.ok||!result.ok)throw new Error(result.code??'storage_unavailable');
      window.dispatchEvent(new Event('yongju-private-refresh'));
      setEditingTitle(false);
      if(changes.archived)navigate({});
    } catch(error) { setProjectError(error instanceof Error?error.message:'storage_unavailable'); }
    finally { setSavingProject(false); }
  };
  const choose = async (next: string | null) => {setSavingModule(true);setModuleError(null);try{const response=await fetch(`/api/project-modules/${encodeURIComponent(project.id)}`,{method:next?'PUT':'DELETE',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:moduleLink?.version??null,...(next?{module:next}:{})})});const data=await response.json() as {code?:string;ok?:boolean};if(!response.ok||!data.ok)throw new Error(data.code??'storage_unavailable');await onModuleSaved(next);}catch(error){setModuleError(error instanceof Error?error.message:'storage_unavailable');}finally{setSavingModule(false);}};
  return <>
    <div>
      <NavLink to={{}} navigate={navigate} className="v2-back">‹ 프로젝트</NavLink>
      <header className="v2-page-head" style={{ marginTop: 2 }}>
        {editingTitle?<label className="v2-field" style={{flex:1,margin:0}}><span className="v2-sr-only">프로젝트 이름</span><input aria-label="프로젝트 이름" value={titleDraft} maxLength={160} onChange={event=>setTitleDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();if(titleDraft.trim()&&titleDraft.trim()!==project.title)void updateProject({title:titleDraft.trim()});else setEditingTitle(false);}if(event.key==='Escape')setEditingTitle(false);}} autoFocus /></label>:<h1 className="v2-h1">{project.title}</h1>}
        {(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "보관됨" : STATUS[project.status]}</StatusBadge>}
        {!project.archivedAt&&<span className="v2-quick-row">{editingTitle?<><button type="button" className="v2-icon-btn" aria-label="이름 저장" disabled={savingProject||!titleDraft.trim()} onClick={()=>void updateProject({title:titleDraft.trim()})}><Check size={16} aria-hidden="true" /></button><button type="button" className="v2-icon-btn" aria-label="이름 변경 취소" disabled={savingProject} onClick={()=>{setTitleDraft(project.title);setEditingTitle(false);}}><X size={16} aria-hidden="true" /></button></>:<><button type="button" className="v2-icon-btn" aria-label="프로젝트 이름 변경" onClick={()=>{setTitleDraft(project.title);setEditingTitle(true);}}><Pencil size={16} aria-hidden="true" /></button><button type="button" className="v2-icon-btn" aria-label="프로젝트 보관" disabled={savingProject} onClick={()=>{if(window.confirm(`“${project.title}”을 보관할까요? 기록과 연결은 보존됩니다.`))void updateProject({archived:true});}}><Archive size={16} aria-hidden="true" /></button></>}</span>}
      </header>
      {projectError&&<p className="v2-meta" role="alert">프로젝트를 저장하지 못했습니다 ({projectError}). 최신 상태를 확인해 주세요.</p>}
      {project.description && <p className="v2-body" style={{ marginTop: 4 }}>{project.description}</p>}
    </div>

    <ProjectWorkspace project={project} goals={goals} journal={journal} library={library} lamEntries={lamEntries} module={screenModule} params={params} navigate={navigate} />

    <details className="v2-details" open={!screenModule}>
      <summary><Link2 size={14} aria-hidden="true" />전용 화면 연결{screenModule ? ` · ${PROJECT_MODULES[screenModule as keyof typeof PROJECT_MODULES].label}` : ""}</summary>
      <p className="v2-meta" style={{ margin: 0 }}>프로젝트 ID를 기준으로 계정에 저장됩니다. 제목으로 자동 연결하지 않습니다.</p>
      {legacyCandidate&&!moduleLink&&<p className="v2-meta">이 브라우저에만 저장된 기존 선택: {PROJECT_MODULES[legacyCandidate as keyof typeof PROJECT_MODULES].label}. 버튼을 눌러 계정에 명시적으로 이전할 수 있습니다.</p>}
      {moduleLinkError&&<p className="v2-meta" role="alert">계정 연결 상태를 불러오지 못했습니다. 새 연결은 저장하지 않았습니다.</p>}
      {moduleError&&<p className="v2-meta" role="alert">연결을 저장하지 못했습니다 ({moduleError}). 새로고침 후 다시 확인해 주세요.</p>}
      <div className="v2-settings-links">
        {Object.values(PROJECT_MODULES).map(m => <button key={m.id} type="button" className="v2-btn" disabled={savingModule||moduleLinkError} aria-pressed={screenModule === m.id} onClick={() => void choose(screenModule === m.id ? null : m.id)}>{savingModule?'저장 중…':legacyCandidate===m.id&&!moduleLink?'이전 · ':''}{m.label}</button>)}
      </div>
      <p className="v2-meta v2-num" style={{ margin: 0 }}>프로젝트 ID {project.id}</p>
    </details>
  </>;
}

function ModulePage({ moduleId, linkedProjectId, projects, goals, journal, lamEntries, library, params, navigate }: { moduleId: string; linkedProjectId:string|null; projects: Project[]; goals:Goal[]; journal:Journal[]; lamEntries: LamEntry[]; library: LibraryItem[]; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const linked = linkedProjectId;
  const project = projects.find(p => p.id === linked);
  const meta = PROJECT_MODULES[moduleId as keyof typeof PROJECT_MODULES];
  return <>
    <div>
      <NavLink to={project ? { id: project.id } : {}} navigate={navigate} className="v2-back">‹ {project ? project.title : "프로젝트"}</NavLink>
      <h1 className="v2-h1" style={{ marginTop: 2 }}>{meta.label}</h1>
      {!project && <p className="v2-meta" style={{ margin: "4px 0 0" }}>아직 프로젝트와 연결되지 않았습니다. 프로젝트 상세의 &lsquo;전용 화면 연결&rsquo;에서 고를 수 있습니다.</p>}
    </div>
    {project ? <ProjectWorkspace project={project} goals={goals} journal={journal} library={library} lamEntries={lamEntries} module={moduleId} params={{ ...params, id:project.id, pt:params.pt??(moduleId==="lam"?"learning":moduleId==="patent"?"patent":"dev") }} navigate={navigate} /> : <p className="v2-empty">먼저 연결할 프로젝트를 선택해 주세요.</p>}
  </>;
}
