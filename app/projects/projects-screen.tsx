"use client";
import { useT } from "@/app/components/v2/settings/preferences";
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { Archive, ChevronRight, FolderKanban, ListTodo, MoreHorizontal, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { ProjectTrash, useProjectDelete } from "@/app/components/v2/project/project-trash";
import { periodLabel } from "@/lib/projects/period-label.mjs";
import { GoalCells, paceOf, type Pace } from "@/app/components/v2/project/goal-cells";
import PopoverMenu from "@/app/components/v2/popover-menu";
import AppShell from "@/app/components/v2/app-shell";
import ProjectOrderEditor from "@/app/components/v2/project/project-order-editor";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";
import { useProjects } from "@/app/components/v2/project/project-store";
import { StatusBadge } from "@/app/components/v2/ui";
import ProjectForm from "@/app/components/v2/project/project-form";
import ProjectSwatch from "@/app/components/v2/project/project-swatch";
import ClampTitle from "@/app/components/v2/home/clamp-title";
import { applyOrder, appearanceFor, readDisplaySettings, saveDisplaySettings, useDisplaySettings } from "@/app/components/v2/home/display-settings";
import { useGridDrag } from "@/app/components/v2/project/project-grid-drag";
import { notify } from "@/app/components/v2/notice";
import ProjectWorkspace from "@/app/components/v2/project/project-workspace";
import ProjectCover from "@/app/components/v2/project/project-cover";
import GoalSummary from "@/app/components/v2/project/goal-summary";
import NewProjectFlow from "@/app/components/v2/project/new-project-flow";
import { keepDots } from "@/app/components/v2/text";
import { projectDisplayTitle } from "@/lib/mobile-navigation.mjs";
import ProjectTitle from "@/app/components/v2/project/project-title";
import ConfirmDialog from "@/app/components/v2/confirm-dialog";
import { EmptyState } from "@/app/components/v2/icon-tile";
import { PROJECT_MODULES } from "@/lib/projects/project-modules.mjs";
import dynamic from "next/dynamic";
import ShellSkeleton from "@/app/components/v2/shell-skeleton";
import { ThirtyDaysProjectCard } from "@/app/components/v2/home/thirty-days-home-card";
import { InactiveProjects, ProjectStateBanner, useProjectOverrides, withOverrides, type ProjectState } from "@/app/components/v2/project/project-status-manager";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { isChallengeId, thirtyDaysApi } from "@/app/components/v2/personal-os/thirty-days-data";
// Personal OS (30-day experiment) lives in this shell as ?view=experiment, so no new worker route is needed.
const PersonalOsScreen = dynamic(() => import("@/app/components/v2/personal-os/personal-os-screen"), { ssr: false, loading: ({ error, retry }) => <ShellSkeleton active="projects" error={error} retry={retry} /> });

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
/** Restoring or moving a project out of Archived forgets that it was archived in this visit. */
const stateChanged = (id: string, next: ProjectState) => { if (next !== "archived") justArchived.delete(id); else justArchived.add(id); };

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
  useProjectOverrides();
  // Friends' build (2026-11-23): everyone has the 30 Days project. Someone who skipped it in onboarding (or joined
  // before it was a step) gets it here; Day 1 is the day it is created.
  const loadedProjects = life.data?.life.projects;
  useEffect(() => {
    if (!IS_FRIENDS || !loadedProjects || loadedProjects.some(p => /^experiment-[a-f0-9]{64}$/.test(p.id))) return;
    let alive = true;
    void thirtyDaysApi.bootstrap().then(() => { if (alive) window.dispatchEvent(new Event("yongju-private-refresh")); }).catch(() => undefined);
    return () => { alive = false; };
  }, [loadedProjects]);

  // Active Curlio project names, offered as the experiment task's project label (it stays a label until the API links ids).
  if (params.view === "experiment") return <PersonalOsScreen onBack={() => navigate({})} projectTitles={(life.data?.life.projects ?? []).filter(p => !p.archivedAt && p.status === "active").map(p => p.title)} />;
  if (!life.data) return <AppShell active="projects"><PrivateReadState read={life} /></AppShell>;
  const { goals, journal } = life.data.life;
  const projects = withOverrides(life.data.life.projects);
  const libraryItems = library.data?.items ?? [];
  const project = params.id ? projects.find(item => item.id === params.id) : undefined;
  const projectLink=project?moduleLinks?.find(link=>link.projectId===project.id)??null:null;
  const linkedProject=moduleLinks?.find(link=>link.module===params.module)??null;
  // Friends' build: owner project modules (dev log, LAM, patent) are not offered.
  const moduleId = IS_FRIENDS ? null : params.module && params.module in PROJECT_MODULES ? params.module : project ? projectLink?.module??null : null;

  // Top-left back (2026-11-23): a project → Projects; a module screen → its project (or Projects).
  const moduleProject = params.module && moduleId && !project ? projects.find(p => p.id === linkedProject?.projectId) : undefined;
  const back = params.id ? { label: "Projects", href: "/projects", onBack: () => navigate({}) }
    : params.module && moduleId ? (moduleProject ? { label: moduleProject.title, href: `/projects?id=${encodeURIComponent(moduleProject.id)}`, onBack: () => navigate({ id: moduleProject.id }) } : { label: "Projects", href: "/projects", onBack: () => navigate({}) })
    : undefined;
  return (
    <AppShell active="projects" maxWidth={1000} back={back}>
      <PrivateReadState read={library} />
      {params.id && !project ? <MissingProject />
        : project ? <ProjectDetail key={project.id} project={project} journal={journal} library={libraryItems} lamEntries={life.data.lamEntries} moduleId={moduleId} params={params} navigate={navigate} />
        : params.module && moduleId ? <ModulePage moduleId={moduleId} linkedProjectId={linkedProject?.projectId??null} projects={projects} journal={journal} lamEntries={life.data.lamEntries} library={libraryItems} params={params} navigate={navigate} />
        : <ProjectsList projects={projects} goals={goals} journal={journal} library={libraryItems} moduleLinks={moduleLinks??[]} openNew={params.new === "1"} navigate={navigate} />}
    </AppShell>
  );
}

function href(params: Params) { const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString(); return `/projects${q ? `?${q}` : ""}`; }
/** Link that navigates in place but stays a real link (new tab, copy, keyboard). */
export function NavLink({ to, navigate, className, children, label, pc }: { to: Params; navigate: (p: Params) => void; className?: string; children: React.ReactNode; label?: string; pc?: string }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); navigate(to); };
  // pc: the project colour (data-pc) that the card's tint and glow read in v2.css.
  return <a href={href(to)} className={className} onClick={onClick} aria-label={label} data-pc={pc}>{children}</a>;
}

function ProjectsList({ projects, goals, journal, library, moduleLinks, openNew, navigate }: { projects: Project[]; goals: Goal[]; journal: Journal[]; library: LibraryItem[]; moduleLinks:ModuleLink[]; openNew: boolean; navigate: (p: Params) => void }) {
  const [adding, setAdding] = useState(openNew);
  const t = useT();
  // Open the new-project flow and bring it into view (2026-11-26, user: "새 프로젝트를 누르면 상단으로"). The scroll runs
  // once the flow is on screen: on an iPhone a scroll started in the same tick as the insert at the top (or during
  // momentum) was dropped. Smooth first; if that was cut short, jump.
  const [scrollUp, setScrollUp] = useState(0);
  const openNewProject = useCallback(() => { setAdding(true); setScrollUp(n => n + 1); }, []);
  useEffect(() => {
    if (!scrollUp) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let check: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      check = setTimeout(() => { if (window.scrollY > 4) window.scrollTo({ top: 0 }); }, reduce ? 0 : 600);
    });
    return () => { cancelAnimationFrame(frame); clearTimeout(check); };
  }, [scrollUp]);
  // The top bar's "+" › New project, while Projects is already open.
  useEffect(() => {
    const open = () => openNewProject();
    window.addEventListener("yj-new-project", open);
    return () => window.removeEventListener("yj-new-project", open);
  }, [openNewProject]);
  const { items: execution } = useProjects();
  // UX-15: the list keeps showing while it re-reads, so a project archived a moment ago is moved out right away.
  // Once the server data says so, the server data alone decides (a later restore is shown correctly).
  for (const p of projects) if (p.archivedAt) justArchived.delete(p.id);
  const isArchived = (p: { id: string; archivedAt?: string | null }) => Boolean(p.archivedAt) || justArchived.has(p.id);
  const isExperiment = (p: Project) => isChallengeId(p.id); // habit challenges (the original experiment and Projects v2)
  const ordinary = projects;
  const live = ordinary.filter(p => !isArchived(p) && p.status === "active");
  const rest = ordinary.filter(p => isArchived(p) || p.status !== "active");
  const moduleFor = (project:Project) => moduleLinks.find(link=>link.projectId===project.id)?.module??null;
  // UX-18: one grid in the account's saved order (the same order as Home's cards); no "Other projects" group, so a
  // project never hides behind a category. Dev log and work projects say what they are on the card instead.
  const { item: layout } = useDisplaySettings();
  const saved = applyOrder(live, layout?.projectOrder);
  // Friends' build: the 30 Days project is the default first project unless the person has placed it themselves.
  const ordered = IS_FRIENDS && !saved.some(p => isExperiment(p) && layout?.projectOrder?.includes(p.id)) ? [...saved.filter(isExperiment), ...saved.filter(p => !isExperiment(p))] : saved;
  // Long-press a card and drag it (2026-11-24): the new order is the same saved projectOrder as Home's cards.
  const commitOrder = async (next: string[]) => {
    const item = readDisplaySettings().item;
    if (!item) { notify(t("Couldn’t save the order.", "순서를 저장하지 못했어요.")); return false; }
    const shownIds = new Set(next), queue = [...next];
    const merged = item.projectOrder.map(id => shownIds.has(id) ? queue.shift()! : id);
    try { await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: item.sectionOrder, projectOrder: [...merged, ...queue], projectAppearance: item.projectAppearance }); return true; }
    catch { notify(t("Couldn’t save the order. It’s back as it was.", "순서를 저장하지 못해 원래대로 돌렸어요.")); return false; }
  };
  const { gridRef, shown: dragShown, lifted, pressing, onPointerDown } = useGridDrag(ordered.map(p => p.id), commitOrder);
  const byId = new Map(ordered.map(p => [p.id, p]));
  const card=(project:Project)=>isExperiment(project)?<ThirtyDaysProjectCard key={project.id} projectId={project.id} name={project.title} variant="projects" />:<ProjectCard key={project.id} project={project} journal={journal} library={library} linked={moduleFor(project)} nextAction={execution[project.id]?.nextAction??null} pace={paceOf(execution[project.id])} progress={execution[project.id]?.progress ?? null} navigate={navigate}/>;
  return <>
    {/* Title alone (2026-11-24): the header pill crowded the top bar's round buttons; a new project starts from the
        grid's last tile or the top bar's "+" menu (yj-new-project). */}
    <header className="v2-page-head"><h1 className="v2-h1">{t("Projects", "프로젝트")}</h1></header>
    {adding && <NewProjectFlow onCancel={() => setAdding(false)} onDone={id => { setAdding(false); navigate({ id }); }} />}
    {live.length === 0 && !adding ? <EmptyState icon={FolderKanban} title={t("No projects yet", "아직 프로젝트가 없어요")} action={<button type="button" className="v2-btn v2-btn-primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" />{t("New project", "새 프로젝트")}</button>} /> : <>
      <section className="v2-section" aria-label={t("Active projects", "진행 중인 프로젝트")}><div ref={gridRef} className="v2-project-grid" data-dragging={lifted ? "" : undefined} onPointerDown={onPointerDown}>{dragShown.map(id => { const project = byId.get(id); return project && <div key={id} className="v2-pj-cell" data-drag-id={id} data-lifted={lifted === id || undefined} data-pressing={pressing === id || undefined}>{card(project)}</div>; })}
        {/* The list ends with a quiet dashed "add" tile, the same pattern as Home's 추가하기 cell (2026-11-13). */}
        {!adding && <button type="button" className="v2-add-tile v2-project-add" onClick={openNewProject}><span className="v2-add-tile-ico" aria-hidden="true"><Plus size={14} /></span>{t("New project", "새 프로젝트")}</button>}
      </div></section>
    </>}
    {rest.length > 0 && <details className="v2-details v2-inactive-details"><summary>{t("On hold, complete or archived", "보류·완료·보관")}<span className="v2-badge v2-badge-neutral v2-num">{rest.length}</span></summary>
      <InactiveProjects projects={rest} href={p => href({ id: p.id })} onChanged={stateChanged} onOpen={(p, event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); navigate({ id: p.id }); }} />
    </details>}
    <ProjectTrash />
    {/* Reorder (2026-11-23): at the very bottom, like Edit Home at the bottom of Home. */}
    {!adding && <ProjectOrderEditor projects={ordered.map(p => ({ id: p.id, title: projectDisplayTitle(p.title) }))} />}
  </>;
}

function ProjectCard({ project, journal, library, linked, nextAction, pace = null, progress = null, navigate }: { project: Project; journal: Journal[]; library: LibraryItem[]; linked:ModuleKind|null; nextAction:string|null; pace?: Pace | null; progress?: { done: number; total: number } | null; navigate: (p: Params) => void }) {
  const { item: layout } = useDisplaySettings();
  const memos = journal.filter(j => j.projectId === project.id);
  const materials = library.filter(l => l.projectId === project.id);
  const latest = memos[0];
  const t = useT();
  // Korean by default (2026-11-26, user screenshot: "Patent progress…", "LAM Onboarding", "10 materials").
  const mod = linked ? PROJECT_MODULES[linked] : null;
  const kind = mod ? t(mod.label, mod.labelKo) : null;
  const title = projectDisplayTitle(project.title);
  const counts = [memos.length ? t(`${memos.length} ${memos.length === 1 ? "note" : "notes"}`, `메모 ${memos.length}개`) : null, materials.length ? t(`${materials.length} ${materials.length === 1 ? "material" : "materials"}`, `자료 ${materials.length}개`) : null].filter(Boolean);
  // With tasks but no chosen next one, the card shows the count (C5) rather than asking to set one up.
  const taskCount = !nextAction && progress && progress.total > 0 ? progress : null;
  const empty = !project.description && !mod && !nextAction && !latest && !counts.length && !taskCount;
  return <NavLink to={{ id: project.id }} navigate={navigate} className="v2-project-card" pc={appearanceFor(layout, project.id).color}>
    {pace && <span className="v2-period-badge">{periodLabel(pace.days)}</span>}
    <span className="v2-project-card-top"><ProjectSwatch projectId={project.id} size={16} /><span className="v2-project-card-title" title={title}>{keepDots(title)}</span><span className="v2-kind-tag" data-kind="goal">{t("Project", "프로젝트")}</span>{(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? t("Archived", "보관됨") : project.status === "paused" ? t("On hold", "보류") : t("Complete", "완료")}</StatusBadge>}<ChevronRight size={18} aria-hidden="true" className="v2-row-chevron" /></span>
    {pace && <GoalCells pace={pace} compact />}
    {project.description ? <span className="v2-project-card-desc">{project.description}</span> : mod && <span className="v2-project-card-desc">{t(mod.summary, mod.summaryKo)}</span>}
    {kind && kind !== title && <span className="v2-meta v2-project-card-kind">{kind}</span>}
    {nextAction && <span className="v2-project-card-line"><ListTodo size={14} aria-hidden="true" /><span>{nextAction}</span></span>}
    {!nextAction && latest && <span className="v2-meta v2-project-card-line"><NotebookPen size={13} aria-hidden="true" />{latest.title}</span>}
    {counts.length > 0 && <span className="v2-meta v2-num">{counts.join(" · ")}</span>}
    {/* An empty card (U2, 2026-11-26) says what to do next instead of staying blank; the tap opens the project's 할 일. */}
    {taskCount && <span className="v2-meta v2-project-card-line v2-num"><ListTodo size={13} aria-hidden="true" />{t(`Tasks ${taskCount.done}/${taskCount.total}`, `할 일 ${taskCount.done}/${taskCount.total}`)}</span>}
    {empty && <span className="v2-project-card-line v2-project-card-empty"><Plus size={14} aria-hidden="true" /><span>{t("Set the next task", "다음 할 일 정하기")}</span></span>}
  </NavLink>;
}

function MissingProject() {
  return <p className="v2-empty"><strong>Project not found</strong></p>;
}

/** Project detail (UX-08): name (editable) and its tabs. The 전용 화면 연결 and 상태·실행 예정일 panels moved to 설정 › 추가 관리. */
function ProjectDetail({ project, journal, library, lamEntries, moduleId, params, navigate }: { project: Project; journal: Journal[]; library: LibraryItem[]; lamEntries: LamEntry[]; moduleId: string | null; params: Params; navigate: (p: Params, replace?: boolean) => void }) {
  const [archiving,setArchiving]=useState(false);
  const remover = useProjectDelete(() => navigate({}));
  const { item: display } = useDisplaySettings();
  const t = useT();
  const [editing,setEditing]=useState(false),[savingProject,setSavingProject]=useState(false),[projectError,setProjectError]=useState<string|null>(null);
  const screenModule=moduleId;
  const updateProject = async (changes:{archived?:boolean}) => {
    setSavingProject(true);setProjectError(null);
    try {
      const response=await fetch(`/api/projects/${encodeURIComponent(project.id)}`,{method:'PATCH',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:project.updatedAt,...changes})});
      const result=await response.json() as {ok?:boolean;code?:string};
      if(!response.ok||!result.ok)throw new Error(result.code??'storage_unavailable');
      window.dispatchEvent(new Event('yongju-private-refresh'));
      if(changes.archived){justArchived.add(project.id);navigate({});}
    } catch(error) { setProjectError(error instanceof Error?error.message:'storage_unavailable'); }
    finally { setSavingProject(false); }
  };
  // UX-18: one "Edit project" form for name, short description, icon and colour (was an inline rename only).
  return <>
    <div>
      <ProjectCover seed={project.id} tone={appearanceFor(display, project.id).color}>
        <header className="v2-page-head v2-project-head" style={{ marginTop: 2 }}>
          <ProjectSwatch projectId={project.id} size={16} />
          <ProjectTitle title={projectDisplayTitle(project.title)} />
          {(project.archivedAt || STATUS[project.status]) && <StatusBadge tone="neutral">{project.archivedAt ? "Archived" : STATUS[project.status]}</StatusBadge>}
          {/* Edit and archive behind one "⋯" (2026-11-25, user: "the two buttons sit together and archive doesn't read as archive"). */}
          {/* 삭제 (2026-11-26): last, in red, after a separator; an archived project keeps only 삭제 here (restore is in its banner). */}
          <span className="v2-quick-row"><PopoverMenu label={t("Project options", "프로젝트 메뉴")} triggerClassName="v2-icon-btn" items={[
            ...(project.archivedAt ? [] : [
              { key: "edit", label: t("Edit name and look", "이름·모양 편집"), icon: Pencil, onSelect: () => setEditing(true) },
              { key: "archive", label: t("Archive", "보관하기"), icon: Archive, onSelect: () => setArchiving(true), disabled: savingProject, separatorBefore: true },
            ]),
            { key: "delete", label: t("Delete", "삭제"), icon: Trash2, danger: true, disabled: savingProject, separatorBefore: !project.archivedAt, onSelect: () => remover.ask(project) },
          ]}><MoreHorizontal size={18} aria-hidden="true" /></PopoverMenu></span>
        </header>
      </ProjectCover>
      {!project.archivedAt && <GoalSummary projectId={project.id} targetDate={project.targetDate} />}
      <ProjectStateBanner project={project} onChanged={stateChanged} />
      {projectError&&<p className="v2-meta" role="alert">{t("Couldn’t save the project. Try again.", "프로젝트를 저장하지 못했어요. 다시 시도해 주세요.")}</p>}
      <ConfirmDialog open={archiving} title={t("Archive this project?", "이 프로젝트를 보관할까요?")} confirmLabel={t("Archive", "보관")} busy={savingProject} onCancel={()=>setArchiving(false)} onConfirm={()=>{void updateProject({archived:true}).finally(()=>setArchiving(false));}}>{t("It leaves your lists. Tasks, notes and materials stay, and you can restore it any time.", "목록에서 숨겨져요. 할 일·메모·자료는 그대로 남고, 언제든 복원할 수 있어요.")}</ConfirmDialog>
      {remover.dialog}
      {editing ? <ProjectForm project={project} onCancel={()=>setEditing(false)} onDone={()=>setEditing(false)} />
        : project.description && <ClampTitle text={project.description} className="v2-body v2-project-desc" />}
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
      <h1 className="v2-h1" style={{ marginTop: 2 }}>{meta.label}</h1>
      {!project && <p className="v2-meta" style={{ margin: "4px 0 0" }}>Not linked to a project yet. Link it in <a href="/settings#projects-admin">Settings › More</a>.</p>}
    </div>
    {project ? <ProjectWorkspace project={project} journal={journal} library={library} lamEntries={lamEntries} module={moduleId} params={{ ...params, id:project.id, pt:params.pt??(moduleId==="lam"?"learning":moduleId==="patent"?"patent":"dev") }} navigate={navigate} /> : <p className="v2-empty">Choose a project to link first.</p>}
  </>;
}
