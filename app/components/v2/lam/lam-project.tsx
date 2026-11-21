"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarCheck2, CheckCircle2, ExternalLink, FileText, Mail, Search } from "lucide-react";
import { StatusBadge } from "../ui";
import type { LamEntry, LibraryItem, Params } from "@/app/projects/projects-screen";
import { LamJournalForm } from "@/app/lam-journal/lam-journal-form";
import LamJournalEditor from "./lam-journal-editor";
import LamInsightLinks from "./lam-insight-links";
import ProjectMailWorkspace from "../project/project-mail-workspace";
import { LESSON_FROM_CALENDAR } from "../calendar/lesson-link";
import LessonContent, { Block, Text } from "./lesson-content";
import { keepDots } from "../text";
import { diarySection } from "./lesson-source";
import { usePrivateRead, PrivateReadState } from "../private-read";
import { gmailErrorText } from "../settings/gmail-errors";
import { buildLessonIndex } from "@/lib/lam/lesson-parse.mjs";
import { ONBOARDING_ITEMS, ONBOARDING_SURVEY } from "@/lib/projects/lam-onboarding-snapshot.mjs";

type Lesson = LibraryItem & { lessonDate: string | null; day: number | null; topic: string | null; relation: "original" | "supplement"; date: string; siblings: Array<{ id: string; relation: string; title: string }>; records: LamEntry[] };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const longDay = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${iso}T00:00:00Z`));
const DEPTH: Record<string, string> = { lighter: "Lighter", same: "Same depth", deeper: "Deeper" };
const SCROLL_KEY = "yj-lam-list-scroll";
const BACK_KEY = "yj-lam-detail-from-list";

/**
 * Lam 온보딩 (UX-02), inside its project. 온보딩 일정 (mail survey) · 수업과 학습 기록 with two ways in — 날짜별 / 콘텐츠별 —
 * and one detail screen. Lessons are saved learning materials (library); records are the existing Lam journal. They are
 * joined only by the Day number written in both. Arrival ≠ study: a lesson is "studied" only when a record exists.
 */
export default function LamProject({ projectId, lamEntries: initialEntries, library, params, navigate, base: baseParams }: { projectId: string | null; lamEntries: LamEntry[]; library: LibraryItem[]; params: Params; navigate: (p: Params, replace?: boolean) => void; base?: Params }) {
  const router = useRouter();
  // `base` keeps the surrounding screen state (project id and its tab) in every Lam URL so back/refresh return here.
  const base: Params = baseParams ?? (projectId ? { id: projectId } : { module: "lam" });
  const view = params.lv === "content" ? "content" : "date";
  const learning=usePrivateRead<{entries:LamEntry[];lessons:Lesson[];unlinked:Lesson[];coverage?:Coverage}>("/api/lam-journal"+(projectId?"?projectId="+encodeURIComponent(projectId):""));
  const lamEntries=learning.data?.entries??initialEntries;
  const lessons = useMemo(() => learning.data?[...learning.data.lessons,...learning.data.unlinked]:buildLessonIndex(library.filter(item => item.kind === "learning_sheet"&&(!item.projectId||item.projectId===projectId)),lamEntries) as Lesson[], [library,lamEntries,projectId,learning.data]);
  // Same request as the project screen (in-flight reads are shared); only used to tell loading/failure from "no materials".
  const libraryRead = usePrivateRead<{ items: LibraryItem[] }>("/api/library");
  const go = (next: Params, replace = false) => navigate({ ...base, ...next }, replace);
  const openDetail = (next: Params) => {
    // Remember where the list was, and that the detail was opened from it, so "‹ 수업 목록" can be a real browser back.
    // Moving between details (e.g. 원본 ↔ 보강) replaces the entry, so one back always returns to the list.
    const inDetail = Boolean(params.lesson || params.entry);
    try { if (!inDetail) { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ key: `${view}:${params.lq ?? ""}`, y: window.scrollY })); sessionStorage.setItem(BACK_KEY, "1"); } } catch { /* ignore */ }
    go({ lv: view, lq: params.lq ?? "", ...next }, inDetail);
  };
  const backToList = () => {
    // Opened from the calendar's Lam 리터치 view: return there (history), or to /calendar on a fresh tab.
    if (params.from === "calendar") {
      let from: string | null = null;
      try { from = sessionStorage.getItem(LESSON_FROM_CALENDAR); sessionStorage.removeItem(LESSON_FROM_CALENDAR); } catch { /* ignore */ }
      if (from) window.history.back(); else router.push("/projects?module=lam&pt=learning");
      return;
    }
    let fromList = false;
    try { fromList = sessionStorage.getItem(BACK_KEY) === "1"; sessionStorage.removeItem(BACK_KEY); } catch { /* ignore */ }
    if (fromList) window.history.back(); else go({ lv: view, lq: params.lq ?? "" });
  };

  if (params.lesson || params.entry) {
    const lesson = lessons.find(l => l.id === params.lesson) ?? null;
    const entry = lamEntries.find(e => e.id === params.entry) ?? null;
    const records = lesson ? lesson.records : entry ? [entry] : [];
    return <LamDetail key={lesson?.id??entry?.id??"missing"} projectId={projectId} lesson={lesson} entry={entry} records={records} lessons={lessons} back={backToList} backLabel={params.from === "calendar" ? "‹ Calendar" : "‹ Lessons"} open={openDetail} logOpen={params.log === "1"} />;
  }

  return (
    <section className="v2-section v2-lam" aria-labelledby="lam-h">
      <div className="v2-home-sec-head"><h2 id="lam-h" className="v2-section-label">Lessons and study log</h2><span className="v2-meta v2-num">{lessons.length} lessons · {lamEntries.length} records</span></div>
      <div className="v2-seg" role="tablist" aria-label="Browse by">
        <button type="button" role="tab" className="v2-seg-btn" aria-selected={view === "date"} onClick={() => go({ lv: "date" }, true)}>By date</button>
        <button type="button" role="tab" className="v2-seg-btn" aria-selected={view === "content"} onClick={() => go({ lv: "content", lq: params.lq ?? "" }, true)}>By topic</button>
      </div>
      {/* UX-24: above the list, so a failed check or a missing Daily/Study label isn’t buried under every lesson. */}
      <LessonSource read={libraryRead} lessons={lessons} coverage={learning.data?.coverage ?? null} />
      {view === "date" ? <ByDate lessons={lessons} entries={lamEntries} open={openDetail} scrollKey={`date:${params.lq ?? ""}`} />
        : <ByContent lessons={lessons} entries={lamEntries} query={params.lq ?? ""} setQuery={q => go({ lv: "content", lq: q }, true)} open={openDetail} scrollKey={`content:${params.lq ?? ""}`} />}
      {view === "date" && lessons.some(l=>!l.lessonDate) && <section className="v2-section"><h3 className="v2-section-label">Class date not linked</h3><p className="v2-meta">These saved materials have no verified class date.</p><div className="v2-list">{lessons.filter(l=>!l.lessonDate).map(l=><button type="button" key={l.id} className="v2-row" onClick={()=>openDetail({lesson:l.id})}>{l.topic??l.title}</button>)}</div></section>}
      <PrivateReadState read={learning}/>
      <details className="v2-details v2-inline-panel" id="new-entry">
        <summary>Log a study session</summary>
        <p className="v2-meta" style={{ margin: 0 }}>Study date, topic and your answer are required. Enter a Day to link it to that Day’s lesson. Receiving or opening a mail never creates a study record.</p>
        <LamJournalForm projectId={projectId} defaultDate={today()} />
      </details>
    </section>
  );
}

function useRestoreScroll(scrollKey: string) {
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? "null") as { key: string; y: number } | null;
      if (saved && saved.key === scrollKey) { sessionStorage.removeItem(SCROLL_KEY); requestAnimationFrame(() => window.scrollTo({ top: saved.y })); }
    } catch { /* ignore */ }
  }, [scrollKey]);
}

type OnbItem = (typeof ONBOARDING_ITEMS)[number] & { sourceId?: string };
/** One row of GET /api/lam-onboarding (UX-08 backend): the survey item plus the owner's own "확인" state. */
type Reviewed = OnbItem & { sourceId: string; sourceRevision: string; reviewed: boolean; reviewedAt: string | null; needsReview: boolean; version: number };
type ReviewRead = { phase: "loading" } | { phase: "ready"; items: Reviewed[] } | { phase: "missing" | "unlinked" | "failed" };

/**
 * "확인" marks that the owner has checked a date/request. It is stored per account (PUT /api/lam-onboarding/:sourceId) and
 * never changes the mail, the date's certainty or any task. Until that API is deployed (404), the button is disabled and
 * says so — nothing is kept only in this browser.
 */
function useOnboardingReviews(projectId: string) {
  const [read, setRead] = useState<ReviewRead>({ phase: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`/api/lam-onboarding?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store", credentials: "same-origin" }).then(async r => {
      const body = await r.json().catch(() => null) as { ok?: boolean; items?: Reviewed[]; code?: string } | null;
      if (!alive) return;
      if (r.ok && body?.ok && Array.isArray(body.items)) setRead({ phase: "ready", items: body.items });
      else setRead({ phase: r.status === 404 ? (body?.code === "project_not_found" ? "unlinked" : "missing") : "failed" });
    }, () => { if (alive) setRead({ phase: "failed" }); });
    return () => { alive = false; };
  }, [projectId, tick]);
  const save = async (item: Reviewed, reviewed: boolean) => {
    const r = await fetch(`/api/lam-onboarding/${encodeURIComponent(item.sourceId)}`, { method: "PUT", cache: "no-store", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, sourceRevision: item.sourceRevision, reviewed, expectedVersion: item.version }) });
    const body = await r.json().catch(() => null) as { ok?: boolean; item?: Reviewed; code?: string } | null;
    if (!r.ok || !body?.ok || !body.item) { setTick(n => n + 1); throw new Error(body?.code ?? "storage_unavailable"); }
    const saved = body.item;
    setRead(current => current.phase === "ready" ? { phase: "ready", items: current.items.map(i => i.sourceId === saved.sourceId ? saved : i) } : current);
  };
  return { read, save, retry: () => setTick(n => n + 1) };
}

const REVIEW_ERR: Record<string, string> = {
  version_conflict: "It changed elsewhere first. The latest state was reloaded.",
  source_revision_conflict: "The mail summary changed. The latest version was reloaded — please review it again.",
  unauthenticated: "Your session ended. Sign in again, then review.",
};
/** "2026-09-21 10:00" → "9/21 10:00"; free text such as "입사일 전" stays as written. */
const dueText = (due: string | null) => !due ? null : /^\d{4}-\d{2}-\d{2}/.test(due) ? `${md(due.slice(0, 10))}${due.slice(10)}` : due;

function ProgressRow({ item, review, onToggle, busy, disabledReason }: { item: OnbItem; review: Reviewed | null; onToggle?: () => void; busy: boolean; disabledReason: string | null }) {
  const checkNeeded = item.certainty !== "confirmed";
  const canReview = checkNeeded || Boolean(review?.needsReview || review?.reviewed);
  const reviewed = Boolean(review?.reviewed);
  const due = dueText(item.due);
  // The title gets the full width; badges, the Gmail link and "확인" share the line under it.
  return <li className="v2-prog-row" data-reviewed={reviewed || undefined}>
    <span className="v2-onb-date v2-num">{md(item.date)}</span>
    <span className="v2-row-main">
      <span className="v2-row-title">{keepDots(item.title)}</span>
      <span className="v2-meta">{keepDots([due, item.status].filter(Boolean).join(" · "))}</span>
      <span className="v2-prog-tags">
        {checkNeeded && <StatusBadge tone="unverified">Date not confirmed</StatusBadge>}
        {review?.needsReview && <StatusBadge tone="deadline">Changed · review again</StatusBadge>}
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="v2-prog-src" aria-label={`${item.title} — open in Gmail (new tab)`}><ExternalLink size={13} aria-hidden="true" />Gmail</a>
        {canReview && <button type="button" className="v2-btn v2-prog-check" aria-pressed={reviewed} disabled={busy || !onToggle} title={disabledReason ?? undefined}
          aria-label={reviewed ? `${item.title} reviewed. Undo review` : `Mark ${item.title} as reviewed`} onClick={onToggle}>
          {reviewed ? <><CheckCircle2 size={16} aria-hidden="true" />Reviewed</> : "Review"}
        </button>}
      </span>
    </span>
  </li>;
}

/**
 * Lam 진행 상황 (UX-08, was 온보딩): dates and requests from the dated mail survey, check-needed ones first with a "확인"
 * per item, then the ones written in the mail; then the project's mail (requests → 할 일) under one "메일" heading.
 * "확인" ≠ 확정: an unconfirmed date keeps its "날짜 미확인" badge after the owner checks it.
 */
export function LamProgress({ projectId, library, refreshKey }: { projectId: string; library: LibraryItem[]; refreshKey?: number }) {
  const { read, save, retry } = useOnboardingReviews(projectId);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const items: OnbItem[] = read.phase === "ready" ? read.items : [...ONBOARDING_ITEMS];
  const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));
  const reviewOf = (item: OnbItem) => read.phase === "ready" ? (item as Reviewed) : null;
  const disabledReason = read.phase === "missing" ? "Saving reviews becomes available once the server supports it." : read.phase === "unlinked" ? "Link this project to the Lam screen to save reviews." : read.phase === "failed" ? "Couldn’t load review status." : null;
  const toggle = (item: OnbItem) => {
    const review = reviewOf(item);
    if (!review) return undefined;
    return () => { setBusy(review.sourceId); setError(null); save(review, !review.reviewed).catch((e: Error) => setError(REVIEW_ERR[e.message] ?? "Couldn’t save the review. Please try again.")).finally(() => setBusy(null)); };
  };
  const requiresReview = (item: OnbItem) => item.certainty !== "confirmed" || Boolean(reviewOf(item)?.needsReview);
  const check = sorted.filter(requiresReview), written = sorted.filter(i => !requiresReview(i));
  const pending = check.filter(i => !reviewOf(i)?.reviewed).length;
  const linked = library.filter(l => l.projectId === projectId);
  const row = (item: OnbItem, i: number) => <ProgressRow key={item.sourceId ?? `${item.date}-${i}`} item={item} review={reviewOf(item)} onToggle={toggle(item)} busy={busy !== null} disabledReason={disabledReason} />;
  return <div className="v2-section v2-prog">
    {read.phase === "loading" && <p role="status" className="v2-meta" style={{ margin: 0 }}>Loading review status…</p>}
    {disabledReason && <p className="v2-meta" role={read.phase === "failed" ? "alert" : "note"} style={{ margin: 0 }}>{disabledReason}{read.phase === "failed" && <> <button type="button" className="v2-link-btn" onClick={retry}>Try again</button></>}</p>}
    {error && <p className="v2-meta" role="alert" style={{ margin: 0, color: "var(--v2-danger)" }}>{error}</p>}
    {check.length > 0 && <section aria-labelledby="prog-check-h" className="v2-section">
      <div className="v2-home-sec-head"><h2 id="prog-check-h" className="v2-section-label">Needs Review</h2><span className="v2-meta v2-num">{read.phase === "ready" ? `${pending} of ${check.length} left` : check.length}</span></div>
      <ul className="v2-list">{check.map(row)}</ul>
    </section>}
    <section aria-labelledby="prog-written-h" className="v2-section">
      <div className="v2-home-sec-head"><h2 id="prog-written-h" className="v2-section-label">Dates and requests in mail</h2><span className="v2-meta v2-num">{written.length}</span></div>
      <ul className="v2-list">{written.map(row)}</ul>
    </section>
    <div className="v2-section v2-prog-mail">
      <ProjectMailWorkspace projectId={projectId} module="lam" title="Mail" refreshKey={refreshKey} />
      <details className="v2-details">
        <summary>Onboarding mail <span className="v2-meta v2-num">{new Set(ONBOARDING_ITEMS.map(i => i.url)).size}</span></summary>
        <ul className="v2-list">{[...new Map(ONBOARDING_ITEMS.map(i => [i.url, i])).values()].sort((a, b) => b.date.localeCompare(a.date)).map(i => <li key={i.url}><a href={i.url} target="_blank" rel="noopener noreferrer" className="v2-row"><Mail size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title v2-break-any">{i.source}</span><span className="v2-meta v2-num">{md(i.date)} · Gmail</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a></li>)}</ul>
      </details>
      {linked.length > 0 && <details className="v2-details">
        <summary>Project materials <span className="v2-meta v2-num">{linked.length}</span></summary>
        <ul className="v2-list">{linked.map(item => <li key={item.id}><Link href={`/library/${encodeURIComponent(item.id)}`} className="v2-row"><FileText size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title v2-break-any">{item.title}</span><span className="v2-meta v2-num">Arrived {md(item.receivedOn)}</span></span></Link></li>)}</ul>
      </details>}
    </div>
    <details className="v2-details"><summary>Source</summary><p className="v2-meta" style={{ margin: 0 }}>Onboarding notices and requests summarized from the Gmail label &lsquo;{ONBOARDING_SURVEY.label}&rsquo; on {ONBOARDING_SURVEY.surveyedAt} (recruiting, salary and background-check mail excluded). Bodies, contacts and attachments weren’t copied. &ldquo;Reviewed&rdquo; only records that you checked it; it doesn’t change the mail or any task.</p></details>
  </div>;
}

function studyLine(records: LamEntry[]) {
  if (!records.length) return "Not studied yet";
  const r = records[0];
  return `Studied ${md(r.studyDate)}${r.quizScore !== null ? ` · quiz ${r.quizScore}/6` : ""}${records.length > 1 ? ` +${records.length - 1}` : ""}`;
}

function ByDate({ lessons, entries, open, scrollKey }: { lessons: Lesson[]; entries: LamEntry[]; open: (p: Params) => void; scrollKey: string }) {
  useRestoreScroll(scrollKey);
  const linked = new Set(lessons.flatMap(l => l.records.map(r => r.id)));
  type Row = { date: string; node: ReactNode; key: string };
  const rows: Row[] = [
    ...lessons.filter(l=>Boolean(l.lessonDate)).map(l => ({ date: l.lessonDate!, key: `l-${l.id}`, node: <button type="button" className="v2-row v2-lam-row" onClick={() => open({ lesson: l.id })}>
      <StatusBadge tone="learn">{l.day !== null ? `Day ${l.day}` : "Lesson"}</StatusBadge>
      <span className="v2-row-main"><span className="v2-row-title">{l.topic ?? l.title}</span><span className="v2-meta v2-num">{diarySection(l) ? "Morning diary section · " : l.relation === "supplement" ? "Supplement · " : ""}Mail received {md(l.receivedOn)} · {studyLine(l.records)}</span></span>
      {l.records.length > 0 && <CalendarCheck2 size={16} aria-label="Has a study record" className="v2-lam-done" />}
    </button> })),
    ...entries.filter(e => !linked.has(e.id)).map(e => ({ date: e.studyDate, key: `e-${e.id}`, node: <button type="button" className="v2-row v2-lam-row" onClick={() => open({ entry: e.id })}>
      <StatusBadge tone="done">Studied</StatusBadge>
      <span className="v2-row-main"><span className="v2-row-title">{e.dayNumber ? `Day ${e.dayNumber} · ` : ""}{e.topic}</span><span className="v2-meta v2-num">Study record{e.quizScore !== null ? ` · quiz ${e.quizScore}/6` : ""} · no linked lesson</span></span>
    </button> })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  if (!rows.length) return <p className="v2-empty">No dated lessons or study records yet.</p>;
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(row.date, [...(groups.get(row.date) ?? []), row]);
  return <div className="v2-lam-dates-list">
    <p className="v2-meta" style={{ margin: 0 }}>Lessons sit on the lesson date in the mail; study records on the day you studied.</p>
    <nav className="v2-chips" aria-label="Jump to date">{[...groups.keys()].slice(0, 21).map(date => <a key={date} href={`#lam-date-${date}`} className="v2-chip v2-num">{md(date)}</a>)}</nav>
    {[...groups.entries()].map(([date, items]) => <div key={date} id={`lam-date-${date}`} className="v2-lam-day" style={{ scrollMarginTop: 16 }}>
      <h3 className="v2-dev-date v2-num">{longDay(date)}</h3>
      <div className="v2-list">{items.map(i => <div key={i.key}>{i.node}</div>)}</div>
    </div>)}
  </div>;
}

function ByContent({ lessons, entries, query, setQuery, open, scrollKey }: { lessons: Lesson[]; entries: LamEntry[]; query: string; setQuery: (q: string) => void; open: (p: Params) => void; scrollKey: string }) {
  useRestoreScroll(scrollKey);
  const [text, setText] = useState(query);
  const q = text.trim().toLowerCase();
  const linked = new Set(lessons.flatMap(l => l.records.map(r => r.id)));
  const matchLessons = lessons.filter(l => !q || `${l.title} ${l.topic ?? ""} ${l.snippet ?? ""}`.toLowerCase().includes(q)).sort((a, b) => (a.day ?? 999) - (b.day ?? 999) || a.relation.localeCompare(b.relation));
  const matchEntries = entries.filter(e => !linked.has(e.id) && (!q || `${e.topic} ${e.answer}`.toLowerCase().includes(q)));
  return <div className="v2-section">
    <label className="v2-input"><Search size={16} aria-hidden="true" /><span className="v2-sr-only">Search lessons by title or topic</span><input type="search" value={text} onChange={e => { setText(e.target.value); setQuery(e.target.value); }} placeholder="Search lessons" /></label>
    {matchLessons.length + matchEntries.length === 0 ? <p className="v2-empty">{q ? `No lessons or records match “${text}”.` : "No lessons or study records yet."}</p> : <div className="v2-list">
      {matchLessons.map(l => <button key={l.id} type="button" className="v2-row v2-lam-row" onClick={() => open({ lesson: l.id })}>
        <StatusBadge tone="learn">{l.day !== null ? `Day ${l.day}` : "Lesson"}</StatusBadge>
        <span className="v2-row-main"><span className="v2-row-title">{l.topic ?? l.title}</span><span className="v2-meta v2-num">{l.lessonDate?`Lesson ${md(l.lessonDate)}`:"Class date not linked"}{diarySection(l) ? " · morning diary section" : l.relation === "supplement" ? " · supplement" : ""} · {studyLine(l.records)}</span></span>
      </button>)}
      {matchEntries.map(e => <button key={e.id} type="button" className="v2-row v2-lam-row" onClick={() => open({ entry: e.id })}>
        <StatusBadge tone="done">Studied</StatusBadge>
        <span className="v2-row-main"><span className="v2-row-title">{e.dayNumber ? `Day ${e.dayNumber} · ` : ""}{e.topic}</span><span className="v2-meta v2-num">Studied {md(e.studyDate)} · no linked lesson</span></span>
      </button>)}
    </div>}
  </div>;
}

function LamDetail({ projectId, lesson, entry, records, lessons, back, backLabel, open, logOpen = false }: { lesson: Lesson | null; entry: LamEntry | null; records: LamEntry[]; lessons: Lesson[]; back: () => void; backLabel: string; open: (p: Params) => void; logOpen?: boolean;projectId:string|null }) {
  const relatedLessons = entry && entry.dayNumber !== null ? lessons.filter(l => l.day === entry.dayNumber) : [];
  if (!lesson && !entry) return <section className="v2-section"><button type="button" className="v2-back v2-link-btn" onClick={back}>{backLabel}</button><p className="v2-empty">This lesson or record wasn’t found.</p></section>;
  const title = lesson ? (lesson.topic ?? lesson.title) : entry!.topic;
  const day = lesson?.day ?? entry?.dayNumber ?? null;
  const section = lesson ? diarySection(lesson) : null;
  return (
    <section className="v2-section v2-lam-detail" aria-labelledby="lam-detail-h">
      <button type="button" className="v2-back v2-link-btn" onClick={back}>{backLabel}</button>
      <header>
        <p className="v2-meta v2-num" style={{ margin: 0 }}>{day !== null ? `Day ${day}` : "Day not stated"}{section ? " · from the morning diary" : lesson?.relation === "supplement" ? " · supplement mail" : ""}</p>
        <h2 id="lam-detail-h" className="v2-h1" style={{ fontSize: 22 }}>{title}</h2>
        {lesson && <dl className="v2-lam-facts v2-num" style={{ marginTop: 6 }}>
          <div><dt>Lesson date</dt><dd>{lesson.lessonDate ? md(lesson.lessonDate) : "Not linked"}</dd></div>
          <div><dt>Mail received</dt><dd>{md(lesson.receivedOn)}</dd></div>
          <div><dt>Studied</dt><dd>{records.length ? records.map(r => md(r.studyDate)).join(", ") : "Not yet"}</dd></div>
        </dl>}
        {lesson && lesson.siblings.length > 0 && <p className="v2-meta" style={{ margin: "6px 0 0" }}>Other mail for this Day: {lesson.siblings.map((s, i) => <span key={s.id}>{i ? ", " : ""}<button type="button" className="v2-link-btn" onClick={() => open({ lesson: s.id })}>{s.relation === "supplement" ? "Supplement" : "Original"}</button></span>)}</p>}
        {entry && relatedLessons.length > 0 && <p className="v2-meta" style={{ margin: "6px 0 0" }}>Lessons for this Day: {relatedLessons.map((l, i) => <span key={l.id}>{i ? ", " : ""}<button type="button" className="v2-link-btn" onClick={() => open({ lesson: l.id })}>{l.relation === "supplement" ? "Supplement" : "Lesson"} {md(l.date)}</button></span>)}</p>}
      </header>

      {/* UX-18: a diary section shows only its learning part here; the whole diary mail is the separate original. */}
      {section && <p className="v2-alert v2-alert-info v2-lam-section-note" style={{ margin: 0 }}>Learning section{section.heading ? <> “<span className="v2-break-any">{section.heading}</span>”</> : ""} of a morning diary mail. Other parts of that mail aren’t shown here.
        {section.completeness === "partial_reference" ? " The diary only refers to this lesson briefly; the full lesson may be in another mail." : section.completeness === "attachment_excerpt" ? ` Taken from the attached slides${section.slide ? ` (slide ${section.slide})` : ""}.` : ""}
        {section.fullMailUrl ? <> <a href={section.fullMailUrl} target="_blank" rel="noopener noreferrer">Open the full mail in Gmail</a></> : " The full mail link isn’t available."}</p>}
      {lesson && <LessonContent key={lesson.id} lessonId={lesson.id} />}

      <Block tone="mine" title="My answer" empty="No answer recorded for this lesson yet.">{records.map(r => <div key={r.id} className="v2-lam-answer"><p className="v2-meta v2-num" style={{ margin: 0 }}>Studied {md(r.studyDate)}</p><p className="v2-body" style={{ marginTop: 4 }}>{r.answer}</p></div>)}</Block>
      <Block tone="record" title="Study log" empty="No understanding, score, mistakes or revisit recorded. Add them below.">{records.map(r => <div key={r.id} className="v2-section" style={{ gap: 6 }}>
        <dl className="v2-lam-facts v2-num">
          <div><dt>Studied</dt><dd>{md(r.studyDate)}</dd></div>
          <div><dt>Understanding</dt><dd>{r.understanding !== null ? `${r.understanding}/5` : "—"}</dd></div>
          <div><dt>Score</dt><dd>{r.quizScore !== null ? `${r.quizScore}/6` : "—"}</dd></div>
          <div><dt>Time</dt><dd>{r.studyMinutes !== null ? `${r.studyMinutes} min` : "—"}</dd></div>
          {r.reviewDate && <div><dt>Revisit</dt><dd>{md(r.reviewDate)}</dd></div>}
          {r.nextDepth && <div><dt>Next</dt><dd>{DEPTH[r.nextDepth] ?? r.nextDepth}</dd></div>}
        </dl>
        {r.keyMistake && <Text heading="Mistakes & corrections" text={r.keyMistake} />}
        {r.hardestPart && <Text heading="Hardest part" text={r.hardestPart} />}
        <LamInsightLinks lamId={r.id} />
        <LamJournalEditor id={r.id} projectId={projectId}/>
      </div>)}</Block>
      <details className="v2-details v2-inline-panel" id="lesson-log" open={logOpen || undefined}>
        <summary>Log a session for this lesson</summary>
        <p className="v2-meta" style={{ margin: 0 }}>{day !== null ? `Saving it as Day ${day} links it to this lesson.` : "Enter a Day to link it to that Day’s lesson."}</p>
        <LamJournalForm projectId={projectId} defaultDate={today()} defaultDay={day} defaultTopic={title} />
      </details>
    </section>
  );
}

type Coverage = { throughDay: number; basis: string; lastImportedDay: number | null; days: Array<{ day: number; state: "imported" | "not_in_ledger"; materialCount: number }>; beyondRequestedRange: number[]; unclearCount: number };
type GmailStatus = { state: string; lastSuccessAt?: number | null; lastAttemptAt?: number | null; syncFailure?: string | null; syncInProgress?: boolean; moreAvailable?: boolean; failure?: string | null };
type Scheduled = { lastAttemptAt?: number | null; lastSuccessAt?: number | null; imported?: number; failureCode?: string | null; warningCode?: string | null; pending?: boolean };
type LearningBinding = { labelId: string; labelName: string; active: boolean; scheduledSync?: Scheduled | null };
type Tone = Parameters<typeof StatusBadge>[0]["tone"];
const when = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));
/** [2, 9, 10, 11, 14] → "2, 9–11, 14". */
const dayRanges = (days: number[]) => days.reduce<number[][]>((runs, d) => { const last = runs[runs.length - 1]; if (last && d === last[last.length - 1] + 1) last.push(d); else runs.push([d]); return runs; }, []).map(r => r.length > 1 ? `${r[0]}–${r[r.length - 1]}` : `${r[0]}`).join(", ");

/**
 * Where lessons come from (UX-24). Every line is a fact from an API, never a conclusion that everything arrived:
 * saved-material coverage from GET /api/lam-journal (`coverage`: Days 1–throughDay present or not among saved materials —
 * not proof that a mail exists or not), the owner's Gmail read state and last failure from GET /api/gmail/status, and the
 * daily import of the Daily/Study labels from GET /api/gmail/bindings (the scheduled import reads only labels with those
 * names). "Connected" or a recent success is shown as a time, not as "all lessons are in". Arrival ≠ study.
 */
function LessonSource({ read, lessons, coverage }: { read: { data: { items: LibraryItem[] } | null; error: number | null; loading: boolean; retry: () => void }; lessons: Lesson[]; coverage: Coverage | null }) {
  const gmail = usePrivateRead<GmailStatus>("/api/gmail/status");
  const bindingsRead = usePrivateRead<{ bindings: LearningBinding[] }>("/api/gmail/bindings");
  if (read.error) return <div className="v2-alert v2-alert-danger" role="alert"><strong>Couldn’t load lessons.</strong> Saved materials and study records are safe. <button type="button" className="v2-link-btn" onClick={read.retry}>Try again</button></div>;
  if (!read.data) return <PrivateReadState read={read} />;
  // /api/lam-journal doesn't return sourceService; /api/library (already loaded here) does.
  const gmailIds = new Set(read.data.items.filter(i => i.sourceService === "gmail").map(i => i.id));
  const fromGmail = lessons.filter(l => l.sourceService === "gmail" || gmailIds.has(l.id)).length;
  const s = gmail.data, state = s?.state;
  const learning = bindingsRead.data ? bindingsRead.data.bindings.filter(b => b.active && (b.labelName === "Daily" || b.labelName === "Study")) : null;
  const connected = Boolean(state && state !== "not_connected");
  const labelFailed = learning?.some(b => b.scheduledSync?.failureCode) ?? false;
  const queued = Boolean(s?.moreAvailable) || (learning?.some(b => b.scheduledSync?.pending) ?? false);
  const [tone, label]: [Tone, string] = gmail.error ? ["danger", "Gmail status unavailable"] : !state ? ["neutral", "Checking"]
    : state === "not_connected" ? ["unverified", "Gmail not connected"] : state === "error" ? ["danger", "Check Gmail connection"]
    : s?.syncFailure || labelFailed ? ["danger", "Last check failed"] : state === "authorized_read_pending" ? ["unverified", "Gmail not read yet"]
    : learning && learning.length === 0 ? ["unverified", "No Daily/Study label"] : queued ? ["unverified", "More mail to check"]
    : state === "connected" ? ["done", "Read recently"] : ["neutral", "Read earlier"];
  const gaps = coverage ? coverage.days.filter(d => d.state === "not_in_ledger").map(d => d.day) : [];
  const latest = coverage?.lastImportedDay ?? null;
  const latestLesson = latest !== null ? lessons.filter(l => l.day === latest).sort((a, b) => (b.lessonDate ?? "").localeCompare(a.lessonDate ?? ""))[0] : undefined;
  const failedAttempt = s?.syncFailure && s.lastAttemptAt ? s.lastAttemptAt : null;
  // A failure, an unread mailbox or a missing learning label opens the panel so it is not hidden behind a green badge.
  const attention = tone === "danger" || (learning !== null && learning.length === 0 && connected);
  return <details className="v2-details v2-lam-source" open={attention || undefined}>
    <summary><span>Where lessons come from</span><StatusBadge tone={tone}>{label}</StatusBadge></summary>
    <ul className="v2-lam-source-facts">
      <li>{lessons.length === 0 ? "No saved lessons yet." : `${lessons.length} saved lessons${fromGmail ? ` · ${fromGmail} from Gmail` : ""}.`}{latest !== null && <> Latest saved: <strong className="v2-num">Day {latest}</strong>{latestLesson?.lessonDate ? <span className="v2-num"> ({md(latestLesson.lessonDate)})</span> : null}.</>}</li>
      {coverage && <li>{gaps.length ? <>Not among saved materials (Day 1–{coverage.throughDay}): <span className="v2-num">Day {dayRanges(gaps)}</span>.</> : <>Day 1–{coverage.throughDay}: each has a saved material.</>}{coverage.beyondRequestedRange.length > 0 && <> Later Days saved: <span className="v2-num">{dayRanges(coverage.beyondRequestedRange)}</span>.</>} This lists what is saved here; it can’t tell whether a mail exists in Gmail.</li>}
      {coverage && coverage.unclearCount > 0 && <li>{coverage.unclearCount} saved {coverage.unclearCount === 1 ? "material has" : "materials have"} no Day number.</li>}
      {gmail.error ? <li role="alert">Couldn’t read the Gmail status. Saved lessons are unchanged.</li>
        : s && connected && <li>{s.lastSuccessAt ? <>Gmail last read <span className="v2-num">{when(s.lastSuccessAt)}</span>.</> : "Gmail hasn’t been read yet."}
          {failedAttempt && <> Last check <span className="v2-num">{when(failedAttempt)}</span> failed: {gmailErrorText(s.syncFailure!)}</>}
          {!failedAttempt && s.syncFailure && <> Last check failed: {gmailErrorText(s.syncFailure)}</>}
          {s.syncInProgress && " Checking now."}{s.moreAvailable && " Some labels still have older mail to check."}</li>}
      {connected && bindingsRead.error && <li>Couldn’t read the Gmail label links.</li>}
      {connected && learning && learning.length === 0 && <li>No Gmail label named Daily or Study is linked, so learning mail isn’t imported each day. Link one in <Link href="/settings#connections">Settings › Connections</Link>.</li>}
      {connected && learning?.map(b => { const x = b.scheduledSync; return <li key={b.labelId}><strong>{b.labelName}</strong> label · daily import: {!x ? "not run yet." : <>{x.lastSuccessAt ? <>last done <span className="v2-num">{when(x.lastSuccessAt)}</span>, {x.imported ?? 0} new</> : "not completed yet"}{x.pending ? " · more queued for the next run" : ""}{x.failureCode ? ` · last run failed: ${gmailErrorText(x.failureCode)}` : ""}{x.warningCode ? ` · attachment needs review: ${gmailErrorText(x.warningCode)}` : ""}.</>}</li>; })}
      {!connected && state && <li>Connect Gmail in <Link href="/settings#connections">Settings › Connections</Link>.</li>}
      <li>A received or saved lesson isn’t studied: it counts as studied only after you log a session with its Day.</li>
    </ul>
  </details>;
}
