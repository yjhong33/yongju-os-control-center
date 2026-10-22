"use client";
import type { HomeData, LibraryItem } from "./home-screen";
import Link from "next/link";
import { FolderKanban, Inbox, Plus } from "lucide-react";
import { EmptyState } from "./components/v2/icon-tile";
import AppShell from "./components/v2/app-shell";
import { buildNowList } from "./components/v2/home/focus.mjs";
import HomeWeeklyConcept from "./components/v2/weekly/home-weekly-concept";
import HomeProjectCard, { type HomeTask } from "./components/v2/project/project-quick-actions";
import { useProjects } from "./components/v2/project/project-store";
import { useState } from "react";
import { HomeSectionTitle, useHomeFold } from "./components/v2/home/home-section";
import { HomeSchedule, type HomeCalendarRead } from "./components/v2/calendar/home-calendar";
import HomeWeather from "./components/v2/weather/home-weather";
import HomeCapture from "./home-capture";
import LibraryCapture from "./components/v2/library/library-capture";
import { usePrivateRead } from "./components/v2/private-read";
import { HOME_URLS, kstToday } from "./home-reads";
import { currentKstWeekWindow, isWithinWindow, timestampMillis } from "@/lib/home/arrival-window.mjs";

const sourceLabels: Record<string, string> = { gmail: "Gmail", manual: "Saved by you", chatgpt: "ChatGPT", notion: "Notion" };
type NowItem = ReturnType<typeof buildNowList>[number];

function formatKoreanDate(isoDate: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${isoDate}T12:00:00+09:00`));
}
const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const projectHref = (id: string) => `/projects?id=${encodeURIComponent(id)}`;
type Arrival = { key: string; title: string; href: string; meta: string; on: string | number; timeLabel: string; unread: boolean; original: string | null };

/**
 * Home (UX-09, reordered in UX-15). Reading order on every width: date · weather · Tasks → this week's theme → Today →
 * Next actions (each project's open tasks) → Needs Attention.
 * 필수 확인 (was 이번 주 도착, same rule: actual arrival this week, Asia/Seoul) moved up so its heading and first items are on
 * the first mobile screen; it shows 3 and expands in place.
 * The separate "지금 할 일" and "Lam 리터치" sections are gone from home (to-dos stay in their projects, learning in the Lam
 * project); no data or feature behind them is removed. Desktop puts 오늘 일정 in the right column without changing DOM order.
 */
export default function HomeView({ life, lamEntries, library, tasks = null, tasksFailed = false, retryTasks }: { life: HomeData["life"]; lamEntries: HomeData["lamEntries"]; library: LibraryItem[]; tasks?: HomeTask[] | null; tasksFailed?: boolean; retryTasks?: () => void }) {
  const today = kstToday();
  const { items: execution } = useProjects();
  const nextFold = useHomeFold("next");
  const calendar = usePrivateRead<NonNullable<HomeCalendarRead["data"]>>(HOME_URLS.calendar(today)) as HomeCalendarRead;

  const projects = life.projects.filter(project => !project.archivedAt).map(project => ({ ...project, pinned: execution[project.id]?.pinned ?? false }));
  // Urgency (overdue / due today / planned today) orders the cards; it is no longer shown as a separate to-do list.
  const now = buildNowList({ projects: life.executionAvailable ? projects : projects.map(p => ({ ...p, execution: null })), goals: [], lamEntries: [], todayIso: today }) as NowItem[];
  const urgency = new Map(now.filter(item => item.kind === "project").map((item, index) => [item.projectId, index]));
  // 홈에 고정 = listed first. Then the most urgent next action, then the rest in their saved order.
  const activeProjects = projects.filter(project => project.status === "active")
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (urgency.get(a.id) ?? 99) - (urgency.get(b.id) ?? 99));
  const heldProjects = projects.filter(project => project.status === "paused");
  // Kind icon per card comes from the explicit module link (same read the Projects screen uses), never from the title.
  const moduleLinks = usePrivateRead<{ links: Array<{ projectId: string; module: string }> }>(HOME_URLS.modules);
  // UX-15: open tasks per project from the one task read, next task first, then by due date, then saved order.
  const tasksByProject = new Map<string, HomeTask[]>();
  for (const task of tasks ?? []) tasksByProject.set(task.projectId, [...(tasksByProject.get(task.projectId) ?? []), task]);
  for (const list of tasksByProject.values()) list.sort((a, b) => Number(b.isNext) - Number(a.isNext) || (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") || a.position - b.position);
  const modules = new Map((moduleLinks.data?.links ?? []).map(l => [l.projectId, l.module]));

  const weekWindow = currentKstWeekWindow();
  const arrivedThisWeek = library.filter(item => isWithinWindow(item.arrivalAt ?? item.receivedOn, weekWindow)).sort((a, b) => (timestampMillis(b.arrivalAt ?? b.receivedOn) ?? 0) - (timestampMillis(a.arrivalAt ?? a.receivedOn) ?? 0));
  const arrivals: Arrival[] = [
    ...arrivedThisWeek.map(item => ({ key: `l-${item.id}`, title: item.title, href: `/library/${encodeURIComponent(item.id)}`, on: item.arrivalAt ?? item.receivedOn, timeLabel: item.sourceService === "gmail" ? "Received" : "Added", unread: !item.readAt, original: item.sourceRef && /^https?:\/\//.test(item.sourceRef) ? item.sourceRef : null,
      meta: [item.kind === "learning_sheet" ? "Lesson" : null, sourceLabels[item.sourceService ?? ""] ?? "Saved by you"].filter(Boolean).join(" · ") })),
  ].sort((a, b) => (timestampMillis(b.on) ?? 0) - (timestampMillis(a.on) ?? 0));
  const isFirstRun = life.domains.length === 0 && life.goals.length === 0 && projects.length === 0 && life.journal.length === 0 && lamEntries.length === 0 && library.length === 0;

  return (
    <AppShell active="home" maxWidth={1160}>
      <header className="v2-home-head">
        <div className="v2-home-head-main">
          <h1 className="v2-h1 v2-home-date">{formatKoreanDate(today)}</h1>
        </div>
        <HomeCapture />
        <HomeWeather />
      </header>

      <HomeWeeklyConcept today={today} />

      {/* UX-15 reading order (DOM = screen order on phones): Today → Next Actions → Needs Attention. On wide screens
          Today sits in the right column; Next actions and Needs Attention follow each other on the left. */}
      <div className="v2-home-grid">
        <HomeSchedule today={today} read={calendar} />

        <div className="v2-home-main">
          <section className="v2-home-sec v2-role-project" aria-labelledby="pj-h" data-folded={!nextFold.open || undefined}>
            <div className="v2-home-sec-head"><HomeSectionTitle id="pj-h" bodyId="pj-body" open={nextFold.open} onToggle={nextFold.toggle} icon={<FolderKanban size={16} aria-hidden="true" className="v2-sec-icon" />}>Next Actions</HomeSectionTitle><Link href="/projects">All projects</Link></div>
            <div id="pj-body" className="v2-home-sec-body" hidden={!nextFold.open}>
            {!life.executionAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load project progress. Your projects are safe.</p>}
            {tasksFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load the task lists, so each project shows its next action. {retryTasks && <button type="button" className="v2-link-btn" onClick={retryTasks}>Try again</button>}</p>}
            {activeProjects.length === 0 ? (
              <EmptyState icon={FolderKanban} title="No active projects" action={<Link href="/projects?new=1" className="v2-btn v2-btn-primary"><Plus size={16} aria-hidden="true" />New project</Link>} />
            ) : (
              <div className="v2-pj-stack">{activeProjects.slice(0, 6).map(project => {
                // Card = project · its open tasks (next first) · a short date only when it exists · one small menu.
                const step = project.execution?.nextStepTitle ?? null;
                const action = step ?? project.nextAction ?? null;
                const dueOn = step ? project.execution?.nextStepDueOn ?? null : null;
                const due = dueOn ? `${dueOn < today ? "Overdue " : "Due "}${shortDate(dueOn)}` : action && project.plannedOn ? `Planned ${shortDate(project.plannedOn)}` : null;
                return <HomeProjectCard key={project.id} projectId={project.id} name={project.title} href={projectHref(project.id)} hasStep={Boolean(step)} actionTitle={action} due={due} overdue={Boolean(dueOn && dueOn < today)} module={modules.get(project.id) ?? null}
                  tasks={tasks ? tasksByProject.get(project.id) ?? [] : null} today={today} />;
              })}</div>
            )}
            {activeProjects.length > 6 && <Link href="/projects" className="v2-text-link">{activeProjects.length - 6} more in progress ›</Link>}
            {heldProjects.length > 0 && <Link href="/projects" className="v2-meta v2-text-link">{heldProjects.length} on hold</Link>}
            </div>
          </section>
          <MustCheck arrivals={arrivals} />
          <LibraryCapture />
        </div>
      </div>

      {isFirstRun && <section className="v2-panel"><h2 className="v2-h2">Welcome</h2><p className="v2-body">Create a project, or jot down today in a note.</p><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary">New project</Link></span></section>}
    </AppShell>
  );
}

const MUST_FIRST = 3;
/** 필수 확인: mail·materials that actually arrived this week and memos created this week. Unread first is not inferred; newest first. */
function MustCheck({ arrivals }: { arrivals: Arrival[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? arrivals : arrivals.slice(0, MUST_FIRST);
  const unread = arrivals.filter(item => item.unread).length;
  const fold = useHomeFold("attention");
  return <section className="v2-home-sec v2-role-attention" aria-labelledby="new-h" data-folded={!fold.open || undefined}>
    <div className="v2-home-sec-head"><HomeSectionTitle id="new-h" bodyId="new-body" open={fold.open} onToggle={fold.toggle} icon={<Inbox size={16} aria-hidden="true" className="v2-sec-icon" />}>Needs Attention{arrivals.length > 0 && <span className="v2-meta v2-num v2-sec-count"> {unread > 0 ? `${unread} unread · ` : ""}{arrivals.length}</span>}</HomeSectionTitle><Link href="/archive">Archive</Link></div>
    <div id="new-body" className="v2-home-sec-body" hidden={!fold.open}>
    {arrivals.length === 0 ? <EmptyState icon={Inbox} tone={2} title="All caught up">No new mail, materials or notes this week.</EmptyState> : <div className="v2-list v2-tinted" id="must-list">
      {shown.map(item => <div key={item.key} className="v2-row v2-arrival">
        <span className="v2-dot" aria-hidden="true" data-read={item.unread ? undefined : "1"} />
        <Link href={item.href} className="v2-row-main v2-arrival-main">
          <span className="v2-row-title v2-clamp-2">{item.unread && <span className="v2-sr-only">Unread · </span>}{item.title}</span>
          <span className="v2-meta v2-num">{item.meta} · {item.timeLabel} {formatArrival(item.on)}</span>
        </Link>
        {item.original && <a href={item.original} target="_blank" rel="noopener noreferrer" className="v2-btn v2-btn-ghost v2-arrival-src" aria-label={`Open the original of ${item.title}`}>Original</a>}
      </div>)}
    </div>}
    {arrivals.length > MUST_FIRST && <button type="button" className="v2-link-btn v2-more-toggle" aria-expanded={all} aria-controls="must-list" onClick={() => setAll(v => !v)}>{all ? "Show less" : `Show ${arrivals.length - MUST_FIRST} more`}</button>}
    </div>
  </section>;
}

function formatArrival(value: string | number | null | undefined) {
  const at = timestampMillis(value);
  return at === null ? "time unknown" : new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));
}
