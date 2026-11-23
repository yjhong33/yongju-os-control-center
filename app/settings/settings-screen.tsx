"use client";
import { useCallback, useEffect, useState } from "react";
import { openTasks } from "@/app/components/v2/tasks/task-composer";
import { Plus, X } from "lucide-react";
import {
  AppWindow, Bell, UserCircle, CalendarBlank, CalendarDots, DownloadSimple, EnvelopeSimple, Flask, ClockCounterClockwise, Moon, SignOut,
  Sparkle, SquaresFour, Target, TextAa, Wind, Wrench,
} from "@phosphor-icons/react/ssr";
import AppShell from "@/app/components/v2/app-shell";
import NotionSettingsLive from "@/app/components/v2/settings/notion-settings-live";
import CalendarSettings from "@/app/components/v2/calendar/calendar-settings";
import GmailSettings from "@/app/components/v2/settings/gmail-settings";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import ConnectionsSummary from "@/app/components/v2/settings/connections-summary";
import ProjectAdmin from "@/app/components/v2/settings/project-admin";
import { Group, NavRow, SegmentRow, SelectRow, SwitchRow, TextRow } from "@/app/components/v2/settings/settings-list";
import { MailAccount, WeatherRow, useCalendarValue, useGmailValue } from "@/app/components/v2/settings/account-rows";
import { DEFAULT_NAME, NAME_MAX, START_SCREENS, setPref, shownName, usePrefs, type CalendarDefault, type StartScreen, type TextSize } from "@/app/components/v2/settings/preferences";
import { CreateForm, DomainRow, Empty, Field, GoalRow, SelectField, type Domain, type Goal } from "@/app/components/v2/life/life-forms";
import { StatusBadge } from "@/app/components/v2/ui";
import { buildNotionSettingsModel } from "@/lib/integrations/notion-settings.mjs";
import { ROADMAP_ITEMS, groupRoadmapByPeriod } from "@/lib/roadmap/roadmap.mjs";
import type { NotionSettingsModel } from "@/app/components/v2/settings/notion-settings-view";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";
import "@/app/components/v2/settings/settings.css";

const initialModel = buildNotionSettingsModel({ configured: false, observed: null }) as NotionSettingsModel;
const roadmapStatusLabels = { in_progress: "In progress", planned: "Planned", done: "Done" } as const;
type LifeRead = { life: { domains: Domain[]; goals: Goal[]; journal: Array<{ id: string; occurredAt: string; title: string; body: string; projectId?: string | null; goalId?: string | null }> } };

/**
 * Settings (rebuilt 2026-11-22, user: "too developer-like; fill it with things a user actually sets").
 * iOS Settings pattern: one grouped list (Display · General · Calendar · Mail · Planning · Data), and a few rows open a
 * page of their own (#calendar, #mail, #goals, #advanced) with a back row. Connection plumbing, Notion, mail-label
 * links, project screen links, test data and the roadmap live together under Advanced, unchanged.
 * Older links (#gcal-h, #connections, #goals, ?calendar=connected …) open the page that now holds them.
 */
const PAGES = { calendar: "Calendar", mail: "Mail", goals: "Areas and goals", advanced: "Advanced" } as const;
type Page = keyof typeof PAGES | null;
const ANCHOR_PAGE: Record<string, Page> = {
  calendar: "calendar", "gcal-h": "calendar", "gcal-disc": "calendar",
  mail: "mail",
  goals: "goals", "goals-h": "goals",
  advanced: "advanced", connections: "advanced", "gmail-projects-h": "advanced", "notion-h": "advanced", "targets-h": "advanced", "mapping-h": "advanced",
  "outbox-h": "advanced", "conflict-h": "advanced", "schedule-h": "advanced", "projects-admin": "advanced", "projects-admin-h": "advanced", "extra-h": "advanced",
};
function readLocation(): { page: Page; anchor: string | null } {
  const url = new URL(window.location.href);
  const hash = decodeURIComponent(url.hash.slice(1));
  if (hash in PAGES) return { page: hash as Page, anchor: null };
  if (ANCHOR_PAGE[hash]) return { page: ANCHOR_PAGE[hash], anchor: hash };
  if (url.searchParams.has("calendar")) return { page: "calendar", anchor: null };
  if (url.searchParams.has("gmail")) return { page: "mail", anchor: null };
  if (url.searchParams.has("notion")) return { page: "advanced", anchor: null };
  if (url.searchParams.get("new") === "goal") return { page: "goals", anchor: null };
  return { page: null, anchor: null };
}

const TEXT_SIZES: Array<{ id: TextSize; label: React.ReactNode; name: string }> = [
  { id: "small", label: <span className="v2-st-aa" data-size="small">A</span>, name: "Small text" },
  { id: "default", label: <span className="v2-st-aa">A</span>, name: "Default text" },
  { id: "large", label: <span className="v2-st-aa" data-size="large">A</span>, name: "Large text" },
];
const CALENDAR_VIEWS: Array<{ id: CalendarDefault; label: string }> = [{ id: "month", label: "Month" }, { id: "week", label: "Week" }, { id: "day", label: "Day" }];

export default function SettingsScreen() {
  // Friends' build: Google sends people back here after Calendar/Gmail consent; mid-onboarding they continue there.
  useEffect(() => {
    if (!IS_FRIENDS) return;
    try { const saved = JSON.parse(sessionStorage.getItem("curlio-onboarding") ?? "null"); if (saved?.pending) window.location.replace("/onboarding" + window.location.search); } catch { /* stay in Settings */ }
  }, []);
  const [view, setView] = useState<{ page: Page; anchor: string | null }>(() => readLocation());
  useEffect(() => {
    const sync = () => setView(readLocation());
    window.addEventListener("popstate", sync); window.addEventListener("hashchange", sync);
    return () => { window.removeEventListener("popstate", sync); window.removeEventListener("hashchange", sync); };
  }, []);
  // A page opens at its top; an old anchor scrolls to the item it named.
  useEffect(() => { requestAnimationFrame(() => { const el = view.anchor && document.getElementById(view.anchor); if (el) el.scrollIntoView({ block: "start" }); else window.scrollTo({ top: 0 }); }); }, [view]);
  // UX-12: old note links (#records, #memo-h) open Tasks › Earlier notes.
  useEffect(() => {
    const redirect = () => {
      const hash = window.location.hash;
      if (hash !== "#records" && hash !== "#memo-h") return;
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#tasks-notes`);
      openTasks({ view: "records" });
    };
    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, []);
  // Back returns to the list (the previous entry when the page was opened from it).
  const back = useCallback(() => {
    if (window.history.state?.fromList) window.history.back();
    else { window.history.replaceState(null, "", window.location.pathname); setView({ page: null, anchor: null }); }
  }, []);
  const openPage = useCallback((page: Page) => { window.history.pushState({ fromList: true }, "", `${window.location.pathname}#${page}`); setView({ page, anchor: null }); }, []);

  const prefs = usePrefs();
  const calendarValue = useCalendarValue();
  const gmailValue = useGmailValue();
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.theme !== "light");
  const chooseDark = (next: boolean) => {
    setDark(next);
    document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#1F1E1C" : "#FAF9F5");
    try { localStorage.setItem("yj-theme", next ? "dark" : "light"); } catch { /* this visit only */ }
  };

  const page = view.page;
  return <AppShell active="settings" maxWidth={640} back={page ? { label: "Settings", href: "/settings", onBack: back } : IS_FRIENDS ? { label: "Me", href: "/profile" } : undefined}>
    {page ? <header className="v2-st-head"><h1 className="v2-st-title">{PAGES[page]}</h1></header> : <header className="v2-page-head"><h1 className="v2-h1">Settings</h1></header>}

    {!page && <div className="v2-st-stack">
      {/* Profile (2026-11-23): the name shown next to the app icon at the top of Home and every screen. Empty = default. */}
      <Group title="Profile" id="profile-h">
        <TextRow key={shownName(prefs)} icon={UserCircle} tone="sky" label="Name" value={shownName(prefs)} placeholder={DEFAULT_NAME} maxLength={NAME_MAX}
          onSave={next => setPref("displayName", next && next !== DEFAULT_NAME ? next : null)} />
      </Group>

      <Group title="Display" id="display-h">
        <SwitchRow icon={Moon} tone="lav" label="Dark mode" checked={dark} onChange={chooseDark} />
        <SegmentRow icon={TextAa} tone="lav" label="Text size" value={prefs.textSize} options={TEXT_SIZES} onChange={v => setPref("textSize", v)} />
        <SwitchRow icon={Wind} tone="grey" label="Reduce motion" checked={prefs.reduceMotion} onChange={v => setPref("reduceMotion", v)} />
      </Group>

      <Group title="General" id="general-h">
        <SelectRow<StartScreen> icon={AppWindow} tone="mint" label="Open app to" value={prefs.startScreen} options={START_SCREENS.map(s => ({ id: s.id, label: s.label }))} onChange={v => setPref("startScreen", v)} />
        <NavRow icon={SquaresFour} tone="mint" label="Home layout" href="/?edit=layout" />
        {IS_FRIENDS && <NavRow icon={Sparkle} tone="mint" label="Getting started" href="/onboarding?again=1" />}
        <WeatherRow />
      </Group>

      <Group title="Calendar" id="calendar-group-h">
        <NavRow icon={CalendarDots} tone="sky" label="Google Calendar" value={calendarValue} onClick={() => openPage("calendar")} />
        <SelectRow<CalendarDefault> icon={CalendarBlank} tone="sky" label="Default view" value={prefs.calendarView} options={CALENDAR_VIEWS} onChange={v => setPref("calendarView", v)} />
      </Group>

      <Group title="Mail" id="mail-group-h">
        <NavRow icon={EnvelopeSimple} tone="butter" label="Gmail" value={gmailValue} onClick={() => openPage("mail")} />
        <SwitchRow icon={Bell} tone="butter" label="Badge on Attention tab" checked={prefs.tabBadge} onChange={v => setPref("tabBadge", v)} />
      </Group>

      <Group title="Planning" id="planning-h">
        <NavRow icon={Target} tone="lav" label="Areas and goals" onClick={() => openPage("goals")} />
        <NavRow icon={Sparkle} tone="lav" label="Weekly themes" href="/weekly" />
      </Group>

      <Group title="Data" id="data-h">
        <NavRow icon={DownloadSimple} tone="grey" label="Export my records" value="JSON" href="/api/account/export" download />
        {!IS_FRIENDS && <NavRow icon={Wrench} tone="grey" label="Advanced" onClick={() => openPage("advanced")} />}
      </Group>

      <form action="/auth/logout" method="post" className="v2-st-group"><ul className="v2-st-list"><li>
        <button type="submit" className="v2-st-row" data-danger=""><span className="v2-st-tile" data-tone="grey" aria-hidden="true"><SignOut size={17} weight="duotone" /></span><span className="v2-st-label">Sign out</span></button>
      </li></ul></form>
    </div>}

    {page === "calendar" && <div className="v2-st-stack"><CalendarSettings todayIso={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date())} /></div>}
    {page === "mail" && <div className="v2-st-stack"><MailAccount /></div>}
    {page === "goals" && <GoalsPage />}
    {page === "advanced" && !IS_FRIENDS && <AdvancedPage />}
  </AppShell>;
}

function GoalsPage() {
  const life = usePrivateRead<LifeRead>("/api/life?view=life");
  return <div className="v2-st-stack">{life.data ? <GoalsManager domains={life.data.life.domains} goals={life.data.life.goals} /> : <PrivateReadState read={life} />}</div>;
}

/** Everything that is about how the app is wired rather than how it behaves for you. Same components as before. */
function AdvancedPage() {
  const projects = usePrivateRead<{ items: Array<{ id: string; title: string; status: string }> }>("/api/projects");
  const life = usePrivateRead<LifeRead>("/api/life?view=life");
  return <div className="v2-st-stack v2-st-advanced">
    <ConnectionsSummary />
    <GmailSettings projects={projects.data?.items ?? []} />
    <NotionCard projects={projects} />
    <ProjectAdmin projects={projects} goals={life.data?.life.goals ?? []} />
    <Group title="Tools" id="extra-h">
      <NavRow icon={Flask} tone="grey" label="Test data" href="/test-data" />
      <NavRow icon={ClockCounterClockwise} tone="grey" label="Past AI requests" href="/workroom" />
    </Group>
    <details className="v2-details v2-panel">
      <summary>Roadmap</summary>
      {groupRoadmapByPeriod(ROADMAP_ITEMS).map((group: { period: string; items: Array<{ id: string; title: string; status: string }> }) => <div key={group.period}><p className="v2-meta" style={{ margin: "6px 0 2px", fontWeight: 700 }}>{group.period}</p>{group.items.map(item => <p key={item.id} className="v2-meta" style={{ margin: 0 }}>{item.title} · {roadmapStatusLabels[item.status as keyof typeof roadmapStatusLabels]}</p>)}</div>)}
    </details>
  </div>;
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
      <Field name="targetDate" label="Target date" type="date" />
      <SelectField name="domainId" label="Area" options={domains.filter(item => !item.archivedAt).map(({ id, name }) => ({ id, name }))} placeholder="Choose an area" />
    </CreateForm>}
    {open === "domain" && <CreateForm type="domain" label="New area" button="Save area" onDone={() => setOpen(null)}><Field name="name" label="Area name" placeholder="e.g. Learning and skills" required autoFocus /></CreateForm>}
    <details className="v2-details" open={goals.length > 0 && goals.length <= 6}>
      <summary>Goals · {goals.length}</summary>
      <div className="v2-list">{goals.length === 0 ? <Empty title="No goals" /> : goals.map(goal => <GoalRow key={goal.id} goal={goal} domains={domains} />)}</div>
    </details>
    <details className="v2-details">
      <summary>Areas · {domains.length}</summary>
      <div className="v2-list">{domains.length === 0 ? <Empty title="No areas" /> : domains.map(domain => <DomainRow key={domain.id} domain={domain} goals={goals.filter(goal => goal.domainId === domain.id)} />)}</div>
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
    
    <details className="v2-details">
      <summary>Targets, mapping and queue</summary>
      {projects.data ? <NotionSettingsLive initialModel={initialModel} projects={projects.data.items} /> : <PrivateReadState read={projects} />}
    </details>
  </section>;
}
