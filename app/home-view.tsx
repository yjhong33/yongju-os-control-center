"use client";
import { usePrefs, useT } from "@/app/components/v2/settings/preferences";
import type { HomeData } from "./home-screen";
import type { MailboxPage } from "./components/v2/attention/attention-api";
import HomeAttention from "./components/v2/attention/home-attention";
import Link from "next/link";
import { FolderKanban, LayoutList, Plus } from "lucide-react";
import ThirtyDaysHomeCard, { ThirtyDaysProjectCard } from "./components/v2/home/thirty-days-home-card";
import HomeTodo from "./components/v2/home/home-todo";
import { Kanban } from "@phosphor-icons/react/ssr";
import { EmptyState } from "./components/v2/icon-tile";
import AppShell from "./components/v2/app-shell";
import { buildNowList } from "./components/v2/home/focus.mjs";
import HomeProjectCard, { type HomeTask } from "./components/v2/project/project-quick-actions";
import { useProjects } from "./components/v2/project/project-store";
import { behindBy, paceOf } from "./components/v2/project/goal-cells";
import { useEffect, useState, type ReactNode } from "react";
import { HomeSchedule, type HomeCalendarRead } from "./components/v2/calendar/home-calendar";
import HomeHero from "./components/v2/home/home-hero";
import HomeEditor from "./components/v2/home/home-editor";
import { applyOrder, saveDisplaySettings, sectionOrder, useDisplaySettings, type DisplaySettings, type SectionKey } from "./components/v2/home/display-settings";
import { usePrivateRead } from "./components/v2/private-read";
import { HOME_URLS, kstToday } from "./home-reads";
import { dateLocale } from "../lib/ui-locale.mjs";
import { isChallengeId } from "./components/v2/personal-os/thirty-days-data";

const isExperiment = (id: string) => isChallengeId(id); // the original experiment and other habit challenges
type NowItem = ReturnType<typeof buildNowList>[number];

function formatKoreanDate(isoDate: string) {
  return new Intl.DateTimeFormat(dateLocale(), { timeZone: "Asia/Seoul", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${isoDate}T12:00:00+09:00`));
}
const projectHref = (id: string) => `/projects?id=${encodeURIComponent(id)}`;

/**
 * Home (UX-09, reordered in UX-15). Reading order on every width: date · weather · Tasks → this week's theme → Today →
 * Next actions (each project's open tasks) → Needs Attention.
 * 필수 확인 (was 이번 주 도착, same rule: actual arrival this week, Asia/Seoul) moved up so its heading and first items are on
 * the first mobile screen; it shows 3 and expands in place.
 * The separate "지금 할 일" and "Lam 리터치" sections are gone from home (to-dos stay in their projects, learning in the Lam
 * project); no data or feature behind them is removed. Desktop puts 오늘 일정 in the right column without changing DOM order.
 * UX-18: section and card order come from the account's display settings (Edit Home at the bottom); "Save a material"
 * left Home (materials are still saved from a project's mail/material tabs and the library).
 */
export default function HomeView({ life, lamEntries, mail, mailError = null, retryMail, tasks = null, tasksFailed = false, retryTasks, tasksLoading = false }: { life: HomeData["life"]; lamEntries: HomeData["lamEntries"]; mail: MailboxPage | null; mailError?: number | null; retryMail?: () => void; tasks?: HomeTask[] | null; tasksFailed?: boolean; tasksLoading?: boolean; retryTasks?: () => void }) {
  const t = useT();
  const mailOn = usePrefs().mail; // Settings › 메일 (off by default in the friends' build)
  const today = kstToday();
  const calendar = usePrivateRead<NonNullable<HomeCalendarRead["data"]>>(HOME_URLS.calendar(today)) as HomeCalendarRead;

  const projects = life.projects.filter(project => !project.archivedAt);
  // Urgency (overdue / due today / planned today) orders the cards; it is no longer shown as a separate to-do list.
  const now = buildNowList({ projects: life.executionAvailable ? projects : projects.map(p => ({ ...p, execution: null })), goals: [], lamEntries: [], todayIso: today }) as NowItem[];
  const urgency = new Map(now.filter(item => item.kind === "project").map((item, index) => [item.projectId, index]));
  // UX-18: the account's saved card order (Edit Home) decides; without one, the most urgent next action comes first.
  // The old "pin to Home" value is kept on the project but no longer reorders Home, so it can't override a saved order.
  const { item: layout } = useDisplaySettings();
  const byUrgency = projects.filter(project => project.status === "active").sort((a, b) => (urgency.get(a.id) ?? 99) - (urgency.get(b.id) ?? 99));
  const ordered = layout ? applyOrder(byUrgency, layout.projectOrder) : byUrgency;
  // Deadline risk (N4, 2026-11-26): goal projects behind their pace ("N칸 늦음") come first, most behind first; the rest
  // keep the saved order. Their cards carry the warm "N칸 늦음" label.
  const { items: execution } = useProjects();
  const behind = new Map(ordered.map(p => [p.id, behindBy(paceOf(execution[p.id], today))]));
  const activeProjects = [...ordered.filter(p => behind.get(p.id)).sort((a, b) => behind.get(b.id)! - behind.get(a.id)!), ...ordered.filter(p => !behind.get(p.id))];
  const order = sectionOrder(layout);
  // Settings › Home layout links here with ?edit=layout: the editor opens once and the parameter is dropped. Home is
  // client-only (home-deferred.tsx, ssr: false), so the URL can be read for the first state.
  const [editing, setEditing] = useState(() => new URL(window.location.href).searchParams.get("edit") === "layout");
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("edit") !== "layout") return;
    url.searchParams.delete("edit"); window.history.replaceState(window.history.state, "", url);
    requestAnimationFrame(() => document.querySelector(".v2-home-editor")?.scrollIntoView({ block: "start" }));
  }, []);
  // The order before "Restore default order", kept here so the Undo below survives the editor closing.
  const [resetFrom, setResetFrom] = useState<DisplaySettings | null>(null);
  const heldProjects = projects.filter(project => project.status === "paused");
  // UX-15: open tasks per project from the one task read, in the saved order (a long press on Home drags a task to a new place).
  const tasksByProject = new Map<string, HomeTask[]>();
  for (const task of tasks ?? []) tasksByProject.set(task.projectId, [...(tasksByProject.get(task.projectId) ?? []), task]);
  for (const list of tasksByProject.values()) list.sort((a, b) => a.position - b.position);

  const isFirstRun = life.domains.length === 0 && life.goals.length === 0 && projects.length === 0 && life.journal.length === 0 && lamEntries.length === 0 && mail !== null && mail.summary.total === 0;

  const nextActions = <section key="next-actions" className="v2-home-sec v2-home-left v2-role-project" aria-labelledby="pj-h">
            <div className="v2-home-sec-head"><h2 id="pj-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="violet" aria-hidden="true"><Kanban size={16} weight="duotone" /></span>{t("Projects", "프로젝트")}</h2><Link href="/projects">{t("All projects", "전체 프로젝트")}</Link></div>
            {!life.executionAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load project progress.</p>}
            {tasksLoading && <p role="status" className="v2-meta">Loading tasks…</p>}
            {tasksFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load the task lists, so each project shows its next action. {retryTasks && <button type="button" className="v2-link-btn" onClick={retryTasks}>Try again</button>}</p>}
            {activeProjects.length === 0 ? (
              <EmptyState icon={FolderKanban} title={t("No active projects", "진행 중인 프로젝트가 없어요")} action={<Link href="/projects?new=1" className="v2-btn v2-btn-primary"><Plus size={16} aria-hidden="true" />{t("New project", "새 프로젝트")}</Link>} />
            ) : (
              <div className="v2-pj-stack" data-count={Math.min(activeProjects.length, 6)}>{activeProjects.slice(0, 6).map(project => {
                // Card = project · its open tasks in order · one small menu. No dates (user request 2026-10-24).
                if (isExperiment(project.id)) return <ThirtyDaysProjectCard key={project.id} projectId={project.id} name={project.title} variant="home" />;
                const step = project.execution?.nextStepTitle ?? null;
                const action = step ?? project.nextAction ?? null;
                return <HomeProjectCard key={project.id} projectId={project.id} name={project.title} href={projectHref(project.id)} hasStep={Boolean(step)} actionTitle={action}
                  tasks={tasks ? tasksByProject.get(project.id) ?? [] : null} />;
              })}</div>
            )}
            {activeProjects.length > 6 && <Link href="/projects" className="v2-text-link">{activeProjects.length - 6} more in progress ›</Link>}
            {heldProjects.length > 0 && <Link href="/projects" className="v2-meta v2-text-link">{heldProjects.length} on hold</Link>}
          </section>;
  const sections: Record<SectionKey, ReactNode> = {
    today: <HomeSchedule key="today" today={today} read={calendar} />,
    "next-actions": nextActions,
    "needs-attention": mailOn ? <HomeAttention key="needs-attention" read={mail} error={mailError} retry={retryMail} /> : null,
  };

  return (
    <AppShell active="home" maxWidth={1160}>
      {/* Hero (2026-11-24): date, greeting with the name, real weather and this week's theme on a sky that follows the
          time of day and the weather (home-hero.tsx). */}
      <HomeHero today={today} dateLabel={formatKoreanDate(today)} projects={projects.map(({ id, title }) => ({ id, title }))} />


      <HomeTodo />

      {/* The experiment is an ordinary Next Actions card once it exists; this entry only offers to start it. */}
      {!life.projects.some(project => isExperiment(project.id)) && <ThirtyDaysHomeCard />}

      {/* UX-18: sections follow the account's saved order (DOM = screen order on phones). On wide screens Today sits in
          the right column and the others keep their saved order on the left. Editing replaces them until saved or cancelled. */}
      {editing ? <HomeEditor sections={order} cards={activeProjects.map(p => ({ id: p.id, title: p.title }))} onClose={() => setEditing(false)} onReset={setResetFrom} />
        : <div className="v2-home-grid" data-today-first={order[0] === "today" || undefined}>{order.map(key => sections[key])}</div>}
      {!editing && <HomeEditEntry onEdit={() => { setResetFrom(null); setEditing(true); }} previous={resetFrom} clearPrevious={() => setResetFrom(null)} />}
      {isFirstRun && <section className="v2-panel"><h2 className="v2-h2">Welcome</h2><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary">New project</Link></span></section>}
    </AppShell>
  );
}


/**
 * Bottom of Home: the way into "Edit Home" (UX-18). After "Restore default order" it also offers Undo, which saves the
 * previous order back (with the latest version) — never a browser-only change.
 */
function HomeEditEntry({ onEdit, previous, clearPrevious }: { onEdit: () => void; previous: DisplaySettings | null; clearPrevious: () => void }) {
  const { item } = useDisplaySettings();
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const undo = async () => {
    if (!previous || !item) return;
    try { await saveDisplaySettings({ expectedVersion: item.version, sectionOrder: previous.sectionOrder, projectOrder: item.projectOrder.slice().sort((a, b) => rank(previous.projectOrder, a) - rank(previous.projectOrder, b)), projectAppearance: item.projectAppearance }); clearPrevious(); setNote({ text: "Your previous order is back." }); }
    catch { setNote({ text: "Couldn’t restore the previous order. Reorder it in Edit Home.", error: true }); }
  };
  return <div className="v2-home-edit-entry">
    <button type="button" className="v2-btn v2-btn-ghost" onClick={() => { setNote(null); onEdit(); }}><LayoutList size={16} aria-hidden="true" />홈 화면 편집</button>
    {(previous || note) && <p className="v2-meta" role={note?.error ? "alert" : "status"} style={{ margin: 0, color: note?.error ? "var(--v2-danger)" : undefined }}>
      {note?.text ?? "Default order restored."}{previous && !note && <> <button type="button" className="v2-link-btn" onClick={() => void undo()}>Undo</button></>}</p>}
  </div>;
}
/** Position in a saved order; ids it doesn't know (projects added since) go last, in their current order. */
const rank = (order: string[], id: string) => { const i = order.indexOf(id); return i < 0 ? 1e6 : i; };
