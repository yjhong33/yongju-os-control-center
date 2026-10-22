"use client";
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { Archive, Check, ChevronRight, FolderKanban, ListTodo, NotebookPen, Pencil, Plus, X } from "lucide-react";
import AppShell from "@/app/components/v2/app-shell";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";
import { useProjects } from "@/app/components/v2/project/project-store";
import { StatusBadge } from "@/app/components/v2/ui";
import { CreateForm, Field, SelectField } from "@/app/components/v2/life/life-forms";
import ProjectWorkspace from "@/app/components/v2/project/project-workspace";
import { keepDots } from "@/app/components/v2/text";
import { projectDisplayTitle } from "@/lib/mobile-navigation.mjs";
import ProjectTitle from "@/app/components/v2/project/project-title";
import ConfirmDialog from "@/app/components/v2/confirm-dialog";
import IconTile, { EmptyState, projectKind } from "@/app/components/v2/icon-tile";
import { PROJECT_MODULES } from "@/lib/projects/project-modules.mjs";

export type Project = { id: string; goalId: string | null; title: string; description: string | null; status: string; targetDate: string | null; updatedAt: string; archivedAt: string | null; provenance: string };
type Goal = { id: string; title: string; archivedAt: string | null };
type Journal = { id: string; occurredAt: string; title: string; body: string; projectId: string | null; createdAt: string };
export type LamEntry = { id: string; studyDate: string; dayNumber: number | null; topic: string; answer: string; quizScore: number | null; keyMistake: string | null; understanding: number | null; studyMinutes: number | null; hardestPart: string | null; reviewDate: string | null; nextDepth: string | null; createdAt: string; provenance: string };
export type LibraryItem = { id: string; kind: string; title: string; receivedOn: string; lessonDate?:string|null; gmailReceivedAt?:number|null; dayNumber?:number|null; gmailMessageId?:string|null; gmailThreadId?:string|null; gmailRelation?:string|null; relatedGmailMessageId?:string|null; readAt: string | null; projectId: string | null; topic: string | null; snippet: string | null; sourceRef: string | null; sourceService: string | null };
type LifeRead = { life: { goals: Goal[]; projects: Project[]; journal: Journal[] }; lamEntries: LamEntry[] };
export type Params = Record<string, string>;
type ModuleKind=keyof typeof PROJECT_MODULES;
type ModuleLink={projectId:string;module:ModuleKind;version:number;updatedAt:string};
const STATUS: Record<string, string> = { paused: "On hold", completed: "Complete" };

function readParams(): Params {
  const url = new URL(window.location.href);
  const params: Params = Object.fromEntries(url.searchParams);
  // Old Lam links (/lam-journal#lam-<id>) arrive here through a redirect that keeps the fragment.
  const lam = /^#lam-(.+)$/.exec(url.hash);
  if (params.module === "lam" && lam && !params.entry) params.entry = decodeURIComponent(lam[1]);
  return params;
}

/** /projects (UX-02): one shell for the list, a project's detail (?id=) and a project screen opened directly (?module=). */
/** Ids archived in this page visit, shown as archived until the re-read confirms it (UX-15). */
const justArchived = new Set<string>();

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
        : project ? <ProjectDetail key={project.id} project={project} journal={journal} library={libraryItems} lamEntries={life.data.lamEntries} moduleId={moduleId} params={params} navigate={navigate} />
        : params.module && moduleId ? <ModulePage moduleId={moduleId} linkedProjectId={linkedProject?.projectId??null} projects={projects} journal={journal} lamEntries={life.data.lamEntries} library={libraryItems} params={params} navigate={navigate} />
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
  // UX-15: the list keeps showing while it re-reads, so a project archived a moment ago is moved out right away.
  // Once the server data says so, the server data alone decides (a later restore is shown correctly).
  for (const p of projects) if (p.archivedAt) justArchived.delete(p.id);
  const isArchived = (p: { id: string; archivedAt?: string | null }) => Boolean(p.archivedAt) || justArchived.has(p.id);
  const live = projects.filter(p => !isArchived(p) && p.status === "active");
  const rest = projects.filter(p => isArchived(p) || p.status !== "active");
  const moduleFor = (project:Project) => moduleLinks.find(link=>link.projectId===project.id)?.module??null;
  const kind = (project:Project) => { const moduleId=moduleFor(project);return moduleId?PROJECT_MODULES[moduleId]?.kind??null:null; };
  const work=live.filter(project=>kind(project)==="work"),dev=live.filter(project=>kind(project)==="dev"),other=live.filter(project=>!kind(project));
  const card=(project:Project)=><ProjectCard key={project.id} project={project} journal={journal} library={library} linked={moduleFor(project)} nextAction={execution[project.id]?.nextAction??null} navigate={navigate}/>;
  return <>
    <header className="v2-page-head v2-page-head-split">
      <h1 className="v2-h1">Projects</h1>
      <button type="button" className="v2-btn v2-btn-primary" aria-expanded={adding} onClick={() => setAdding(v => !v)}>{adding ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{adding ? "Close" : "New project"}</button>
    </header>
    {adding && <CreateForm type="project" label="New project" button="Save project" onDone={() => setAdding(false)}>
      <Field name="title" label="Project name" placeholder="e.g. Patent commercialization" required autoFocus />
      <Field name="description" label="Description (optional)" placeholder="What this project covers" />
      <SelectField name="goalId" label="Goal (optional)" options={goals.filter(g => !g.archivedAt).map(g => ({ id: g.id, name: g.title }))} placeholder="No goal" />
    </CreateForm>}
    {live.length === 0 && !adding ? <EmptyState icon={FolderKanban} title="No projects yet" action={<button type="button" className="v2-btn v2-btn-primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />New project</button>} /> : <>
      {work.length>0&&<section className="v2-section" aria-label="Work projects"><div className="v2-project-grid">{work.map(card)}</div></section>}
      {other.length>0&&<section className="v2-section" aria-label="Other projects">{work.length>0&&<h2 className="v2-section-label">Other projects</h2>}<div className="v2-project-grid">{other.map(card)}</div></section>}
      {dev.length>0&&<section className="v2-section" aria-labelledby="pl-dev"><h2 id="pl-dev" className="v2-section-label">Dev log</h2><div className="v2-project-grid">{dev.map(card)}</div></section>}
    </>}
    {rest.length > 0 && <details className="v2-details"><summary>On hold, complete or archived · {rest.length}</summary><div className="v2-project-grid">{rest.map(card)}</div></details>}
  </>;
}

function ProjectCard({ project, journal, library, linked, nextAction, navigate }: { project: Project; journal: Journal[]; library: LibraryItem[]; linked:ModuleKind|null; nextAction:string|null; navigate: (p: Params) => void }) {
  const kind = projectKind(linked);
  const memos = journal.filter(j => j.projectId === project.id);
  const materials = library.filter(l => l.projectId === project.id);
  const latest = memos[0];
  return <NavLink to={{ id: project.id }} navigate={navigate} className="v2-project-card">
    <span className="v2-project-card-top"><IconTile icon={kind.icon} tone={kind.tone} /><span className="v2-project-card-title" title={projectDisplayTitle(project.title)}>{keepDots(projectDisplayTitle(project.title))}</span>{(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "Archived" : STATUS[project.status]}</StatusBadge>}<ChevronRight size={18} aria-hidden="true" className="v2-row-chevron" /></span>
    {linked ? <span className="v2-project-card-desc">{PROJECT_MODULES[linked].summary}</span> : project.description && <span className="v2-project-card-desc">{project.description}</span>}
    {nextAction && <span className="v2-project-card-line"><ListTodo size={14} aria-hidden="true" /><span>{nextAction}</span></span>}
    {!nextAction && latest && <span className="v2-meta v2-project-card-line"><NotebookPen size={13} aria-hidden="true" />{latest.title}</span>}
    {(memos.length > 0 || materials.length > 0) && <span className="v2-meta v2-num">{[memos.length ? `${memos.length} ${memos.length === 1 ? "note" : "notes"}` : null, materials.length ? `${materials.length} ${materials.length === 1 ? "material" : "materials"}` : null].filter(Boolean).join(" · ")}</span>}
  </NavLink>;
}

function MissingProject({ navigate }: { navigate: (p: Params) => void }) {
  return <><NavLink to={{}} navigate={navigate} className="v2-back">‹ Projects</NavLink><p className="v2-empty"><strong>Project not found</strong> It may be archived or marked as test data. Pick it again from the list.</p></>;
}

/** Project detail (UX-08): name (editable) and its tabs. The 전용 화면 연결 and 상태·실행 예정일 panels moved to 설정 › 추가 관리. */
function ProjectDetail({ project, journal, library, lamEntries, moduleId, params, navigate }: { project: Project; journal: Journal[]; library: LibraryItem[]; lamEntries: LamEntry[]; moduleId: string | null; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const [archiving,setArchiving]=useState(false);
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
      if(changes.archived){justArchived.add(project.id);navigate({});}
    } catch(error) { setProjectError(error instanceof Error?error.message:'storage_unavailable'); }
    finally { setSavingProject(false); }
  };
  return <>
    <div>
      <NavLink to={{}} navigate={navigate} className="v2-back">‹ Projects</NavLink>
      <header className="v2-page-head v2-project-head" style={{ marginTop: 2 }}>
        {editingTitle?<label className="v2-field" style={{flex:1,margin:0}}><span className="v2-sr-only">Project name</span><input aria-label="Project name" value={titleDraft} maxLength={160} onChange={event=>setTitleDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();if(titleDraft.trim()&&titleDraft.trim()!==project.title)void updateProject({title:titleDraft.trim()});else setEditingTitle(false);}if(event.key==='Escape')setEditingTitle(false);}} autoFocus /></label>:<ProjectTitle title={projectDisplayTitle(project.title)} />}
        {(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "Archived" : STATUS[project.status]}</StatusBadge>}
        {!project.archivedAt&&<span className="v2-quick-row">{editingTitle?<><button type="button" className="v2-icon-btn" aria-label="Save name" disabled={savingProject||!titleDraft.trim()} onClick={()=>void updateProject({title:titleDraft.trim()})}><Check size={16} aria-hidden="true" /></button><button type="button" className="v2-icon-btn" aria-label="Cancel renaming" disabled={savingProject} onClick={()=>{setTitleDraft(project.title);setEditingTitle(false);}}><X size={16} aria-hidden="true" /></button></>:<><button type="button" className="v2-icon-btn" aria-label="Rename project" onClick={()=>{setTitleDraft(project.title);setEditingTitle(true);}}><Pencil size={16} aria-hidden="true" /></button><button type="button" className="v2-icon-btn" aria-label="Archive project" disabled={savingProject} onClick={()=>setArchiving(true)}><Archive size={16} aria-hidden="true" /></button></>}</span>}
      </header>
      {projectError&&<p className="v2-meta" role="alert">Couldn’t save the project ({projectError}). Check the latest state.</p>}
      <ConfirmDialog open={archiving} title="Archive this project?" confirmLabel="Archive" busy={savingProject} onCancel={()=>setArchiving(false)} onConfirm={()=>{void updateProject({archived:true}).finally(()=>setArchiving(false));}}>“{project.title}” leaves the active lists. Its notes, materials, learning records and links are kept, and it can be restored.</ConfirmDialog>
      {project.description && <p className="v2-body" style={{ marginTop: 4 }}>{project.description}</p>}
    </div>

    <ProjectWorkspace project={project} journal={journal} library={library} lamEntries={lamEntries} module={screenModule} params={params} navigate={navigate} />

  </>;
}

function ModulePage({ moduleId, linkedProjectId, projects, journal, lamEntries, library, params, navigate }: { moduleId: string; linkedProjectId:string|null; projects: Project[]; journal:Journal[]; lamEntries: LamEntry[]; library: LibraryItem[]; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const linked = linkedProjectId;
  const project = projects.find(p => p.id === linked);
  const meta = PROJECT_MODULES[moduleId as keyof typeof PROJECT_MODULES];
  return <>
    <div>
      <NavLink to={project ? { id: project.id } : {}} navigate={navigate} className="v2-back v2-back-title" label={project ? `Back to ${project.title}` : undefined}>‹ {project ? project.title : "Projects"}</NavLink>
      <h1 className="v2-h1" style={{ marginTop: 2 }}>{meta.label}</h1>
      {!project && <p className="v2-meta" style={{ margin: "4px 0 0" }}>Not linked to a project yet. Link it in <a href="/settings#projects-admin">Settings › More</a>.</p>}
    </div>
    {project ? <ProjectWorkspace project={project} journal={journal} library={library} lamEntries={lamEntries} module={moduleId} params={{ ...params, id:project.id, pt:params.pt??(moduleId==="lam"?"learning":moduleId==="patent"?"patent":"dev") }} navigate={navigate} /> : <p className="v2-empty">Choose a project to link first.</p>}
  </>;
}
