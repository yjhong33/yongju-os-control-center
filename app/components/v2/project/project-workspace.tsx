"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject, type TouchEvent } from "react";
import { ChevronRight, ExternalLink, FileText, Mail } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";
import TodoPanel from "./todo-panel";
import Disclosure from "../disclosure";
import DevHistory from "./dev-history";
import PatentProjectWorkspace from "./patent-project-workspace";
import ProjectMailWorkspace from "./project-mail-workspace";
import LamProject, { LamProgress } from "../lam/lam-project";
import { CreateForm, Field, TextAreaField } from "../life/life-forms";
import { usePrivateRead } from "../private-read";
import type { LamEntry, LibraryItem, Params, Project } from "@/app/projects/projects-screen";
import { ONBOARDING_ITEMS } from "@/lib/projects/lam-onboarding-snapshot.mjs";
import { GRANT_PROGRAMS, PATENT_CASE, PATENT_DOCUMENTS, PATENT_NOTION, PATENT_SURVEY } from "@/lib/projects/patent-snapshot.mjs";

type Journal = { id: string; occurredAt: string; title: string; body: string; projectId: string | null; createdAt: string };
type Step = { id: string; title: string; status: string; dueOn: string | null; archivedAt: string | null; evidence: { kind: string; ref: string | null } | null };
type Tab = { key: string; label: string };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/**
 * Tabs per kind of project. Common: 할 일 · 일정 · 자료·메일 · 메모; work projects add their own content.
 * UX-08 Lam: 온보딩 → 진행 상황 (same `onboarding` key so old links work); its 자료·메일 tab is folded into 진행 상황 (mail)
 * and 학습 (lesson originals), so an old `pt=materials` link opens 진행 상황.
 */
function tabsFor(module: string | null): Tab[] {
  if (module === "lam") return [{ key: "todo", label: "할 일" }, { key: "onboarding", label: "진행 상황" }, { key: "learning", label: "학습" }, { key: "records", label: "메모" }];
  if (module === "patent") return [{ key: "todo", label: "할 일" }, { key: "schedule", label: "일정" }, { key: "patent", label: "특허·자료" }, { key: "materials", label: "메일·자료함" }, { key: "grants", label: "지원사업" }, { key: "records", label: "메모" }];
  if (module === "yongju-os") return [{ key: "dev", label: "개발 기록" }, { key: "todo", label: "할 일" }, { key: "records", label: "메모" }];
  return [{ key: "todo", label: "할 일" }, { key: "schedule", label: "일정" }, { key: "materials", label: "자료·메일" }, { key: "records", label: "메모" }];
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
    if (viaSwipe) setSaid(`${tabs.find(t => t.key === key)?.label ?? ""} 탭`);
  };
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      // Active tab visible in the scrollable header (horizontal only; never scrolls the page).
      const head = bar.current, btn = document.getElementById(`pt-${tab}`);
      if (head && btn) head.scrollTo({ left: Math.max(0, btn.offsetLeft - (head.clientWidth - btn.offsetWidth) / 2), behavior: reduce ? "auto" : "smooth" });
      // Back to where this tab was; a tab seen for the first time starts at its top (just under the sticky header).
      const saved = positions.current[tab], area = panels.current;
      if (saved !== undefined) window.scrollTo({ top: saved });
      else if (area && head && area.getBoundingClientRect().top < head.getBoundingClientRect().bottom) window.scrollTo({ top: window.scrollY + area.getBoundingClientRect().top - head.offsetHeight });
    });
  }, [tab]);
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex(t => t.key === tab), d = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!d) return; event.preventDefault();
    const next = tabs[(i + d + tabs.length) % tabs.length].key; choose(next);
    requestAnimationFrame(() => document.getElementById(`pt-${next}`)?.focus());
  };
  const inLamDetail = tab === "learning" && Boolean(params.lesson || params.entry);
  const swipe = useTabSwipe(panels, !inLamDetail, dir => { const i = tabs.findIndex(t => t.key === tab), next = tabs[i + dir]; if (next) choose(next.key, true); });
  const render = (key: string) => {
    switch (key) {
      case "todo": return <TodoPanel projectId={project.id} refreshKey={reopened.todo} />;
      case "schedule": return <Schedule projectId={project.id} module={module} refreshKey={reopened.schedule} />;
      case "onboarding": return <LamProgress projectId={project.id} library={library} refreshKey={reopened.onboarding} />;
      case "learning": return <LamProject projectId={project.id} lamEntries={lamEntries} library={library} params={params} navigate={navigate} base={{ id: project.id, pt: "learning" }} />;
      case "materials": return <><ProjectMailWorkspace projectId={project.id} refreshKey={reopened.materials} /><Materials projectId={project.id} library={library} module={module} /></>;
      case "patent": return <PatentDocs projectId={project.id} library={library} />;
      case "grants": return <><PatentProjectWorkspace projectId={project.id}/><Grants /></>;
      case "dev": return <DevHistory />;
      case "records": return <Records project={project} journal={journal} />;
      default: return null;
    }
  };
  return <>
    {!inLamDetail && <div ref={bar} className="v2-tabbar v2-project-tabs" role="tablist" aria-label="프로젝트 내용" onKeyDown={onKey}>
      {tabs.map(t => <button key={t.key} id={`pt-${t.key}`} type="button" role="tab" className="v2-tab-btn" aria-selected={tab === t.key} aria-controls={`pt-panel-${t.key}`} tabIndex={tab === t.key ? 0 : -1} onClick={() => choose(t.key)}>{t.label}</button>)}
    </div>}
    <span className="v2-sr-only" aria-live="polite">{said}</span>
    <div ref={panels} className="v2-project-panels" {...swipe}>
      {tabs.filter(t => visited.includes(t.key)).map(t => <div key={t.key} id={`pt-panel-${t.key}`} role="tabpanel" aria-labelledby={`pt-${t.key}`} hidden={t.key !== tab} className="v2-project-panel">{render(t.key)}</div>)}
    </div>
  </>;
}

/**
 * Left/right swipe on the tab content switches to the neighbouring tab (UX-09). It only counts a clearly horizontal,
 * quick gesture (≥56px, |dx| > 2|dy|, < 800ms) so vertical scrolling never changes the tab. Ignored when it starts within
 * 24px of the screen edge (the browser's back/forward gesture), in a text field, or inside anything that scrolls sideways
 * (wide tables, chip rows, the tab header). Taps, links and buttons are unaffected: nothing is prevented.
 */
function useTabSwipe(area: RefObject<HTMLElement | null>, enabled: boolean, go: (dir: 1 | -1) => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const sideways = (el: Element | null) => {
    for (let node = el; node && node !== area.current; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1) return true;
    }
    return false;
  };
  return {
    onTouchStart: (event: TouchEvent<HTMLElement>) => {
      start.current = null;
      if (!enabled || event.touches.length !== 1) return;
      const p = event.touches[0], target = event.target as Element;
      if (p.clientX < 24 || p.clientX > window.innerWidth - 24) return;
      if (target.closest("input, textarea, select, [contenteditable='true'], [data-no-swipe]") || sideways(target)) return;
      start.current = { x: p.clientX, y: p.clientY, t: Date.now() };
    },
    onTouchEnd: (event: TouchEvent<HTMLElement>) => {
      const s = start.current; start.current = null;
      if (!s || event.changedTouches.length !== 1) return;
      const p = event.changedTouches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
      if (Math.abs(dx) >= 56 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - s.t < 800 && !window.getSelection()?.toString()) go(dx < 0 ? 1 : -1);
    },
    onTouchCancel: () => { start.current = null; },
  };
}

function Section({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="v2-section"><div className="v2-home-sec-head"><h2 className="v2-section-label">{title}</h2>{extra}</div>{children}</section>;
}

type SourceReview = { sourceId: string; sourceRevision: string; reviewed: boolean; reviewedAt: string | null; needsReview?: boolean; version: number };
type TimelineItem = (typeof PATENT_CASE.timeline)[number] & Partial<SourceReview>;
type ReviewRead = { phase: "loading" } | { phase: "ready"; items: Array<TimelineItem & SourceReview> } | { phase: "missing" | "failed" };
const REVIEW_ERR: Record<string, string> = { version_conflict: "다른 곳에서 먼저 바뀌었습니다. 최신 상태로 되돌렸습니다.", source_revision_conflict: "일정 정리 내용이 바뀌었습니다. 다시 확인해 주세요.", unauthenticated: "로그인이 끝났습니다. 다시 로그인한 뒤 확인해 주세요." };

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
  const { read, save, retry } = usePatentReviews(projectId, module === "patent");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean; undo?: () => void } | null>(null);
  const t = today();
  type Row = { key: string; date: string; title: string; note: string; certainty: "confirmed" | "expected" | "todo"; url?: string; review?: TimelineItem & SourceReview };
  const timeline: TimelineItem[] = module === "patent" ? (read.phase === "ready" ? read.items : [...PATENT_CASE.timeline]) : [];
  const rows: Row[] = [
    ...(steps.data?.items ?? []).filter(s => !s.archivedAt && s.status !== "done" && s.dueOn).map(s => ({ key: `s-${s.id}`, date: s.dueOn!, title: s.title, note: "할 일 기한", certainty: "todo" as const })),
    ...timeline.map((e, i) => ({ key: e.sourceId ?? `p-${i}`, date: e.date, title: e.text, note: e.certainty === "expected" ? "안내 기준 예상일 · 확정 아님" : "특허법인 메일에 적힌 날짜", certainty: e.certainty as "confirmed" | "expected", url: e.url, review: read.phase === "ready" ? e as TimelineItem & SourceReview : undefined })),
    ...(module === "lam" ? ONBOARDING_ITEMS.map((i, k) => ({ key: `l-${k}`, date: i.date, title: i.title, note: i.status, certainty: (i.certainty === "confirmed" ? "confirmed" : "expected") as "confirmed" | "expected", url: i.url })) : []),
  ];
  const toCheck = rows.filter(r => (r.certainty === "expected" || r.review?.needsReview) && !r.review?.reviewed).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const checked = rows.filter(r => r.review?.reviewed).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const rest = rows.filter(r => r.certainty !== "expected" && !r.review?.reviewed && !r.review?.needsReview);
  const upcoming = rest.filter(r => r.date >= t).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const past = rest.filter(r => r.date < t).sort((a, b) => b.date.localeCompare(a.date));
  const blocked = module === "patent" && read.phase !== "ready" ? (read.phase === "loading" ? "확인 상태를 불러오는 중입니다." : read.phase === "missing" ? "확인 저장은 서버 연결 후 사용할 수 있습니다." : "확인 상태를 불러오지 못했습니다.") : null;
  const toggle = (row: Row, reviewed: boolean) => {
    const item = row.review; if (!item) return;
    setBusy(item.sourceId); setNote(null);
    save(item, reviewed).then(saved => setNote(reviewed
      ? { text: `‘${row.title}’을 확인했습니다. 아래 ‘확인한 일정’으로 옮겼습니다. ${row.certainty === "expected" ? "날짜는 여전히 예상일입니다." : "날짜의 확정 여부는 바뀌지 않았습니다."}`, undo: () => toggle({ ...row, review: saved }, false) }
      : { text: `‘${row.title}’의 확인을 취소했습니다. 다시 ‘확인 필요’에 있습니다.` }))
      .catch((e: Error) => setNote({ text: `${REVIEW_ERR[e.message] ?? "확인을 저장하지 못했습니다."} 원래 상태로 되돌렸습니다.`, error: true }))
      .finally(() => setBusy(null));
  };
  const date = (r: Row) => <span className="v2-onb-date v2-num">{md(r.date)}</span>;
  const main = (r: Row) => <span className="v2-row-main"><span className="v2-row-title">{r.title}</span>{r.review?.needsReview && <span className="v2-meta">원문 정리 변경 · 다시 확인</span>}<span className="v2-meta">{r.note}{r.date < t ? " · 지난 날짜" : ""}{r.url && <> · <a href={r.url} target="_blank" rel="noopener noreferrer">원문</a></>}</span></span>;
  const plain = (items: Row[]) => <ul className="v2-list">{items.map(r => <li key={r.key} className="v2-row v2-onb-row">{date(r)}{main(r)}{r.certainty === "todo" ? <StatusBadge tone="primary">할 일</StatusBadge> : <StatusBadge tone="done">메일 기재</StatusBadge>}</li>)}</ul>;
  return <>
    {steps.error && <div className="v2-alert v2-alert-danger" role="alert">할 일 기한을 불러오지 못했습니다. <button type="button" className="v2-link-btn" onClick={steps.retry}>다시 시도</button></div>}
    {note && <p className="v2-meta v2-sched-note" role={note.error ? "alert" : "status"} style={{ color: note.error ? "var(--v2-danger)" : undefined }}>{note.text}{note.undo && <> <button type="button" className="v2-link-btn" onClick={note.undo}>되돌리기</button></>}</p>}
    {toCheck.length > 0 && <Section title="확인 필요" extra={<span className="v2-meta v2-num">{toCheck.length}</span>}>
      {blocked && <p className="v2-meta" role={read.phase === "failed" ? "alert" : "note"} style={{ margin: 0 }}>{blocked}{read.phase === "failed" && <> <button type="button" className="v2-link-btn" onClick={retry}>다시 시도</button></>}</p>}
      <ul className="v2-list">{toCheck.map(r => <li key={r.key} className="v2-row v2-onb-row" data-row={r.key}>{date(r)}{main(r)}
        <button type="button" className="v2-btn v2-sched-check" disabled={!r.review || busy !== null} title={blocked ?? undefined} aria-label={`${r.title} — 확인 필요. 누르면 확인 처리`} onClick={() => toggle(r, true)}>확인 필요</button>
      </li>)}</ul>
    </Section>}
    <Section title="다가오는 날짜" extra={<Link href="/calendar">캘린더</Link>}>{upcoming.length ? plain(upcoming) : <p className="v2-empty">다가오는 날짜가 없습니다. 할 일에 기한을 넣으면 여기에 모입니다.</p>}</Section>
    {checked.length > 0 && <Section title="확인한 일정" extra={<span className="v2-meta v2-num">{checked.length}</span>}>
      <ul className="v2-list">{checked.map(r => <li key={r.key} className="v2-row v2-onb-row" data-row={r.key} data-checked="">{date(r)}{main(r)}
        <span className="v2-sched-done"><StatusBadge tone="done">확인</StatusBadge><button type="button" className="v2-link-btn" disabled={busy !== null} aria-label={`${r.title} 확인 취소`} onClick={() => toggle(r, false)}>취소</button></span>
      </li>)}</ul>
    </Section>}
    {past.length > 0 && <details className="v2-details"><summary>지난 날짜 {past.length}</summary>{plain(past)}</details>}
    <p className="v2-meta" style={{ margin: 0 }}>‘확인’은 내가 봤다는 표시입니다. 날짜를 확정하거나 Google Calendar에 만들지 않습니다.</p>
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
  const [tone, label]: [BadgeTone, string] = g.phase === "loading" ? ["neutral", "확인 중"] : g.phase === "missing" ? ["unverified", "사이트 Gmail 미연결 · 서버 준비 전"] : g.phase === "error" ? ["danger", "상태 확인 실패"] : g.data!.state === "not_connected" ? ["unverified", "Gmail 미연결"] : g.data!.state === "error" ? ["danger", "Gmail 연결 확인 필요"] : g.data!.state === "authorized_read_pending" ? ["unverified", "Gmail 동의 완료"] : ["done", "Gmail 읽기 확인됨"];
  return <p className="v2-meta v2-gmail-line"><Mail size={14} aria-hidden="true" /><StatusBadge tone={tone}>{label}</StatusBadge><span>{scope}</span><Link href="/settings#connections">선택 라벨·프로젝트 관리</Link></p>;
}

function LibraryList({ items, empty }: { items: LibraryItem[]; empty: string }) {
  if (!items.length) return <p className="v2-empty">{empty}</p>;
  return <ul className="v2-list">{items.map(item => <li key={item.id}><Link href={`/library/${encodeURIComponent(item.id)}`} className="v2-row"><FileText size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{item.title}</span><span className="v2-meta v2-num">{item.receivedOn} 도착{item.readAt ? "" : " · 안 읽음"}{item.sourceService === "gmail" ? " · Gmail" : ""}</span></span><ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" /></Link></li>)}</ul>;
}

function Materials({ projectId, library, module }: { projectId: string; library: LibraryItem[]; module: string | null }) {
  const linked = library.filter(l => l.projectId === projectId);
  const lessons = module === "lam" ? library.filter(l => l.kind === "learning_sheet") : [];
  return <>
    <GmailLine scope="프로젝트에 연결된 사용자 선택 라벨" />
    <Section title="이 프로젝트 자료" extra={<span className="v2-meta v2-num">{linked.length}</span>}><LibraryList items={linked} empty="이 프로젝트에 연결된 자료가 없습니다. 자료 상세에서 프로젝트를 연결하거나 홈 '자료 직접 저장'으로 남길 수 있습니다." /></Section>
    {module === "lam" && <Section title="수업 자료" extra={<span className="v2-meta v2-num">{lessons.length}</span>}><LibraryList items={lessons.slice(0, 8)} empty="저장된 수업 자료가 없습니다." /></Section>}
    {module === "lam" && <Section title="온보딩 메일 원문"><ul className="v2-list">{ONBOARDING_ITEMS.slice().sort((a, b) => b.date.localeCompare(a.date)).map(i => <li key={`${i.date}-${i.title}`}><a href={i.url} target="_blank" rel="noopener noreferrer" className="v2-row"><Mail size={16} aria-hidden="true" className="v2-row-chevron" /><span className="v2-row-main"><span className="v2-row-title">{i.source}</span><span className="v2-meta v2-num">{md(i.date)} · {i.title}</span></span><ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" /></a></li>)}</ul></Section>}
  </>;
}

/** 특허·자료 (UX-09): the case summary stays open (short, identifies the patent); documents, saved materials and Notion open on demand. */
function PatentDocs({ projectId, library }: { projectId: string; library: LibraryItem[] }) {
  const linked = library.filter(l => l.projectId === projectId);
  const docs = PATENT_DOCUMENTS.slice().sort((a, b) => b.date.localeCompare(a.date));
  const done = PATENT_CASE.timeline.filter(e => e.certainty === "confirmed").at(-1);
  return <>
    <section className="v2-panel v2-patent-case" aria-labelledby="patent-case-h">
      <p className="v2-meta v2-num" style={{ margin: 0 }}>특허출원 {PATENT_CASE.number} · {PATENT_CASE.ref}</p>
      <h2 id="patent-case-h" className="v2-h2">{PATENT_CASE.title}</h2>
      <p className="v2-meta" style={{ margin: 0 }}>최근 확인: {done ? `${md(done.date)} ${done.text}` : "없음"}</p>
      <details className="v2-details"><summary>진행 기록 {PATENT_CASE.timeline.length}</summary>
        <ol className="v2-patent-timeline">{PATENT_CASE.timeline.map(e => <li key={e.date + e.text} data-expected={e.certainty === "expected" || undefined}><span className="v2-num">{md(e.date)}</span><span>{e.text} {e.certainty === "expected" ? <StatusBadge tone="unverified">예상</StatusBadge> : null} <a href={e.url} target="_blank" rel="noopener noreferrer">원문</a></span></li>)}</ol>
      </details>
    </section>
    <GmailLine scope="프로젝트에 연결된 사용자 선택 라벨" />
    <div className="v2-disc-stack">
      <Disclosure title="문서" meta={`${docs.length}건${docs[0] ? ` · 최근 ${md(docs[0].date)}` : ""}`}>
        <ul className="v2-list">{docs.map(d => <li key={d.date + d.title}><a href={d.url} target="_blank" rel="noopener noreferrer" className="v2-row">
          <StatusBadge tone="neutral">{d.kind}</StatusBadge>
          <span className="v2-row-main"><span className="v2-row-title">{d.title}</span><span className="v2-meta v2-num">{md(d.date)} · {d.version}</span></span>
          <ExternalLink size={14} aria-hidden="true" className="v2-row-chevron" />
        </a></li>)}</ul>
        <p className="v2-meta" style={{ margin: 0 }}>파일은 Gmail에 있고 이 사이트로 복사하지 않았습니다. 문서명·날짜·버전은 메일({PATENT_SURVEY.surveyedAt} 조사)에서 확인한 내용입니다.</p>
      </Disclosure>
      {linked.length > 0 ? <Disclosure title="이 프로젝트에 저장한 자료" meta={`${linked.length}건`}><LibraryList items={linked} empty="" /></Disclosure>
        : <p className="v2-meta" style={{ margin: 0 }}>저장한 자료 없음 · 홈 &lsquo;자료 직접 저장&rsquo;에서 남긴 뒤 자료 상세에서 이 프로젝트를 연결할 수 있습니다.</p>}
      <Disclosure title="Notion 계획 문서" meta={`${PATENT_NOTION.length}건`}><ul className="v2-dev-links">{PATENT_NOTION.map(n => <li key={n.url}><a href={n.url} target="_blank" rel="noopener noreferrer">{n.title}<span className="v2-nowrap">{" "}↗</span></a></li>)}</ul></Disclosure>
    </div>
  </>;
}

const GRANT_TONE: Record<string, [BadgeTone, string]> = { reference: ["neutral", "참고"], unannounced: ["unverified", "미발표"], open: ["done", "접수 중"] };
/** 지원사업 준비: official notices only. Past-year notices are reference; nothing is invented for an unannounced year. No submit/pay buttons. */
function Grants() {
  return <>
    <p className="v2-meta" style={{ margin: 0 }}>공식 공고 페이지에서 확인한 내용입니다(확인 {PATENT_SURVEY.surveyedAt}). 신청·제출·결제는 하지 않습니다. 자격 확인은 &lsquo;할 일&rsquo;에 추가해 관리합니다.</p>
    <div className="v2-disc-stack">{GRANT_PROGRAMS.map(g => <Disclosure key={g.key} level={2} title={g.name} badge={<StatusBadge tone={GRANT_TONE[g.status][0]}>{g.statusLabel}</StatusBadge>}
      meta={[g.period && g.period.length <= 24 ? `접수 ${g.period}` : null, g.eligibility.length ? `자격 ${g.eligibility.length}` : null, g.documents.length ? `자료 ${g.documents.length}` : null].filter(Boolean).join(" · ") || undefined}>
      <p className="v2-body">{g.summary}</p>
      {(g.notice || g.period) && <dl className="v2-grant-facts">
        {g.notice && <div><dt>공고</dt><dd>{g.notice}</dd></div>}
        {g.period && <div><dt>접수</dt><dd className="v2-num">{g.period}</dd></div>}
      </dl>}
      {g.eligibility.length > 0 && <div><p className="v2-section-label">자격 확인 항목</p><ul className="v2-grant-check">{g.eligibility.map(e => <li key={e}>{e}</li>)}</ul></div>}
      {g.documents.length > 0 && <div><p className="v2-section-label">필요한 자료</p><ul className="v2-grant-check">{g.documents.map(e => <li key={e}>{e}</li>)}</ul></div>}
      <div className="v2-settings-links">{g.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="v2-btn"><ExternalLink size={15} aria-hidden="true" />{l.title}</a>)}</div>
    </Disclosure>)}</div>
    <p className="v2-meta" style={{ margin: 0 }}>작성한 사업계획서 등은 &lsquo;특허·자료&rsquo;의 저장한 자료로, 다음 행동은 &lsquo;할 일&rsquo;로 관리합니다.</p>
  </>;
}

/** 메모 (UX-08, was 기록): this project's memos only. Lam study records live in the 학습 tab, so nothing is lost here. */
function Records({ project, journal }: { project: Project; journal: Journal[] }) {
  const [writing, setWriting] = useState(false);
  const memos = journal.filter(j => j.projectId === project.id);
  return <Section title="메모" extra={<button type="button" className="v2-btn v2-btn-ghost" aria-expanded={writing} onClick={() => setWriting(v => !v)}>{writing ? "닫기" : "메모 쓰기"}</button>}>
    {writing && <CreateForm type="journal" label="이 프로젝트 메모" button="메모 저장" onDone={() => setWriting(false)}>
      <input type="hidden" name="projectId" value={project.id} />
      <Field name="title" label="제목" required autoFocus />
      <Field name="occurredAt" label="날짜" type="date" defaultValue={today()} required />
      <TextAreaField name="body" label="내용" required />
    </CreateForm>}
    {memos.length === 0 ? <p className="v2-empty">이 프로젝트에 연결된 메모가 없습니다.</p>
      : <ul className="v2-list">{memos.slice(0, 20).map(m => <li key={m.id} className="v2-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 2 }}><span className="v2-meta v2-num">{m.occurredAt}</span><span className="v2-row-title">{m.title}</span><p className="v2-body">{m.body}</p></li>)}</ul>}
    <Link href="/settings#records" className="v2-text-link">전체 메모·메모 보관함</Link>
  </Section>;
}
