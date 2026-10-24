"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { useTabSwipe } from "@/app/components/v2/tab-swipe";
import { openTasks } from "@/app/components/v2/tasks/task-composer";
import { Download, FlaskConical, History, Plus, X } from "lucide-react";
import AppShell from "@/app/components/v2/app-shell";
import NotionSettingsLive from "@/app/components/v2/settings/notion-settings-live";
import WeatherSettings from "@/app/components/v2/weather/weather-settings";
import CalendarSettings from "@/app/components/v2/calendar/calendar-settings";
import ThemeSetting from "@/app/components/v2/settings/theme-setting";
import GmailSettings from "@/app/components/v2/settings/gmail-settings";
import ConnectionsSummary from "@/app/components/v2/settings/connections-summary";
import ProjectAdmin from "@/app/components/v2/settings/project-admin";
import { CreateForm, DomainRow, Empty, Field, GoalRow, SelectField, type Domain, type Goal } from "@/app/components/v2/life/life-forms";
import { StatusBadge } from "@/app/components/v2/ui";
import { buildNotionSettingsModel } from "@/lib/integrations/notion-settings.mjs";
import { ROADMAP_ITEMS, groupRoadmapByPeriod } from "@/lib/roadmap/roadmap.mjs";
import type { NotionSettingsModel } from "@/app/components/v2/settings/notion-settings-view";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";

const initialModel = buildNotionSettingsModel({ configured: false, observed: null }) as NotionSettingsModel;
const roadmapStatusLabels = { in_progress: "In progress", planned: "Planned", done: "Done" } as const;
type LifeRead = { life: { domains: Domain[]; goals: Goal[]; journal: Array<{ id: string; occurredAt: string; title: string; body: string; projectId?: string | null; goalId?: string | null }> } };
// UX-11: the Records tab is gone; Export sits in More. UX-12: the Notes panel is gone too — earlier notes live in Tasks
// (All tasks › Earlier notes); old #records / #memo-h links open them there.
const SECTIONS = [["display", "Display"], ["connections", "Connections"], ["more", "More"]] as const;
type SectionId = (typeof SECTIONS)[number][0];
const isSection = (id: string): id is SectionId => SECTIONS.some(([key]) => key === id);
/** Older in-page anchors (OAuth callbacks, guide links such as /settings#gcal-h) open the area that holds them. */
const ANCHOR_SECTION: Record<string, SectionId> = {
  "display-h": "display", "gcal-h": "connections", "gcal-disc": "connections", "gmail-projects-h": "connections", "notion-h": "connections", "targets-h": "connections", "mapping-h": "connections",
  "outbox-h": "connections", "conflict-h": "connections", "schedule-h": "connections", "weather-h": "connections", "records": "more", "memo-h": "more", "tasks-notes": "more", "export-h": "more", "goals": "more", "goals-h": "more", "projects-admin": "more", "extra-h": "more",
};
function readLocation(): { section: SectionId; anchor: string | null } {
  const url = new URL(window.location.href);
  const hash = decodeURIComponent(url.hash.slice(1));
  if (isSection(hash)) return { section: hash, anchor: null };
  if (hash === "records" || hash === "memo-h") return { section: "more", anchor: null };
  if (ANCHOR_SECTION[hash]) return { section: ANCHOR_SECTION[hash], anchor: hash };
  if (url.searchParams.has("calendar") || url.searchParams.has("gmail") || url.searchParams.has("notion")) return { section: "connections", anchor: null };
  if (url.searchParams.get("new") === "goal") return { section: "more", anchor: "goals" };
  return { section: "display", anchor: null };
}

/**
 * Settings (UX-08, UX-11): Display · Connections · More are tabs that show only the chosen area; swipe left/right on the
 * content moves between them (same rules as the project tabs). The area is the URL hash
 * (#connections …), so a direct link, refresh and back all land on it; old anchors (#gcal-h, #goals) open their area and
 * scroll to the item. Every area stays mounted and is only hidden, so switching never drops typed input or loaded state.
 * 미연결·오류·읽기 전용 are always shown as badges/alerts, never folded away.
 */
export default function SettingsScreen() {
  const [view, setView] = useState<{ section: SectionId; anchor: string | null }>(() => readLocation());
  useEffect(() => {
    const sync = () => setView(readLocation());
    window.addEventListener("popstate", sync); window.addEventListener("hashchange", sync);
    return () => { window.removeEventListener("popstate", sync); window.removeEventListener("hashchange", sync); };
  }, []);
  // After the area is shown, bring an old anchor's target into view (it was hidden until now).
  useEffect(() => { if (view.anchor) requestAnimationFrame(() => document.getElementById(view.anchor!)?.scrollIntoView({ block: "start" })); }, [view]);
  // UX-12: old note links (#records, #memo-h) open Tasks › Earlier notes; Settings stays on More underneath. Checked on load
  // and on in-page hash changes.
  useEffect(() => {
    const redirect = () => {
      const hash = window.location.hash;
      if (hash !== "#records" && hash !== "#memo-h") return;
      // The hash is read by the Tasks dialog when it mounts; the event covers the case where it is already listening.
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#tasks-notes`);
      openTasks({ view: "records" });
    };
    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, []);
  const choose = useCallback((event: MouseEvent<HTMLAnchorElement>, id: SectionId) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if (id !== view.section || view.anchor) window.history.pushState(null, "", `${window.location.pathname}${window.location.search}#${id}`);
    setView({ section: id, anchor: null });
    const tabs = document.getElementById("settings-tabs");
    if (tabs && tabs.getBoundingClientRect().top < 0) window.scrollTo({ top: window.scrollY + tabs.getBoundingClientRect().top });
  }, [view]);
  const shown = (id: SectionId) => view.section === id;
  const area = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState("");
  const swipe = useTabSwipe(area, true, dir => {
    const i = SECTIONS.findIndex(([id]) => id === view.section), next = SECTIONS[i + dir];
    if (!next) return;
    window.history.pushState(null, "", `${window.location.pathname}${window.location.search}#${next[0]}`);
    setView({ section: next[0], anchor: null }); setSaid(`${next[1]} tab`);
    const tabs = document.getElementById("settings-tabs");
    if (tabs && tabs.getBoundingClientRect().top < 0) window.scrollTo({ top: window.scrollY + tabs.getBoundingClientRect().top });
  }, dir => Boolean(SECTIONS[SECTIONS.findIndex(([id]) => id === view.section) + dir]));
  const projects = usePrivateRead<{ items: Array<{ id: string; title: string; status: string }> }>("/api/projects");
  const life = usePrivateRead<LifeRead>("/api/life?view=life");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  return <AppShell active="settings" maxWidth={960}>
    <header className="v2-page-head"><h1 className="v2-h1">Settings</h1></header>
    <nav id="settings-tabs" className="v2-tabbar v2-settings-tabs" aria-label="Settings sections">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="v2-tab-btn" aria-current={shown(id) ? "page" : undefined} onClick={event => choose(event, id)}>{label}</a>)}</nav>
    <span className="v2-sr-only" aria-live="polite">{said}</span>
    <div ref={area} className="v2-settings-panels" {...swipe}>

    <section id="display" className="v2-settings-section" aria-labelledby="display-h" hidden={!shown("display")}>
      <h2 id="display-h" className="v2-settings-section-title">Display</h2>
      <div className="v2-panel"><p className="v2-section-label">Theme</p><ThemeSetting /><p className="v2-meta" style={{ margin: 0 }}>Saved in this browser. Choose separately on other devices.</p></div>
    </section>

    <section id="connections" className="v2-settings-section" aria-labelledby="connections-h" hidden={!shown("connections")}>
      <h2 id="connections-h" className="v2-settings-section-title">Connections</h2>
      <ConnectionsSummary />
      <CalendarSettings todayIso={today} />
      <GmailSettings projects={projects.data?.items??[]} />
      <NotionCard projects={projects} />
      <WeatherSettings />
    </section>

    <section id="more" className="v2-settings-section" aria-labelledby="more-h" hidden={!shown("more")}>
      <h2 id="more-h" className="v2-settings-section-title">More</h2>
      <ProjectAdmin projects={projects} goals={life.data?.life.goals ?? []} />
      <section className="v2-panel" aria-labelledby="export-h">
        <h3 id="export-h" className="v2-h2">Export my records</h3>
        <p className="v2-meta" style={{ margin: 0 }}>A JSON copy of your records. Credentials, connection tokens and server settings aren’t included.</p>
        <details className="v2-details"><summary>What’s included</summary><p className="v2-meta" style={{ margin: 0 }}>Confirmed test data is included with its source label, relations and archive state; records with an unconfirmed source are included as unclassified. The file can’t be imported back into the app.</p></details>
        <a className="v2-btn" href="/api/account/export" style={{ alignSelf: "flex-start" }}><Download size={16} aria-hidden="true" />Download JSON</a>
      </section>

      {life.data ? <GoalsManager domains={life.data.life.domains} goals={life.data.life.goals} /> : <PrivateReadState read={life} />}
      <section className="v2-panel" aria-labelledby="extra-h">
        <h3 id="extra-h" className="v2-h2">Other tools</h3>
        <div className="v2-settings-links">
          <Link href="/test-data" className="v2-btn"><FlaskConical size={16} aria-hidden="true" />Test data</Link>
          <Link href="/workroom" className="v2-btn"><History size={16} aria-hidden="true" />Past AI requests</Link>
          <Link href="/weekly" className="v2-btn">Weekly themes</Link>
        </div>
        <details className="v2-details">
          <summary>Data notes and roadmap</summary>
          <p className="v2-meta" style={{ margin: "0 0 8px" }}>Confirmed test data is left out of lists, search and pickers; records with an unconfirmed source are kept, never deleted. Notion supports confirmed links and manual apply only.</p>
          {groupRoadmapByPeriod(ROADMAP_ITEMS).map((group: { period: string; items: Array<{ id: string; title: string; status: string }> }) => <div key={group.period}><p className="v2-meta" style={{ margin: "6px 0 2px", fontWeight: 700 }}>{group.period}</p>{group.items.map(item => <p key={item.id} className="v2-meta" style={{ margin: 0 }}>{item.title} · {roadmapStatusLabels[item.status as keyof typeof roadmapStatusLabels]}</p>)}</div>)}
        </details>
      </section>
    </section>
    </div>
  </AppShell>;
}

/** 영역·목표 (moved from the old 프로젝트 › 영역·목표 tab). Same API and rows; nothing deleted. */
function GoalsManager({ domains, goals }: { domains: Domain[]; goals: Goal[] }) {
  // ?new=goal (from the home empty state) opens the goal form directly.
  const [open, setOpen] = useState<"goal" | "domain" | null>(() => typeof window !== "undefined" && new URL(window.location.href).searchParams.get("new") === "goal" ? "goal" : null);
  return <section className="v2-panel" id="goals" aria-labelledby="goals-h">
    <div className="v2-settings-card-head">
      <h3 id="goals-h" className="v2-h2">Areas and goals</h3>
      <span className="v2-quick-row v2-settings-head-action">
        <button type="button" className="v2-btn" aria-expanded={open === "goal"} onClick={() => setOpen(v => v === "goal" ? null : "goal")}>{open === "goal" ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}Goal</button>
        <button type="button" className="v2-btn" aria-expanded={open === "domain"} onClick={() => setOpen(v => v === "domain" ? null : "domain")}>{open === "domain" ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}Area</button>
      </span>
    </div>
    {open === "goal" && <CreateForm type="goal" label="New goal" button="Save goal" onDone={() => setOpen(null)}>
      <Field name="title" label="Goal" placeholder="The result you want" required autoFocus />
      <Field name="targetDate" label="Target date (optional)" type="date" />
      <SelectField name="domainId" label="Area (optional)" options={domains.filter(item => !item.archivedAt).map(({ id, name }) => ({ id, name }))} placeholder="Choose an area" />
    </CreateForm>}
    {open === "domain" && <CreateForm type="domain" label="New area" button="Save area" onDone={() => setOpen(null)}><Field name="name" label="Area name" placeholder="e.g. Learning and skills" required autoFocus /></CreateForm>}
    <details className="v2-details" open={goals.length > 0 && goals.length <= 6}>
      <summary>Goals · {goals.length}</summary>
      <div className="v2-list">{goals.length === 0 ? <Empty title="No goals" detail="Add one with “Goal”." /> : goals.map(goal => <GoalRow key={goal.id} goal={goal} domains={domains} />)}</div>
    </details>
    <details className="v2-details">
      <summary>Areas · {domains.length}</summary>
      <div className="v2-list">{domains.length === 0 ? <Empty title="No areas" detail="For example career, learning or health." /> : domains.map(domain => <DomainRow key={domain.id} domain={domain} goals={goals.filter(goal => goal.domainId === domain.id)} />)}</div>
    </details>
  </section>;
}

/** Notion: the connection state is always visible; mapping/outbox management (long) opens on demand. */
function NotionCard({ projects }: { projects: { data: { items: Array<{ id: string; title: string; status: string }> } | null; error: number | null; loading: boolean; retry: () => void } }) {
  const conn = usePrivateRead<{ ok?: boolean; transport?: string; writeFields?: string[] }>("/api/notion/connection");
  const t = conn.data?.transport;
  const badge = conn.error ? { tone: "danger" as const, label: "Status unavailable" } : !conn.data ? null : t === "live" ? { tone: "done" as const, label: "Live" } : t === "mock" ? { tone: "sample" as const, label: "Mock · not real" } : { tone: "unverified" as const, label: "Not connected" };
  const writes = conn.data?.writeFields?.length ?? 0;
  return <section className="v2-panel" aria-labelledby="notion-h">
    <div className="v2-settings-card-head"><h3 id="notion-h" className="v2-h2">Notion</h3>{badge && <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>}{conn.data && <StatusBadge tone={writes ? "neutral" : "unverified"}>{writes ? `Manual apply · ${writes} fields` : "No writes"}</StatusBadge>}</div>
    <PrivateReadState read={conn} />
    <p className="v2-meta" style={{ margin: 0 }}>Project task values go to Notion manually after a preview. Grant notices have a separate Notion → app feed in Patent commercialization → Grants; its connection and collection status are shown there.</p>
    <details className="v2-details">
      <summary>Targets, mapping and queue</summary>
      {projects.data ? <NotionSettingsLive initialModel={initialModel} projects={projects.data.items} /> : <PrivateReadState read={projects} />}
    </details>
  </section>;
}
