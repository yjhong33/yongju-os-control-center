"use client";
import type { AttentionData, GmailAttentionData, HomeData, LibraryItem } from "./home-screen";
import Link from "next/link";
import { Check, ChevronRight, ExternalLink, FolderKanban, Inbox, LayoutList, Plus } from "lucide-react";
import IntentLink from "./components/v2/intent-link";
import { EXPERIMENT, dayLabel } from "@/lib/personal-os/model.mjs";
import { EmptyState } from "./components/v2/icon-tile";
import AppShell from "./components/v2/app-shell";
import { buildNowList } from "./components/v2/home/focus.mjs";
import HomeWeeklyConcept from "./components/v2/weekly/home-weekly-concept";
import HomeProjectCard, { type HomeTask } from "./components/v2/project/project-quick-actions";
import { useEffect, useState, type ReactNode } from "react";
import { HomeSchedule, type HomeCalendarRead } from "./components/v2/calendar/home-calendar";
import HomeWeather from "./components/v2/weather/home-weather";
import HomeCapture from "./home-capture";
import HomeEditor from "./components/v2/home/home-editor";
import { applyOrder, saveDisplaySettings, sectionOrder, useDisplaySettings, type DisplaySettings, type SectionKey } from "./components/v2/home/display-settings";
import { usePrivateRead } from "./components/v2/private-read";
import { HOME_URLS, kstToday } from "./home-reads";
import { timestampMillis } from "@/lib/home/arrival-window.mjs";

const sourceLabels: Record<string, string> = { gmail: "Gmail", manual: "Saved by you", chatgpt: "ChatGPT", notion: "Notion" };
type NowItem = ReturnType<typeof buildNowList>[number];

function formatKoreanDate(isoDate: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${isoDate}T12:00:00+09:00`));
}
const projectHref = (id: string) => `/projects?id=${encodeURIComponent(id)}`;
type Arrival = { key: string; id: string; title: string; href: string; meta: string; on: string | number; timeLabel: string; confirmed: boolean; original: string | null; sourceKind?: string; messageId?: string; category?: string; snippet?: string | null; reason?: string | null; pinned?: boolean };
/** One attention row. The server already limits to this KST week (arrival time), drops archived rows and sorts newest first. */
function toArrival(item: LibraryItem): Arrival {
  const original = item.originalUrl ?? item.sourceRef ?? null;
  return { key: `l-${item.id}`, id: item.id, title: item.title, href: `/library/${encodeURIComponent(item.id)}`, on: item.arrivalAt ?? item.receivedOn, timeLabel: item.sourceService === "gmail" ? "Received" : "Added",
    confirmed: item.confirmed === true, original: original && /^https?:\/\//.test(original) ? original : null,
    meta: [item.kind === "learning_sheet" ? "Lesson" : null, sourceLabels[item.sourceService ?? ""] ?? "Saved by you"].filter(Boolean).join(" · ") };
}
function toGmailArrival(item: LibraryItem): Arrival {
  const original = item.originalUrl ?? item.sourceRef ?? null;
  return { key: `g-${item.messageId ?? item.id}`, id: item.id, title: item.title, href: original ?? "#", on: item.arrivalAt ?? item.receivedOn, timeLabel: "Received", confirmed: item.confirmed === true,
    original: original && /^https?:\/\//.test(original) ? original : null, sourceKind: "gmail_attention", messageId: item.messageId,
    category: item.category ?? "general", snippet: item.snippet ?? null, reason: item.reason ?? null, pinned: item.pinned === true,
    meta: [item.sender || item.senderEmail || "Gmail", item.category ? item.category.replaceAll("_", " ") : "General", item.gmailReadState === "unread" ? "Unread in Gmail" : "Read in Gmail"].join(" · ") };
}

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
export default function HomeView({ life, lamEntries, attention, gmailAttention, gmailAttentionError = null, retryGmailAttention, attentionError = null, retryAttention, tasks = null, tasksFailed = false, retryTasks, tasksLoading = false }: { life: HomeData["life"]; lamEntries: HomeData["lamEntries"]; attention: AttentionData | null; gmailAttention?: GmailAttentionData | null; gmailAttentionError?: number | null; retryGmailAttention?: () => void; attentionError?: number | null; retryAttention?: () => void; tasks?: HomeTask[] | null; tasksFailed?: boolean; tasksLoading?: boolean; retryTasks?: () => void }) {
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
  const activeProjects = layout ? applyOrder(byUrgency, layout.projectOrder) : byUrgency;
  const order = sectionOrder(layout);
  const [editing, setEditing] = useState(false);
  // The order before "Restore default order", kept here so the Undo below survives the editor closing.
  const [resetFrom, setResetFrom] = useState<DisplaySettings | null>(null);
  const heldProjects = projects.filter(project => project.status === "paused");
  // UX-15: open tasks per project from the one task read, in the saved order (a long press on Home drags a task to a new place).
  const tasksByProject = new Map<string, HomeTask[]>();
  for (const task of tasks ?? []) tasksByProject.set(task.projectId, [...(tasksByProject.get(task.projectId) ?? []), task]);
  for (const list of tasksByProject.values()) list.sort((a, b) => a.position - b.position);

  const isFirstRun = life.domains.length === 0 && life.goals.length === 0 && projects.length === 0 && life.journal.length === 0 && lamEntries.length === 0 && attention !== null && attention.summary.total === 0;

  const nextActions = <section key="next-actions" className="v2-home-sec v2-home-left v2-role-project" aria-labelledby="pj-h">
            <div className="v2-home-sec-head"><h2 id="pj-h" className="v2-section-label v2-sec-title"><FolderKanban size={16} aria-hidden="true" className="v2-sec-icon" />Next Actions</h2><Link href="/projects">All projects</Link></div>
            {!life.executionAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load project progress. Your projects are safe.</p>}
            {tasksLoading && <p role="status" className="v2-meta">Loading tasks…</p>}
            {tasksFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load the task lists, so each project shows its next action. {retryTasks && <button type="button" className="v2-link-btn" onClick={retryTasks}>Try again</button>}</p>}
            {activeProjects.length === 0 ? (
              <EmptyState icon={FolderKanban} title="No active projects" action={<Link href="/projects?new=1" className="v2-btn v2-btn-primary"><Plus size={16} aria-hidden="true" />New project</Link>} />
            ) : (
              <div className="v2-pj-stack" data-count={Math.min(activeProjects.length, 6)}>{activeProjects.slice(0, 6).map(project => {
                // Card = project · its open tasks in order · one small menu. No dates (user request 2026-10-24).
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
    "needs-attention": <MustCheck key="needs-attention" attention={attention} gmailAttention={gmailAttention ?? null} gmailError={gmailAttentionError} retryGmail={retryGmailAttention} error={attentionError} retry={retryAttention} />,
  };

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

      {/* Personal OS shortcut: Day N is date math from the experiment period only; no records are read or implied. */}
      <IntentLink href="/projects?view=experiment&pt=today" className="v2-panel v2-pos-entry" aria-label={`${EXPERIMENT.goalTitle} · ${EXPERIMENT.title}, ${dayLabel(today)}. Open today`}>
        <span className="v2-row-main"><span className="v2-meta" lang="ko">{EXPERIMENT.goalTitle} · {EXPERIMENT.title}</span><b className="v2-row-title v2-num">{dayLabel(today)}</b></span>
        <span className="v2-pos-entry-cta">Open today</span><ChevronRight size={18} aria-hidden="true" />
      </IntentLink>

      {/* UX-18: sections follow the account's saved order (DOM = screen order on phones). On wide screens Today sits in
          the right column and the others keep their saved order on the left. Editing replaces them until saved or cancelled. */}
      {editing ? <HomeEditor sections={order} cards={activeProjects.map(p => ({ id: p.id, title: p.title }))} onClose={() => setEditing(false)} onReset={setResetFrom} />
        : <div className="v2-home-grid" data-today-first={order[0] === "today" || undefined}>{order.map(key => sections[key])}</div>}
      {!editing && <HomeEditEntry onEdit={() => { setResetFrom(null); setEditing(true); }} previous={resetFrom} clearPrevious={() => setResetFrom(null)} />}
      {isFirstRun && <section className="v2-panel"><h2 className="v2-h2">Welcome</h2><p className="v2-body">Create a project, or jot down today in a note.</p><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary">New project</Link></span></section>}
    </AppShell>
  );
}

const MUST_FIRST = 3;
type ConfirmState = "saving" | "done" | "failed";
const ATTENTION_PAGE = 100;
/**
 * 필수 확인 (UX-19, MAIL-CONFIRM contract): mail·materials that arrived this week, newest first.
 * - A row is confirmed only with its Confirm button: POST /api/library/:id/confirm {} stores YONGJU OS's own confirmation
 *   (D1 `confirmed_at`). It is not Gmail's read state and not an approval; opening the title or the original never confirms.
 * - The heading count is the server's summary of the whole cohort (rows behind "Show more" and beyond the first page
 *   included), never recounted here. After a save Home re-reads it.
 * - A confirmed row stays (archiving is separate, from the Archive screen).
 */
function MustCheck({ attention, gmailAttention, gmailError, retryGmail, error, retry }: { attention: AttentionData | null; gmailAttention: GmailAttentionData | null; gmailError: number | null; retryGmail?: () => void; error: number | null; retry?: () => void }) {
  const [all, setAll] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  // This tab's saves in flight or just answered; rows the server reports confirmed need no entry.
  const [saves, setSaves] = useState<Record<string, ConfirmState>>({});
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; blocked?: boolean } | null>(null);
  // Rows after the first server page (only when the cohort is larger than one page and the list is expanded).
  const [later, setLater] = useState<{ items: LibraryItem[]; failed: boolean }>({ items: [], failed: false });
  const [laterGmail, setLaterGmail] = useState<{ items: LibraryItem[]; failed: boolean }>({ items: [], failed: false });
  const firstPage = attention?.items.length ?? 0, hasMore = Boolean(attention?.page.hasMore);
  const gmailFirstPage = gmailAttention?.items.length ?? 0, gmailHasMore = Boolean(gmailAttention?.page.hasMore);
  useEffect(() => {
    if (!all || !hasMore) return;
    let alive = true;
    (async () => {
      const rows: LibraryItem[] = [];
      for (let offset = firstPage; ; offset += ATTENTION_PAGE) {
        const r = await fetch(`/api/library?view=attention&limit=${ATTENTION_PAGE}&offset=${offset}`, { cache: "no-store", credentials: "same-origin" });
        if (!r.ok) throw new Error(String(r.status));
        const page = await r.json() as AttentionData;
        rows.push(...page.items);
        if (!page.page.hasMore || page.items.length === 0) break;
      }
      if (alive) setLater({ items: rows, failed: false });
    })().catch(() => { if (alive) setLater(l => ({ ...l, failed: true })); });
    return () => { alive = false; };
  }, [all, hasMore, firstPage, attention]);

  useEffect(() => {
    if (!all || !gmailHasMore) return;
    let alive = true;
    (async () => {
      const rows: LibraryItem[] = [];
      for (let offset = gmailFirstPage; ; offset += ATTENTION_PAGE) {
        const r = await fetch(`/api/gmail/attention?limit=${ATTENTION_PAGE}&offset=${offset}`, { cache: "no-store", credentials: "same-origin" });
        if (!r.ok) throw new Error(String(r.status));
        const page = await r.json() as GmailAttentionData;
        rows.push(...page.items);
        if (!page.page.hasMore || page.items.length === 0) break;
      }
      if (alive) setLaterGmail({ items: rows, failed: false });
    })().catch(() => { if (alive) setLaterGmail(l => ({ ...l, failed: true })); });
    return () => { alive = false; };
  }, [all, gmailHasMore, gmailFirstPage, gmailAttention]);

  if (!attention) return <section className="v2-home-sec v2-home-left v2-role-attention" aria-labelledby="new-h">
    <div className="v2-home-sec-head"><h2 id="new-h" className="v2-section-label v2-sec-title"><Inbox size={16} aria-hidden="true" className="v2-sec-icon" />Needs Attention</h2><Link href="/archive">Archive</Link></div>
    {error ? <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{error === 401 ? <>Your session has ended. <a href="/auth/login?returnTo=%2F">Sign in again</a></> : <>Couldn’t load this week’s mail and materials. Nothing was changed. {retry && <button type="button" className="v2-link-btn" onClick={retry}>Try again</button>}</>}</p>
      : <p className="v2-meta" role="status" style={{ margin: 0 }}>Loading…</p>}
  </section>;

  const arrivals = [...attention.items, ...(hasMore ? later.items : [])].map(toArrival);
  const gmailArrivals = [...(gmailAttention?.items ?? []), ...(gmailHasMore ? laterGmail.items : [])].map(toGmailArrival);
  const combined = [...arrivals, ...gmailArrivals].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (timestampMillis(b.on) ?? 0) - (timestampMillis(a.on) ?? 0));
  const stateOf = (item: Arrival): ConfirmState | "open" => item.confirmed ? "done" : saves[item.id] ?? "open";
  // The summary is authoritative. Later pages can still be from the previous read while Home's first page
  // already includes a successful confirmation; subtracting local "done" rows here would count that save twice.
  const unconfirmed = attention.summary.unconfirmed + (gmailAttention?.summary.unconfirmed ?? 0), total = attention.summary.total + (gmailAttention?.summary.total ?? 0);
  const visible = categoryFilter === "all" ? combined : combined.filter(item => item.sourceKind === "gmail_attention" && item.category === categoryFilter);
  const shown = all ? visible : visible.slice(0, MUST_FIRST);
  const syncInbox = async (rescan = false) => {
    if (syncing) return;
    setSyncing(true); setSyncError(null);
    try {
      const r = await fetch("/api/gmail/attention/sync", { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(rescan ? { rescan: true } : {}) });
      const result = await r.json().catch(() => ({})) as { ok?: boolean; code?: string; state?: string; moreAvailable?: boolean };
      if (!r.ok || !result.ok) throw new Error(result.code ?? String(r.status));
      window.dispatchEvent(new Event("yongju-private-refresh"));
      if (result.state === "throttled") setSyncError("Gmail was checked recently. Try again after the interval shown below.");
    } catch (e) { setSyncError(e instanceof Error && ["gmail_scope_insufficient", "gmail_auth_expired", "gmail_not_connected"].includes(e.message) ? "Reconnect Gmail to restore read-only access." : e instanceof Error && e.message === "gmail_history_expired" ? "Gmail’s incremental history expired. Restart the metadata scan; saved acknowledgements and Gmail mail remain unchanged." : "Gmail sync failed. Saved messages are unchanged; retry from Settings or here."); }
    finally { setSyncing(false); }
  };
  const confirm = async (item: Arrival) => {
    if (saves[item.id] === "saving" || notice?.blocked) return;
    setSaves(s => ({ ...s, [item.id]: "saving" })); setNotice(null);
    let status = 0, code = "";
    try {
      const endpoint = item.sourceKind === "gmail_attention" ? `/api/gmail/attention/${encodeURIComponent(item.messageId ?? "")}/acknowledge` : `/api/library/${encodeURIComponent(item.id)}/confirm`;
      const r = await fetch(endpoint, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" });
      status = r.status;
      const body = await r.json().catch(() => ({})) as { ok?: boolean; code?: string; item?: { confirmed?: boolean } };
      code = body.code ?? "";
      if (!r.ok || body.item?.confirmed !== true) throw new Error(code || String(status));
      setSaves(s => ({ ...s, [item.id]: "done" }));
      window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch {
      setSaves(s => ({ ...s, [item.id]: "failed" }));
      if (code === "schema_required") setNotice({ text: "Confirming isn’t available yet: the database update for it hasn’t been applied. Nothing was saved.", blocked: true });
      else if (status === 401) setNotice({ text: "Your session has ended. Sign in again to confirm.", blocked: true });
      // Gone or not yours (404), or the result is unknown (network): re-read so the list shows the server's state.
      else if (status === 404 || status === 0) (item.sourceKind === "gmail_attention" ? retryGmail : retry)?.();
    }
  };
  const updateMail = async (item: Arrival, action: "pin" | "hide" | "snooze") => {
    try {
      const endpointAction = action === "hide" ? "hide" : action;
      const body = action === "pin" ? { pinned: !item.pinned } : action === "snooze" ? { until: Date.now() + 24 * 60 * 60_000 } : {};
      const r = await fetch(`/api/gmail/attention/${encodeURIComponent(item.messageId ?? "")}/${endpointAction}`, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(String(r.status));
      window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch { setSyncError("Couldn’t update this message. Its Gmail read/archive state was not changed."); }
  };
  return <section className="v2-home-sec v2-home-left v2-role-attention" aria-labelledby="new-h">
    <div className="v2-home-sec-head"><h2 id="new-h" className="v2-section-label v2-sec-title"><Inbox size={16} aria-hidden="true" className="v2-sec-icon" />Needs Attention{total > 0 && <span className="v2-meta v2-num v2-sec-count" data-must-count=""> {unconfirmed} to confirm · {total} total</span>}</h2><span className="v2-quick-row"><button type="button" className="v2-btn" disabled={syncing || gmailAttention?.state === "not_connected"} onClick={() => void syncInbox()}>{syncing ? "Syncing…" : gmailAttention?.sync.moreAvailable ? "Sync older mail" : "Sync now"}</button><Link href="/archive">Archive</Link></span></div>
    {gmailAttention?.sync.lastSuccessAt && <p className="v2-meta" style={{margin:0}}>Gmail last synced {formatArrival(gmailAttention.sync.lastSuccessAt)}{gmailAttention.sync.moreAvailable ? " · older messages remain" : " · backfill complete"}{gmailAttention.sync.failureCode ? " · last attempt failed" : ""}</p>}
    {gmailAttention?.state === "not_connected" && <p className="v2-meta">Connect Gmail to include received messages. <Link href="/api/gmail/connect">Connect read-only</Link></p>}
    {gmailAttention?.state === "error" && <p className="v2-meta">Gmail access needs attention. <Link href="/api/gmail/connect">Reconnect Gmail</Link></p>}
    {gmailAttention?.sync.failureCode === "gmail_history_expired" && <p className="v2-meta">Incremental history expired. <button type="button" className="v2-link-btn" disabled={syncing} onClick={() => void syncInbox(true)}>Restart metadata scan</button>; saved confirmation and hidden states are preserved.</p>}
    {gmailError === 401 && <p className="v2-alert v2-alert-danger" role="alert">Your session has ended. <a href="/auth/login?returnTo=%2F">Sign in again</a></p>}
    {gmailError && gmailError !== 401 && <p className="v2-alert v2-alert-danger" role="alert">Gmail attention data could not be loaded. <button type="button" className="v2-link-btn" onClick={retryGmail}>Try again</button></p>}
    {syncError && <p className="v2-alert v2-alert-danger" role="alert">{syncError}</p>}
    <div className="v2-quick-row" role="group" aria-label="Filter Needs Attention by mail type">
      {[['all','All'],['action_required','Action Required'],['research_insights','Research & Insights'],['daily_briefing','Daily Briefing']].map(([value,label])=><button key={value} type="button" className="v2-btn" aria-pressed={categoryFilter===value} onClick={()=>setCategoryFilter(value)}>{label}</button>)}
    </div>
    {/* Light theme: confirmed out of total as a progress bar (the numbers above say the same; decorative). */}
    {total > 0 && <div className="v2-must-progress" aria-hidden="true"><span style={{ width: `${Math.round(((total - unconfirmed) / total) * 100)}%` }} /></div>}
    {notice && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{notice.text}</p>}
    {total === 0 ? <EmptyState icon={Inbox} tone={2} title="All caught up">No mail or saved materials arrived this week.</EmptyState> : visible.length === 0 ? <p className="v2-meta" role="status">No items in this category this week.</p> : <div className="v2-list v2-tinted" id="must-list">
      {shown.map(item => {
        const state = stateOf(item);
        return <div key={item.key} className="v2-row v2-arrival" data-confirm={state}>
          <span className="v2-dot" aria-hidden="true" data-read={state === "done" ? "1" : undefined} />
          <div className="v2-row-main v2-arrival-main">
            <a href={item.href} target={item.sourceKind === "gmail_attention" ? "_blank" : undefined} rel={item.sourceKind === "gmail_attention" ? "noopener noreferrer" : undefined} className="v2-arrival-title"><span className="v2-row-title v2-clamp-2">{state !== "done" && <span className="v2-sr-only">To confirm · </span>}{item.title}</span></a>
            <span className="v2-meta v2-num v2-arrival-meta"><span>{item.meta} · {item.timeLabel} {formatArrival(item.on)}</span>{item.original && item.sourceKind !== "gmail_attention" && <span><a href={item.original} target="_blank" rel="noopener noreferrer" className="v2-arrival-orig" aria-label={`Open the original of ${item.title} (new tab)`}>Original<ExternalLink size={12} aria-hidden="true" /></a></span>}</span>
            {item.snippet && <span className="v2-meta">{item.snippet}</span>}
            {item.reason && <span className="v2-meta">Rule: {item.reason}</span>}
            {state === "failed" && !notice?.blocked && <span className="v2-meta v2-arrival-error" role="alert">Couldn’t save the confirmation. Try again.</span>}
          </div>
          <span className="v2-arrival-confirm">
            {state === "done" ? <span className="v2-arrival-done" role={saves[item.id] === "done" ? "status" : undefined}><Check size={14} aria-hidden="true" />Confirmed</span>
              : <button type="button" className="v2-btn v2-arrival-btn" disabled={state === "saving" || notice?.blocked} aria-busy={state === "saving" || undefined}
                aria-label={`${state === "failed" ? "Retry confirming" : state === "saving" ? "Saving confirmation of" : "Confirm"} ${item.title}`} onClick={() => void confirm(item)}>
                {state === "saving" ? "Saving…" : state === "failed" && !notice?.blocked ? "Retry" : "Confirm"}</button>}
            {item.sourceKind === "gmail_attention" && <span className="v2-quick-row"><button type="button" className="v2-link-btn" aria-pressed={item.pinned} onClick={() => void updateMail(item, "pin")}>{item.pinned ? "Unpin" : "Pin"}</button><button type="button" className="v2-link-btn" onClick={() => void updateMail(item, "snooze")}>Later 1 day</button><button type="button" className="v2-link-btn" onClick={() => void updateMail(item, "hide")}>Hide</button></span>}
          </span>
        </div>;
      })}
      {all && hasMore && later.failed && <p className="v2-meta" role="alert" style={{ margin: 0, padding: "8px 2px" }}>Couldn’t load the rest of the list. <button type="button" className="v2-link-btn" onClick={() => { setAll(false); setLater({ items: [], failed: false }); }}>Close and try again</button></p>}
      {all && gmailHasMore && laterGmail.failed && <p className="v2-meta" role="alert" style={{ margin: 0, padding: "8px 2px" }}>Couldn’t load older Gmail rows. <button type="button" className="v2-link-btn" onClick={() => { setAll(false); setLaterGmail({ items: [], failed: false }); }}>Close and try again</button></p>}
    </div>}
    {visible.length > MUST_FIRST && <button type="button" className="v2-link-btn v2-more-toggle" aria-expanded={all} aria-controls="must-list" onClick={() => setAll(v => !v)}>{all ? "Show less" : `Show ${visible.length - MUST_FIRST} more`}</button>}
  </section>;
}

function formatArrival(value: string | number | null | undefined) {
  const at = timestampMillis(value);
  return at === null ? "time unknown" : new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));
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
