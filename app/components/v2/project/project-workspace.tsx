"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, ExternalLink, FileText, Mail, Trash2 } from "lucide-react";
import ConfirmDialog from "../confirm-dialog";
import { createArchiveHttpSource } from "@/lib/archive/archive-client.mjs";
import { StatusBadge, type BadgeTone } from "../ui";
import TodoPanel from "./todo-panel";
import Disclosure from "../disclosure";
import DevHistory from "./dev-history";
import GrantsWorkspace from "./grants-workspace";
import ProjectMailWorkspace from "./project-mail-workspace";
import MailSchedule, { type MailAction } from "./mail-schedule";
import LamProject, { LamProgress } from "../lam/lam-project";
import { CreateForm, Field, TextAreaField } from "../life/life-forms";
import { usePrivateRead } from "../private-read";
import type { LamEntry, LibraryItem, Params, Project } from "@/app/projects/projects-screen";
import { ONBOARDING_ITEMS } from "@/lib/projects/lam-onboarding-snapshot.mjs";
import { PATENT_CASE, PATENT_DOCUMENTS, PATENT_NOTION, PATENT_SURVEY } from "@/lib/projects/patent-snapshot.mjs";
import { PROJECT_TAB_LABEL as L } from "./project-tab-labels";
import { useTabSwipe } from "../tab-swipe";

type Journal = { id: string; occurredAt: string; title: string; body: string; projectId: string | null; createdAt: string };
type Step = { id: string; title: string; status: string; dueOn: string | null; archivedAt: string | null; version?: string; evidence: { kind: string; ref: string | null } | null };
type Tab = { key: string; label: string };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/**
 * Tabs per kind of project (labels in Korean, UX-11: project-tab-labels.ts). Common: todo · schedule · materials · records;
 * work projects add their own content.
 * UX-08 Lam: 온보딩 → 진행 상황 (same `onboarding` key so old links work); its 자료·메일 tab is folded into 진행 상황 (mail)
 * and 학습 (lesson originals), so an old `pt=materials` link opens 진행 상황.
 */
function tabsFor(module: string | null): Tab[] {
  const t = (key: keyof typeof L) => ({ key, label: L[key] });
  if (module === "lam") return [t("todo"), t("onboarding"), t("learning"), t("records")];
  // UX-12 display order for patent commercialization (keys and pt= values unchanged): 할 일 · 지원 사업 · 일정 · 메일 자료함 · 특허/자료 · 메모.
  if (module === "patent") return [t("todo"), t("grants"), t("schedule"), t("materials"), t("patent"), t("records")];
  if (module === "yongju-os") return [t("dev"), t("todo"), t("records")];
  return [t("todo"), t("schedule"), t("materials"), t("records")];
}
const TAB_ALIAS: Record<string, Record<string, string>> = { lam: { materials: "onboarding" } };

/**
 * Common project detail body (UX-04). The tab lives in the URL (`pt`) so back/refresh return to it; Lam keeps its own
 * list/detail params inside the 학습 tab. Content comes only from saved data, dated surveys and official links.
 */
export default function ProjectWorkspace({ project, journal, library, lamEntries, module, params, navigate }: {
  project: Project; journal: Journal[]; library: LibraryItem[]; lamEntries: LamEntry[]; module: string | null; params: Params; navigate: (p: Params, replace?: boolean) => void;
}) {
  const tabs = tabsFor(module);
  // Lam lesson/record links (lesson=, entry=, lv=) always belong to the 학습 tab.
  const requested = (module && TAB_ALIAS[module]?.[params.pt]) ?? params.pt;
  const tab = tabs.some(t => t.key === requested) ? requested : params.lesson || params.entry || params.lv ? (tabs.some(t => t.key === "learning") ? "learning" : tabs[0].key) : tabs[0].key;
  // UX-09: visited tabs stay mounted (hidden), so each keeps its open sections and loaded data; scroll is kept per tab.
  const [visited, setVisited] = useState<string[]>(() => [tab]);
  if (!visited.includes(tab)) setVisited(v => [...v, tab]);
  // Re-opening a kept tab re-reads its own data (a to-do changed in another tab shows up) without remounting it.
  const [reopened, setReopened] = useState<Record<string, number>>({});
  const positions = useRef<Record<string, number>>({});
  const bar = useRef<HTMLDivElement>(null), panels = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState("");
  const choose = (key: string, viaSwipe = false) => {
    if (key === tab) return;
    positions.current[tab] = window.scrollY;
    if (visited.includes(key)) setReopened(r => ({ ...r, [key]: (r[key] ?? 0) + 1 }));
    // An open mail conversation (?mail=) belongs to its tab's state; keep it so returning shows the same view.
    const mail = new URL(window.location.href).searchParams.get("mail");
    navigate({ id: project.id, pt: key, ...(mail ? { mail } : {}) }, true);
    if (viaSwipe) setSaid(`${tabs.find(t => t.key === key)?.label ?? ""} tab`);
  };
  useLayoutEffect(() => {
    const head = bar.current, btn = document.getElementById(`pt-${tab}`);
    // Reconcile header and saved scroll before the newly selected panel is painted.
    // Delayed scroll retries used to pull the screen back during the swipe transition.
    if (head && btn) head.scrollTo({ left: Math.max(0, btn.offsetLeft - (head.clientWidth - btn.offsetWidth) / 2), behavior: "instant" });
    const saved = positions.current[tab], area = panels.current;
    if (saved !== undefined) window.scrollTo({ top: saved, behavior: "instant" });
    else if (area && head && area.getBoundingClientRect().top < head.getBoundingClientRect().bottom)
      window.scrollTo({ top: window.scrollY + area.getBoundingClientRect().top - head.offsetHeight, behavior: "instant" });
  }, [tab]);
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex(t => t.key === tab), d = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!d) return; event.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length].key; choose(next);
    requestAnimationFrame(() => document.getElementById(`pt-${next}`)?.focus());
  };
  const inLamDetail = tab === "learning" && Boolean(params.lesson || params.entry);
  const swipe = useTabSwipe(panels, !inLamDetail, dir => { const i = tabs.findIndex(t => t.key === tab), next = tabs[i + dir]; if (next) choose(next.key, true); }, dir => Boolean(tabs[tabs.findIndex(t => t.key === tab) + dir]));
  const render = (key: string) => {
    switch (key) {
      case "todo": return <TodoPanel projectId={project.id} refreshKey={reopened.todo} />;
      case "schedule": return <Schedule projectId={project.id} module={module} refreshKey={reopened.schedule} />;
      case "onboarding": return <LamProgress projectId={project.id} library={library} refreshKey={reopened.onboarding} />;
      case "learning": return <LamProject projectId={project.id} lamEntries={lamEntries} library={library} params={params} navigate={navigate} base={{ id: project.id, pt: "learning" }} />;
      case "materials": return <><ProjectMailWorkspace projectId={project.id} refreshKey={reopened.materials} defaultCategory={module === "patent" ? "patent" : module === "lam" ? "lam_onboarding" : "general_requests"} /><Materials projectId={project.id} library={library} module={module} /></>;
      case "patent": return <PatentDocs projectId={project.id} library={library} />;
      case "grants": return <GrantsWorkspace projectId={project.id} />;
      case "dev": return <DevHistory />;
      case "records": return <Records project={project} journal={journal} />;
      default: return null;
    }
  };
  return <>
    {!inLamDetail && <div ref={bar} className="v2-tabbar v2-project-tabs" role="tablist" aria-label="Project sections" lang="ko" onKeyDown={onKey}>
      {tabs.map(t => <button key={t.key} id={`pt-${t.key}`} type="button" role="tab" className="v2-tab-btn" aria-selected={tab === t.key} aria-controls={`pt-panel-${t.key}`} tabIndex={tab === t.key ? 0 : -1} onClick={() => choose(t.key)}>{t.label}</button>)}
    </div>}
    <span className="v2-sr-only" aria-live="polite">{said}</span>
    <div ref={panels} className="v2-project-panels" {...swipe}>
      {tabs.filter(t => visited.includes(t.key)).map(t => <div key={t.key} id={`pt-panel-${t.key}`} role="tabpanel" aria-labelledby={`pt-${t.key}`} hidden={t.key !== tab} className="v2-project-panel">{render(t.key)}</div>)}
    </div>
  </>;
}

function Section({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="v2-section"><div className="v2-home-sec-head"><h2 className="v2-section-label">{title}</h2>{extra}</div>{children}</section>;
}

type SourceReview = { sourceId: string; sourceRevision: string; reviewed: boolean; reviewedAt: string | null; needsReview?: boolean; version: number };
type TimelineItem = (typeof PATENT_CASE.timeline)[number] & Partial<SourceReview>;
type ReviewRead = { phase: "loading" } | { phase: "ready"; items: Array<TimelineItem & SourceReview> } | { phase: "missing" | "failed" };
const REVIEW_ERR: Record<string, string> = { version_conflict: "It changed elsewhere first.", source_revision_conflict: "The source summary changed. Please review it again.", unauthenticated: "Your session ended. Sign in again, then review." };

/**
 * Patent schedule "확인" (UX-09), proposed contract docs/contracts/ux-09-frontend.md — same shape as Lam's
 * /api/lam-onboarding: GET /api/patent-schedule?projectId= and PUT /api/patent-schedule/:sourceId. "확인" means the owner
 * has checked an expected date; it never makes the date confirmed and never changes mail or tasks. Until the route exists
 * (404) the button is disabled and says so; nothing is stored only in the browser.
 */
function usePatentReviews(projectId: string, enabled: boolean) {
  const [read, setRead] = useState<ReviewRead>({ phase: enabled ? "loading" : "missing" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch(`/api/patent-schedule?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store", credentials: "same-origin" }).then(async r => {
      const body = await r.json().catch(() => null) as { ok?: boolean; items?: Array<TimelineItem & SourceReview> } | null;
      if (alive) setRead(r.ok && body?.ok && Array.isArray(body.items) ? { phase: "ready", items: body.items } : { phase: r.status === 404 ? "missing" : "failed" });
    }, () => { if (alive) setRead({ phase: "failed" }); });
    return () => { alive = false; };
  }, [projectId, enabled, tick]);
  const put = (item: SourceReview, reviewed: boolean) => fetch(`/api/patent-schedule/${encodeURIComponent(item.sourceId)}`, { method: "PUT", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, sourceRevision: item.sourceRevision, reviewed, expectedVersion: item.version }) })
    .then(async r => { const body = await r.json().catch(() => null) as { ok?: boolean; item?: TimelineItem & SourceReview; code?: string } | null; if (!r.ok || !body?.ok || !body.item) throw new Error(r.status === 401 ? "unauthenticated" : body?.code ?? "storage_unavailable"); return body.item; });
  /** Optimistic: the row moves at once; a failed save puts it back and reports why. */
  const save = async (item: TimelineItem & SourceReview, reviewed: boolean) => {
    setRead(c => c.phase === "ready" ? { phase: "ready", items: c.items.map(i => i.sourceId === item.sourceId ? { ...i, reviewed } : i) } : c);
    try { const saved = await put(item, reviewed); setRead(c => c.phase === "ready" ? { phase: "ready", items: c.items.map(i => i.sourceId === saved.sourceId ? saved : i) } : c); return saved; }
    catch (e) { setRead(c => c.phase === "ready" ? { phase: "ready", items: c.items.map(i => i.sourceId === item.sourceId ? item : i) } : c); if (e instanceof Error && ["version_conflict","source_revision_conflict"].includes(e.message)) setTick(n => n + 1); throw e; }
  };
  return { read, save, retry: () => setTick(n => n + 1) };
}

/**
 * 일정 (UX-09): to-dos with a due date plus dated items from the project's survey. Expected dates that the owner hasn't
 * checked are listed first as "확인 필요" buttons, past ones included (a passed date is never treated as checked); a checked
 * one moves down to "확인한 일정" with undo. Dates stated in the mail are marked as such.
 */
function Schedule({ projectId, module, refreshKey }: { projectId: string; module: string | null; refreshKey?: number }) {
  const steps = usePrivateRead<{ items: Step[] }>(`/api/projects/${encodeURIComponent(projectId)}/steps`, refreshKey);
  // UX-18: dates found in this project's mail (rule-added tasks and candidates), with their quote and original.
  const mail = usePrivateRead<{ items: MailAction[] }>(`/api/project-mail-actions?projectId=${encodeURIComponent(projectId)}`, refreshKey);
  const fromMail = new Set((mail.data?.items ?? []).map(a => a.projectStepId).filter(Boolean));
  const { read, save, retry } = usePatentReviews(projectId, module === "patent");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; undo?: () => void } | null>(null);
  const t = today();
  type Row = { key: string; date: string; title: string; note: string; certainty: "confirmed" | "expected" | "todo"; url?: string; review?: TimelineItem & SourceReview };
  const timeline: TimelineItem[] = module === "patent" ? (read.phase === "ready" ? read.items : [...PATENT_CASE.timeline]) : [];
  const rows: Row[] = [
    ...(steps.data?.items ?? []).filter(s => !s.archivedAt && s.status !== "done" && s.dueOn).map(s => ({ key: `s-${s.id}`, date: s.dueOn!, title: s.title, note: fromMail.has(s.id) ? "Task from mail · details below" : "Task due date", certainty: "todo" as const })),
    ...timeline.map((e, i) => ({ key: e.sourceId ?? `p-${i}`, date: e.date, title: e.text, note: e.certainty === "expected" ? "Expected from the notice · not confirmed" : "Date stated in the firm’s mail", certainty: e.certainty as "confirmed" | "expected", url: e.url, review: read.phase === "ready" ? e as TimelineItem & SourceReview : undefined })),
    ...(module === "lam" ? ONBOARDING_ITEMS.map((i, k) => ({ key: `l-${k}`, date: i.date, title: i.title, note: i.status, certainty: (i.certainty === "confirmed" ? "confirmed" : "expected") as "confirmed" | "expected", url: i.url })) : []),
  ];
  const toCheck = rows.filter(r => (r.certainty === "expected" || r.review?.needsReview) && !r.review?.reviewed).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const checked = rows.filter(r => r.review?.reviewed).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const rest = rows.filter(r => r.certainty !== "expected" && !r.review?.reviewed && !r.review?.needsReview);
  const upcoming = rest.filter(r => r.date >= t).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const past = rest.filter(r => r.date < t).sort((a, b) => b.date.localeCompare(a.date));
  const blocked = module === "patent" && read.phase !== "ready" ? (read.phase === "loading" ? "Loading review status…" : read.phase === "missing" ? "Saving reviews becomes available once the server supports it." : "Couldn’t load review status.") : null;
  const toggle = (row: Row, reviewed: boolean) => {
    const item = row.review; if (!item) return;
    setBusy(item.sourceId); setNote(null);
    save(item, reviewed).then(saved => setNote(reviewed
      ? { text: `Marked “${row.title}” as reviewed and moved it to Reviewed below. ${row.certainty === "expected" ? "The date is still expected, not confirmed." : "Whether the date is confirmed hasn’t changed."}`, undo: () => toggle({ ...row, review: saved }, false) }
      : { text: `“${row.title}” is back in Needs Review.` }))
      .catch((e: Error) => setNote({ text: `${REVIEW_ERR[e.message] ?? "Couldn’t save the review."} It was put back as it was.`, error: true }))
      .finally(() => setBusy(null));
  };
  const date = (r: Row) => <span className="v2-onb-date v2-num">{md(r.date)}</span>;
  const main = (r: Row) => <span className="v2-row-main"><span className="v2-row-title">{r.title}</span>{r.review?.needsReview && <span className="v2-meta">Source changed · review again</span>}<span className="v2-meta">{r.note}{r.date < t ? " · past" : ""}{r.url && <> · <a href={r.url} target="_blank" rel="noopener noreferrer">Original</a></>}</span></span>;
  const plain = (items: Row[]) => <ul className="v2-list">{items.map(r => <li key={r.key} className="v2-row v2-onb-row">{date(r)}{main(r)}{r.certainty === "todo" ? <StatusBadge tone="primary">Task</StatusBadge> : <StatusBadge tone="done">In mail</StatusBadge>}</li>)}</ul>;
  return <>
    {steps.error && <div className="v2-alert v2-alert-danger" role="alert">Couldn’t load task due dates. <button type="button" className="v2-link-btn" onClick={steps.retry}>Try again</button></div>}
    {note && <p className="v2-meta v2-sched-note" role={note.error ? "alert" : "status"} style={{ color: note.error ? "var(--v2-danger)" : undefined }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" onClick={note.undo}>Undo</button></>}</p>}
    {toCheck.length > 0 && <Section title="Needs Review" extra={<span className="v2-meta v2-num">{toCheck.length}</span>}>
      {blocked && <p className="v2-meta" role={read.phase === "failed" ? "alert" : "note"} style={{ margin: 0 }}>{blocked}{read.phase === "failed" && <> <button type="button" className="v2-link-btn" onClick={retry}>Try again</button></>}</p>}
      <ul className="v2-list">{toCheck.map(r => <li key={r.key} className="v2-row v2-onb-row" data-row={r.key}>{date(r)}{main(r)}
        <button type="button" className="v2-btn v2-sched-check" disabled={!r.review || busy !== null} title={blocked ?? undefined} aria-label={`${r.title} — needs review. Mark as reviewed`} onClick={() => toggle(r, true)}>Needs Review</button>
      </li>)}</ul>
    </Section>}
    <Section title="Upcoming" extra={<Link href="/calendar">Calendar</Link>}>{upcoming.length ? plain(upcoming) : <p className="v2-empty">No upcoming dates. Task due dates show up here.</p>}</Section>
    {mail.error && mail.error !== 404 && <div className="v2-alert v2-alert-danger" role="alert">Couldn’t load dates from mail. <button type="button" className="v2-link-btn" onClick={mail.retry}>Try again</button></div>}
    {mail.data && <MailSchedule projectId={projectId} actions={mail.data.items} steps={steps.data?.items ?? []} today={t} reload={() => { mail.retry(); steps.retry(); }} />}
    {checked.length > 0 && <Section title="Reviewed" extra={<span className="v2-meta v2-num">{checked.length}</span>}>
      <ul className="v2-list">{checked.map(r => <li key={r.key} className="v2-row v2-onb-row" data-row={r.key} data-checked="">{date(r)}{main(r)}
        <span className="v2-sched-done"><StatusBadge tone="done">Reviewed</StatusBadge><button type="button" className="v2-link-btn" disabled={busy !== null} aria-label={`Undo review of ${r.title}`} onClick={() => toggle(r, false)}>Undo</button></span>
      </li>)}</ul>
    </Section>}
    {past.length > 0 && <details className="v2-details"><summary>Past · {past.length}</summary>{plain(past)}</details>}
    <p className="v2-meta" style={{ margin: 0 }}>“Reviewed” means you’ve checked it. It doesn’t confirm the date or add it to Google Calendar.</p>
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
  const [tone, label]: [BadgeTone, string] = g.phase === "loading" ? ["neutral", "Checking"] : g.phase === "missing" ? ["unverified", "Gmail not available yet"] : g.phase === "error" ? ["danger", "Status unavailable"] : g.data!.state === "not_connected" ? ["unverified", "Gmail not connected"] : g.data!.state === "error" ? ["danger", "Check Gmail connection"] : g.data!.state === "authorized_read_pending" ? ["unverified", "Gmail authorized"] : ["done", "Gmail connected"];
  return <p className="v2-meta v2-gmail-line"><Mail size={14} aria-hidden="true" /><StatusBadge tone={tone}>{label}</StatusBadge><span>{scope}</span><Link href="/settings#connections">Manage labels</Link></p>;
}

function LibraryList({ items, empty }: { items: LibraryItem[]; empty: string }) {
  if (!items.length) return <p className="v2-empty">{empty}</p>;
  return <ul className="v2-list">{items.map(item => <li key={item.id}><Link href={`/library/${encodeURIComponent(item.id)}`} className="v2-row"><FileText size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{item.title}</span><span className="v2-meta v2-num">Arrived {item.receivedOn}{item.readAt ? "" : " · unread"}{item.sourceService === "gmail" ? " · Gmail" : ""}</span></span><ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" /></Link></li>)}</ul>;
}

function Materials({ projectId, library, module }: { projectId: string; library: LibraryItem[]; module: string | null }) {
  const linked = library.filter(l => l.projectId === projectId);
  const lessons = module === "lam" ? library.filter(l => l.kind === "learning_sheet") : [];
  return <>
    <GmailLine scope="Labels linked to this project" />
    <Section title="Project materials" extra={<span className="v2-meta v2-num">{linked.length}</span>}><LibraryList items={linked} empty="No materials linked yet. Link one from a material’s page." /></Section>
    {module === "lam" && <Section title="Lessons" extra={<span className="v2-meta v2-num">{lessons.length}</span>}><LibraryList items={lessons.slice(0, 8)} empty="No saved lessons." /></Section>}
    {module === "lam" && <Section title="Onboarding mail"><ul className="v2-list">{ONBOARDING_ITEMS.slice().sort((a, b) => b.date.localeCompare(a.date)).map(i => <li key={`${i.date}-${i.title}`}><a href={i.url} target="_blank" rel="noopener noreferrer" className="v2-row"><Mail size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{i.source}</span><span className="v2-meta v2-num">{md(i.date)} · {i.title}</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a></li>)}</ul></Section>}
  </>;
}

/** 특허·자료 (UX-09): the case summary stays open (short, identifies the patent); documents, saved materials and Notion open on demand. */
function PatentDocs({ projectId, library }: { projectId: string; library: LibraryItem[] }) {
  const linked = library.filter(l => l.projectId === projectId);
  const docs = PATENT_DOCUMENTS.slice().sort((a, b) => b.date.localeCompare(a.date));
  const done = PATENT_CASE.timeline.filter(e => e.certainty === "confirmed").at(-1);
  return <>
    <section className="v2-panel v2-patent-case" aria-labelledby="patent-case-h">
      <p className="v2-meta v2-num" style={{ margin: 0 }}>Patent application {PATENT_CASE.number} · {PATENT_CASE.ref}</p>
      <h2 id="patent-case-h" className="v2-h2">{PATENT_CASE.title}</h2>
      <p className="v2-meta" style={{ margin: 0 }}>Latest: {done ? `${md(done.date)} ${done.text}` : "None"}</p>
      <details className="v2-details"><summary>History · {PATENT_CASE.timeline.length}</summary>
        <ol className="v2-patent-timeline">{PATENT_CASE.timeline.map(e => <li key={e.date + e.text} data-expected={e.certainty === "expected" || undefined}><span className="v2-num">{md(e.date)}</span><span>{e.text} {e.certainty === "expected" ? <StatusBadge tone="unverified">Expected</StatusBadge> : null} <a href={e.url} target="_blank" rel="noopener noreferrer">Original</a></span></li>)}</ol>
      </details>
    </section>
    <GmailLine scope="Labels linked to this project" />
    <div className="v2-disc-stack">
      <Disclosure title="Documents" meta={`${docs.length}${docs[0] ? ` · latest ${md(docs[0].date)}` : ""}`}>
        <ul className="v2-list">{docs.map(d => <li key={d.date + d.title}><a href={d.url} target="_blank" rel="noopener noreferrer" className="v2-row">
          <StatusBadge tone="neutral">{d.kind}</StatusBadge>
          <span className="v2-row-main"><span className="v2-row-title">{d.title}</span><span className="v2-meta v2-num">{md(d.date)} · {d.version}</span></span>
          <ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" />
        </a></li>)}</ul>
        <p className="v2-meta" style={{ margin: 0 }}>Files stay in Gmail and aren’t copied here. Names, dates and versions come from the mail (surveyed {PATENT_SURVEY.surveyedAt}).</p>
      </Disclosure>
      {linked.length > 0 ? <Disclosure title="Saved materials" meta={`${linked.length}`}><LibraryList items={linked} empty="" /></Disclosure>
        : <p className="v2-meta" style={{ margin: 0 }}>No saved materials · Link one to this project from the material’s page.</p>}
      <Disclosure title="Notion plans" meta={`${PATENT_NOTION.length}`}><ul className="v2-dev-links">{PATENT_NOTION.map(n => <li key={n.url}><a href={n.url} target="_blank" rel="noopener noreferrer">{n.title}<span className="v2-nowrap">{" "}↗</span></a></li>)}</ul></Disclosure>
    </div>
  </>;
}

/**
 * 메모 (UX-08, was 기록): this project's memos only. Lam study records live in the 학습 tab, so nothing is lost here.
 * UX-18: "Delete note" archives it through the existing PATCH /api/life/journal/:id {archived:true}; it can be restored
 * (Undo right after, or later from the archive). Never a permanent delete; mail, attachments and the project are untouched.
 */
function Records({ project, journal }: { project: Project; journal: Journal[] }) {
  const [writing, setWriting] = useState(false);
  const [gone, setGone] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; undo?: Journal } | null>(null);
  const [confirming, setConfirming] = useState<Journal | null>(null);
  const archive = useMemo(() => createArchiveHttpSource({ projectId: project.id }), [project.id]);
  const memos = journal.filter(j => j.projectId === project.id && !gone[j.id]);
  const refresh = () => window.dispatchEvent(new Event("yongju-private-refresh"));
  const remove = async (memo: Journal) => {
    setBusy(memo.id); setNote(null);
    try {
      await archive.archive(memo.id);
      setGone(g => ({ ...g, [memo.id]: true }));
      setNote({ text: `Deleted “${memo.title}”. It’s under Deleted notes below and can be restored.`, undo: memo });
      refresh();
    } catch (e) { setNote({ text: `${ARCHIVE_ERR[(e as { code?: string })?.code ?? ""] ?? "Couldn’t delete the note."} It’s still here.`, error: true }); }
    finally { setBusy(null); setConfirming(null); }
  };
  const restore = async (memo: Journal) => {
    setBusy(memo.id); setNote(null);
    try {
      await archive.restore(memo.id);
      setGone(g => { const next = { ...g }; delete next[memo.id]; return next; });
      setNote({ text: `Restored “${memo.title}”.` });
      refresh();
    } catch (e) { setNote({ text: `${ARCHIVE_ERR[(e as { code?: string })?.code ?? ""] ?? "Couldn’t restore it here."} Restore it from Deleted notes below.`, error: true }); }
    finally { setBusy(null); }
  };
  return <Section title="Notes" extra={<span className="v2-quick-row"><span className="v2-meta v2-num">{memos.length}</span><button type="button" className="v2-btn v2-btn-ghost" aria-expanded={writing} onClick={() => setWriting(v => !v)}>{writing ? "Close" : "Write a note"}</button></span>}>
    {writing && <CreateForm type="journal" label="Project note" button="Save note" onDone={() => setWriting(false)}>
      <input type="hidden" name="projectId" value={project.id} />
      <Field name="title" label="Title" required autoFocus />
      <Field name="occurredAt" label="Date" type="date" defaultValue={today()} required />
      <TextAreaField name="body" label="Note" required />
    </CreateForm>}
    {note && <p role={note.error ? "alert" : "status"} className={note.error ? "v2-alert v2-alert-danger" : "v2-meta v2-sched-note"} style={{ margin: 0 }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" disabled={busy !== null} onClick={() => void restore(note.undo!)}>Undo</button></>}</p>}
    {memos.length === 0 ? <p className="v2-empty">No notes for this project yet.</p>
      : <ul className="v2-list">{memos.slice(0, 20).map(m => <li key={m.id} className="v2-row v2-memo-row" data-memo={m.id}>
        <span className="v2-memo-row-head"><span className="v2-meta v2-num">{m.occurredAt}</span>
          <button type="button" className="v2-btn v2-btn-ghost" disabled={busy !== null} aria-label={`Delete note: ${m.title}`} onClick={() => setConfirming(m)}><Trash2 size={15} aria-hidden="true" />Delete</button></span>
        <span className="v2-row-title">{m.title}</span><p className="v2-body">{m.body}</p></li>)}</ul>}
    <DeletedNotes projectId={project.id} archive={archive} version={Object.keys(gone).length} onRestored={memo => { setGone(g => { const next = { ...g }; delete next[memo.id]; return next; }); refresh(); }} />
    <ConfirmDialog open={Boolean(confirming)} title="Delete this note?" confirmLabel="Delete note" busy={busy !== null} onCancel={() => setConfirming(null)} onConfirm={() => confirming && void remove(confirming)}>
      “{confirming?.title}” moves to Deleted notes at the bottom of this tab. You can restore it there, or undo right after. Mail, attachments and the project don’t change.
    </ConfirmDialog>
  </Section>;
}
const ARCHIVE_ERR: Record<string, string> = { UNAUTHORIZED: "Your session ended. Sign in again.", NOT_FOUND: "That note wasn’t found. It may have changed elsewhere.", STATE_CONFLICT: "That note changed elsewhere first.", NETWORK: "No connection." };

type ArchivedNote = { id: string; title: string; occurredAt: string; projectId: string | null; archivedAt: string; snippet?: string };
/** Deleted (archived) notes of this project, read from GET /api/life/journal/archived page by page; each can be restored. */
function DeletedNotes({ projectId, archive, version, onRestored }: { projectId: string; archive: ReturnType<typeof createArchiveHttpSource>; version: number; onRestored: (memo: Journal) => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ArchivedNote[] | null>(null), [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const load = async (from: string | null) => {
    setBusy(true); setError(null);
    try { const page = await archive.list(from); setItems(old => [...(from ? old ?? [] : []), ...(page.items as ArchivedNote[]).filter(i => i.projectId === projectId)]); setCursor(page.nextCursor); }
    catch { setError("Couldn’t load deleted notes."); }
    finally { setBusy(false); }
  };
  // A note deleted while this list is open is added by reloading it (the delete happened elsewhere on this tab).
  const [seen, setSeen] = useState(version);
  if (seen !== version) { setSeen(version); if (open) queueMicrotask(() => void load(null)); }
  const restore = async (item: ArchivedNote) => {
    setBusy(true); setError(null);
    try { await archive.restore(item.id); setItems(old => (old ?? []).filter(i => i.id !== item.id)); onRestored({ id: item.id, title: item.title, occurredAt: item.occurredAt, body: "", projectId, createdAt: "" }); }
    catch { setError("Couldn’t restore it. It’s still in Deleted notes."); }
    finally { setBusy(false); }
  };
  return <details className="v2-details" onToggle={e => { const next = (e.currentTarget as HTMLDetailsElement).open; setOpen(next); if (next) void load(null); }}>
    <summary>Deleted notes{items ? ` · ${items.length}${cursor ? "+" : ""}` : ""}</summary>
    {busy && !items && <p role="status" className="v2-meta" style={{ margin: 0 }}>Loading…</p>}
    {items && (items.length === 0 ? <p className="v2-empty">No deleted notes for this project{cursor ? " on this page" : ""}.</p>
      : <ul className="v2-list">{items.map(i => <li key={i.id} className="v2-row"><span className="v2-row-main"><span className="v2-row-title">{i.title}</span><span className="v2-meta v2-num">{i.occurredAt} · deleted {i.archivedAt.slice(0, 10)}</span></span>
        <button type="button" className="v2-btn" disabled={busy} onClick={() => void restore(i)}>Restore</button></li>)}</ul>)}
    {cursor && <button type="button" className="v2-btn v2-btn-ghost" disabled={busy} onClick={() => void load(cursor)}>Load more</button>}
    {error && <p role="alert" className="v2-meta" style={{ margin: 0 }}>{error} <button type="button" className="v2-link-btn" onClick={() => void load(null)}>Try again</button></p>}
  </details>;
}
