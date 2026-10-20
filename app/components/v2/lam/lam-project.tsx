"use client";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BookOpen, CalendarCheck2, CheckCircle2, ExternalLink, HelpCircle, PenLine, Search } from "lucide-react";
import { StatusBadge } from "../ui";
import type { LamEntry, LibraryItem, Params } from "@/app/projects/projects-screen";
import { LamJournalForm } from "@/app/lam-journal/lam-journal-form";
import LamInsightLinks from "./lam-insight-links";
import { usePrivateRead, PrivateReadState } from "../private-read";
import { buildLessonIndex, parseLessonBody } from "@/lib/lam/lesson-parse.mjs";
import { ONBOARDING_ITEMS, ONBOARDING_SURVEY, STUDY_MAIL_SURVEY } from "@/lib/projects/lam-onboarding-snapshot.mjs";

type Lesson = LibraryItem & { lessonDate: string | null; day: number | null; topic: string | null; relation: "original" | "supplement"; date: string; siblings: Array<{ id: string; relation: string; title: string }>; records: LamEntry[] };
type Detail = { item: { id: string; title: string; body: string | null; summary: string | null; receivedOn: string | null; sourceService: string }; original: { url: string | null } };
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const longDay = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${iso}T00:00:00Z`));
const DEPTH: Record<string, string> = { lighter: "더 쉽게", same: "같은 깊이", deeper: "더 깊게" };
const SCROLL_KEY = "yj-lam-list-scroll";
const BACK_KEY = "yj-lam-detail-from-list";

/**
 * Lam 온보딩 (UX-02), inside its project. 온보딩 일정 (mail survey) · 수업과 학습 기록 with two ways in — 날짜별 / 콘텐츠별 —
 * and one detail screen. Lessons are saved learning materials (library); records are the existing Lam journal. They are
 * joined only by the Day number written in both. Arrival ≠ study: a lesson is "studied" only when a record exists.
 */
export default function LamProject({ projectId, lamEntries, library, params, navigate, part = "all", base: baseParams }: { projectId: string | null; lamEntries: LamEntry[]; library: LibraryItem[]; params: Params; navigate: (p: Params, replace?: boolean) => void; part?: "all" | "learning"; base?: Params }) {
  // `base` keeps the surrounding screen state (project id and its tab) in every Lam URL so back/refresh return here.
  const base: Params = baseParams ?? (projectId ? { id: projectId } : { module: "lam" });
  const view = params.lv === "content" ? "content" : "date";
  const lessons = useMemo(() => buildLessonIndex(library.filter(item => item.kind === "learning_sheet"), lamEntries) as Lesson[], [library, lamEntries]);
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
    let fromList = false;
    try { fromList = sessionStorage.getItem(BACK_KEY) === "1"; sessionStorage.removeItem(BACK_KEY); } catch { /* ignore */ }
    if (fromList) window.history.back(); else go({ lv: view, lq: params.lq ?? "" });
  };

  if (params.lesson || params.entry) {
    const lesson = lessons.find(l => l.id === params.lesson) ?? null;
    const entry = lamEntries.find(e => e.id === params.entry) ?? null;
    const records = lesson ? lesson.records : entry ? [entry] : [];
    return <LamDetail lesson={lesson} entry={entry} records={records} lessons={lessons} back={backToList} open={openDetail} />;
  }

  return (
    <section className="v2-section v2-lam" aria-labelledby="lam-h">
      {part === "all" && <Onboarding />}
      <div className="v2-home-sec-head"><h2 id="lam-h" className="v2-section-label">수업과 학습 기록</h2><span className="v2-meta v2-num">수업 {lessons.length} · 기록 {lamEntries.length}</span></div>
      <div className="v2-seg" role="tablist" aria-label="찾는 방법">
        <button type="button" role="tab" className="v2-seg-btn" aria-selected={view === "date"} onClick={() => go({ lv: "date" }, true)}>날짜별</button>
        <button type="button" role="tab" className="v2-seg-btn" aria-selected={view === "content"} onClick={() => go({ lv: "content", lq: params.lq ?? "" }, true)}>콘텐츠별</button>
      </div>
      {view === "date" ? <ByDate lessons={lessons} entries={lamEntries} open={openDetail} scrollKey={`date:${params.lq ?? ""}`} />
        : <ByContent lessons={lessons} entries={lamEntries} query={params.lq ?? ""} setQuery={q => go({ lv: "content", lq: q }, true)} open={openDetail} scrollKey={`content:${params.lq ?? ""}`} />}
      <LessonSource read={libraryRead} lessons={lessons} />
      <details className="v2-details v2-inline-panel" id="new-entry">
        <summary>학습 기록 남기기</summary>
        <p className="v2-meta" style={{ margin: 0 }}>학습일·주제·내 답안이 필수입니다. Day를 적으면 같은 Day 수업과 연결됩니다. 메일을 받거나 열어 본 것만으로는 학습 기록이 생기지 않습니다.</p>
        <LamJournalForm defaultDate={today()} />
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

type OnbItem = (typeof ONBOARDING_ITEMS)[number];
function OnbRow({ item }: { item: OnbItem }) {
  return <a href={item.url} target="_blank" rel="noopener noreferrer" className="v2-row v2-onb-row">
    <span className="v2-onb-date v2-num">{md(item.date)}</span>
    <span className="v2-row-main">
      <span className="v2-row-title">{item.title}</span>
      <span className="v2-meta">{item.due ? `기한·일시 ${item.due} · ` : ""}{item.status}</span>
    </span>
    <StatusBadge tone={item.certainty === "confirmed" ? "done" : "unverified"}>{item.certainty === "confirmed" ? "확정" : "확인 필요"}</StatusBadge>
  </a>;
}

/** 온보딩 일정·준비·요청 from the dated mail survey. `full` (its own tab) splits confirmed dates from ones to check. */
export function Onboarding({ full = false }: { full?: boolean }) {
  const [all, setAll] = useState(false);
  const items = [...ONBOARDING_ITEMS].sort((a, b) => b.date.localeCompare(a.date));
  const scope = <details className="v2-details"><summary>조사 범위</summary><p className="v2-meta" style={{ margin: 0 }}>Gmail 라벨 &lsquo;{ONBOARDING_SURVEY.label}&rsquo; {ONBOARDING_SURVEY.labelThreads}개 스레드 중 온보딩 안내·요청만 날짜·작업명·상태로 정리했습니다(채용·급여·신원 조회 메일 제외). Lam 메일의 기밀 고지에 따라 본문·연락처·첨부는 옮기지 않았고, 각 줄은 Gmail 원문으로 열립니다. 학습 메일은 라벨 &lsquo;Study&rsquo;·&lsquo;Daily&rsquo;에 있으며 별도 메일 {STUDY_MAIL_SURVEY.separateMails}통({STUDY_MAIL_SURVEY.days})입니다. {STUDY_MAIL_SURVEY.note} Google Calendar에는 아무것도 만들지 않았습니다.</p></details>;
  const head = <div className="v2-home-sec-head"><h2 className="v2-section-label">온보딩 일정·준비·요청</h2><span className="v2-meta">메일 조사 {ONBOARDING_SURVEY.surveyedAt} · 자동 갱신 아님</span></div>;
  if (full) {
    const confirmed = items.filter(i => i.certainty === "confirmed"), check = items.filter(i => i.certainty !== "confirmed");
    return <div className="v2-section">
      <p className="v2-meta" style={{ margin: 0 }}>메일 조사 {ONBOARDING_SURVEY.surveyedAt} 기준 · 자동으로 갱신되지 않습니다. 줄을 누르면 메일 원문이 열립니다.</p>
      {check.length > 0 && <><p className="v2-section-label">확인이 필요한 날짜·요청 <span className="v2-num v2-meta">{check.length}</span></p><div className="v2-list">{check.map(i => <OnbRow key={`${i.date}-${i.title}`} item={i} />)}</div></>}
      <p className="v2-section-label">메일에서 확인된 일정·요청 <span className="v2-num v2-meta">{confirmed.length}</span></p>
      <div className="v2-list">{confirmed.map(i => <OnbRow key={`${i.date}-${i.title}`} item={i} />)}</div>
      {scope}
    </div>;
  }
  const shown = all ? items : items.slice(0, 3);
  return <div className="v2-section">
    {head}
    <div className="v2-list">{shown.map(item => <OnbRow key={`${item.date}-${item.title}`} item={item} />)}</div>
    {items.length > 3 && <button type="button" className="v2-link-btn" onClick={() => setAll(v => !v)}>{all ? "접기" : `전체 ${items.length}건 보기`}</button>}
    {scope}
  </div>;
}

function studyLine(records: LamEntry[]) {
  if (!records.length) return "학습 기록 없음";
  const r = records[0];
  return `학습 ${md(r.studyDate)}${r.quizScore !== null ? ` · 퀴즈 ${r.quizScore}/6` : ""}${records.length > 1 ? ` 외 ${records.length - 1}` : ""}`;
}

function ByDate({ lessons, entries, open, scrollKey }: { lessons: Lesson[]; entries: LamEntry[]; open: (p: Params) => void; scrollKey: string }) {
  useRestoreScroll(scrollKey);
  const linked = new Set(lessons.flatMap(l => l.records.map(r => r.id)));
  type Row = { date: string; node: ReactNode; key: string };
  const rows: Row[] = [
    ...lessons.map(l => ({ date: l.date, key: `l-${l.id}`, node: <button type="button" className="v2-row v2-lam-row" onClick={() => open({ lesson: l.id })}>
      <StatusBadge tone="learn">{l.day !== null ? `Day ${l.day}` : "수업"}</StatusBadge>
      <span className="v2-row-main"><span className="v2-row-title">{l.topic ?? l.title}</span><span className="v2-meta v2-num">{l.relation === "supplement" ? "보강 · " : ""}{md(l.receivedOn)} 도착 · {studyLine(l.records)}</span></span>
      {l.records.length > 0 && <CalendarCheck2 size={16} aria-label="학습 기록 있음" className="v2-lam-done" />}
    </button> })),
    ...entries.filter(e => !linked.has(e.id)).map(e => ({ date: e.studyDate, key: `e-${e.id}`, node: <button type="button" className="v2-row v2-lam-row" onClick={() => open({ entry: e.id })}>
      <StatusBadge tone="done">학습</StatusBadge>
      <span className="v2-row-main"><span className="v2-row-title">{e.dayNumber ? `Day ${e.dayNumber} · ` : ""}{e.topic}</span><span className="v2-meta v2-num">학습 기록{e.quizScore !== null ? ` · 퀴즈 ${e.quizScore}/6` : ""} · 연결된 수업 없음</span></span>
    </button> })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  if (!rows.length) return <p className="v2-empty">아직 수업 자료와 학습 기록이 없습니다.</p>;
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(row.date, [...(groups.get(row.date) ?? []), row]);
  return <div className="v2-lam-dates-list">
    <p className="v2-meta" style={{ margin: 0 }}>수업은 메일에 적힌 수업 날짜, 학습 기록은 실제 학습일에 놓입니다.</p>
    <nav className="v2-chips" aria-label="날짜로 이동">{[...groups.keys()].slice(0, 21).map(date => <a key={date} href={`#lam-date-${date}`} className="v2-chip v2-num">{md(date)}</a>)}</nav>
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
    <label className="v2-input"><Search size={16} aria-hidden="true" /><span className="v2-sr-only">수업 제목·주제 검색</span><input type="search" value={text} onChange={e => { setText(e.target.value); setQuery(e.target.value); }} placeholder="수업 제목·주제로 찾기" /></label>
    {matchLessons.length + matchEntries.length === 0 ? <p className="v2-empty">{q ? `"${text}"에 맞는 수업·기록이 없습니다.` : "아직 수업 자료와 학습 기록이 없습니다."}</p> : <div className="v2-list">
      {matchLessons.map(l => <button key={l.id} type="button" className="v2-row v2-lam-row" onClick={() => open({ lesson: l.id })}>
        <StatusBadge tone="learn">{l.day !== null ? `Day ${l.day}` : "수업"}</StatusBadge>
        <span className="v2-row-main"><span className="v2-row-title">{l.topic ?? l.title}</span><span className="v2-meta v2-num">수업 {md(l.date)}{l.relation === "supplement" ? " · 보강" : ""} · {studyLine(l.records)}</span></span>
      </button>)}
      {matchEntries.map(e => <button key={e.id} type="button" className="v2-row v2-lam-row" onClick={() => open({ entry: e.id })}>
        <StatusBadge tone="done">학습</StatusBadge>
        <span className="v2-row-main"><span className="v2-row-title">{e.dayNumber ? `Day ${e.dayNumber} · ` : ""}{e.topic}</span><span className="v2-meta v2-num">학습 {md(e.studyDate)} · 연결된 수업 없음</span></span>
      </button>)}
    </div>}
  </div>;
}

function LamDetail({ lesson, entry, records, lessons, back, open }: { lesson: Lesson | null; entry: LamEntry | null; records: LamEntry[]; lessons: Lesson[]; back: () => void; open: (p: Params) => void }) {
  const [detail, setDetail] = useState<{ phase: "loading" | "ready" | "failed"; data?: Detail }>({ phase: lesson ? "loading" : "ready" });
  useEffect(() => {
    if (!lesson) return;
    let alive = true;
    fetch(`/api/library/${encodeURIComponent(lesson.id)}`, { cache: "no-store", headers: { accept: "application/json" } })
      .then(async r => { const body = await r.json().catch(() => null) as (Detail & { ok?: boolean }) | null; if (alive) setDetail(r.ok && body?.ok ? { phase: "ready", data: body } : { phase: "failed" }); })
      .catch(() => { if (alive) setDetail({ phase: "failed" }); });
    return () => { alive = false; };
  }, [lesson]);
  const parsed = useMemo(() => parseLessonBody(detail.data?.item.body ?? ""), [detail.data]);
  const pick = (kind: string) => parsed.sections.filter(s => s.kind === kind);
  const relatedLessons = entry && entry.dayNumber !== null ? lessons.filter(l => l.day === entry.dayNumber) : [];
  if (!lesson && !entry) return <section className="v2-section"><button type="button" className="v2-back v2-link-btn" onClick={back}>‹ 수업 목록</button><p className="v2-empty">이 수업이나 기록을 찾을 수 없습니다.</p></section>;
  const title = lesson ? (lesson.topic ?? lesson.title) : entry!.topic;
  const day = lesson?.day ?? entry?.dayNumber ?? null;
  return (
    <section className="v2-section v2-lam-detail" aria-labelledby="lam-detail-h">
      <button type="button" className="v2-back v2-link-btn" onClick={back}>‹ 수업 목록</button>
      <header>
        <p className="v2-meta v2-num" style={{ margin: 0 }}>{day !== null ? `Day ${day}` : "수업"}{lesson?.relation === "supplement" ? " · 보강 메일" : ""}</p>
        <h2 id="lam-detail-h" className="v2-h1" style={{ fontSize: 22 }}>{title}</h2>
        {lesson && <dl className="v2-lam-facts v2-num" style={{ marginTop: 6 }}>
          <div><dt>수업 날짜</dt><dd>{lesson.lessonDate ? md(lesson.lessonDate) : "메일 제목에 없음"}</dd></div>
          <div><dt>도착</dt><dd>{md(lesson.receivedOn)}</dd></div>
          <div><dt>학습</dt><dd>{records.length ? records.map(r => md(r.studyDate)).join(", ") : "기록 없음"}</dd></div>
        </dl>}
        {lesson && lesson.siblings.length > 0 && <p className="v2-meta" style={{ margin: "6px 0 0" }}>같은 Day의 다른 메일: {lesson.siblings.map((s, i) => <span key={s.id}>{i ? ", " : ""}<button type="button" className="v2-link-btn" onClick={() => open({ lesson: s.id })}>{s.relation === "supplement" ? "보강" : "원본"}</button></span>)}</p>}
        {entry && relatedLessons.length > 0 && <p className="v2-meta" style={{ margin: "6px 0 0" }}>같은 Day 수업: {relatedLessons.map((l, i) => <span key={l.id}>{i ? ", " : ""}<button type="button" className="v2-link-btn" onClick={() => open({ lesson: l.id })}>{l.relation === "supplement" ? "보강" : "수업"} {md(l.date)}</button></span>)}</p>}
      </header>

      {lesson && <>
        {detail.phase === "loading" && <p role="status" className="v2-meta">수업 원문을 불러오는 중…</p>}
        {detail.phase === "failed" && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>수업 원문을 불러오지 못했습니다. <Link href={`/library/${encodeURIComponent(lesson.id)}`}>자료 상세에서 열기</Link></p>}
        {detail.phase === "ready" && <>
          <Block tone="lesson" title="받은 수업 본문" empty="본문이 저장되지 않았습니다.">{[...pick("lesson")].map((s, i) => <Text key={i} heading={s.heading} text={s.text} />)}</Block>
          {pick("resources").length > 0 && <Block tone="lesson" title="참고자료">{pick("resources").map((s, i) => <Text key={i} heading={s.heading} text={s.text} />)}</Block>}
          <Block tone="quiz" title="퀴즈 문제" empty={parsed.structured ? "이 메일에서 퀴즈 구역을 찾지 못했습니다." : "구역을 나누지 못해 위 본문에 원문 그대로 있습니다."}>{pick("quiz").map((s, i) => <Text key={i} heading={s.heading} text={s.text} />)}</Block>
          <details className="v2-details v2-lam-answers">
            <summary><CheckCircle2 size={16} aria-hidden="true" />제공된 정답·해설 {pick("answers").length ? <span className="v2-meta v2-closed-hint">· 눌러서 보기</span> : <span className="v2-meta">· 메일에 없음</span>}</summary>
            {pick("answers").length ? pick("answers").map((s, i) => <Text key={i} heading={s.heading} text={s.text} />) : <p className="v2-meta" style={{ margin: 0 }}>메일에서 정답·해설 구역을 찾지 못했습니다. 만들어 넣지 않습니다.</p>}
          </details>
          <div className="v2-quick-row">
            <Link href={`/library/${encodeURIComponent(lesson.id)}`} className="v2-btn">자료 상세</Link>
            {detail.data?.original.url && <a href={detail.data.original.url} target="_blank" rel="noopener noreferrer" className="v2-btn"><ExternalLink size={15} aria-hidden="true" />원문</a>}
          </div>
        </>}
      </>}

      <Block tone="mine" title="내가 작성한 답안" empty="아직 이 수업에 대한 답안 기록이 없습니다.">{records.map(r => <div key={r.id} className="v2-lam-answer"><p className="v2-meta v2-num" style={{ margin: 0 }}>학습일 {md(r.studyDate)}</p><p className="v2-body" style={{ marginTop: 4 }}>{r.answer}</p></div>)}</Block>
      <Block tone="record" title="학습 기록" empty="이해도·점수·오답·복습 기록이 없습니다. 아래에서 남길 수 있습니다.">{records.map(r => <div key={r.id} className="v2-section" style={{ gap: 6 }}>
        <dl className="v2-lam-facts v2-num">
          <div><dt>학습일</dt><dd>{md(r.studyDate)}</dd></div>
          <div><dt>이해도</dt><dd>{r.understanding !== null ? `${r.understanding}/5` : "—"}</dd></div>
          <div><dt>점수</dt><dd>{r.quizScore !== null ? `${r.quizScore}/6` : "—"}</dd></div>
          <div><dt>시간</dt><dd>{r.studyMinutes !== null ? `${r.studyMinutes}분` : "—"}</dd></div>
          {r.reviewDate && <div><dt>복습</dt><dd>{md(r.reviewDate)}</dd></div>}
          {r.nextDepth && <div><dt>다음</dt><dd>{DEPTH[r.nextDepth] ?? r.nextDepth}</dd></div>}
        </dl>
        {r.keyMistake && <Text heading="오답·교정" text={r.keyMistake} />}
        {r.hardestPart && <Text heading="어려웠던 점" text={r.hardestPart} />}
        <LamInsightLinks lamId={r.id} />
      </div>)}</Block>
      <details className="v2-details v2-inline-panel">
        <summary>이 수업 학습 기록 남기기</summary>
        <p className="v2-meta" style={{ margin: 0 }}>{day !== null ? `학습 Day ${day}로 저장하면 이 수업과 연결됩니다.` : "학습 Day를 입력하면 같은 Day 수업과 연결됩니다."}</p>
        <LamJournalForm defaultDate={today()} defaultDay={day} defaultTopic={title} />
      </details>
    </section>
  );
}

const BLOCK_ICON = { lesson: BookOpen, quiz: HelpCircle, mine: PenLine, record: CalendarCheck2 } as const;
/** One visual identity per kind of content so 수업 / 퀴즈 / 정답 / 내 답안 / 기록 never blur together. */
function Block({ title, empty, tone, children }: { title: string; empty?: string; tone: keyof typeof BLOCK_ICON; children: ReactNode }) {
  const has = Array.isArray(children) ? children.length > 0 : Boolean(children);
  const Icon = BLOCK_ICON[tone];
  return <div className="v2-lam-block" data-tone={tone}><h3 className="v2-lam-block-h"><Icon size={16} aria-hidden="true" />{title}</h3>{has ? children : <p className="v2-meta" style={{ margin: 0 }}>{empty}</p>}</div>;
}

/** Where lessons come from right now. No Gmail contract is deployed, so nothing is described as collected automatically. */
function LessonSource({ read, lessons }: { read: { data: { items: LibraryItem[] } | null; error: number | null; loading: boolean; retry: () => void }; lessons: Lesson[] }) {
  if (read.error) return <div className="v2-alert v2-alert-danger" role="alert"><strong>수업 자료를 불러오지 못했습니다.</strong> 저장된 자료와 학습 기록은 그대로 있습니다. <button type="button" className="v2-link-btn" onClick={read.retry}>다시 시도</button></div>;
  if (!read.data) return <PrivateReadState read={read} />;
  const fromGmail = lessons.filter(l => l.sourceService === "gmail").length;
  return <details className="v2-details">
    <summary><span>수업 자료 출처</span><StatusBadge tone="unverified">Gmail 미연결</StatusBadge></summary>
    <p className="v2-meta" style={{ margin: 0 }}>{lessons.length === 0 ? "아직 저장된 수업 자료가 없습니다." : `저장된 수업 자료 ${lessons.length}건${fromGmail ? ` (Gmail 원문 연결 ${fromGmail}건)` : ""}.`} 사이트는 Gmail에서 수업 메일을 가져오지 않습니다. 홈 &lsquo;새로 도착 › 자료 직접 저장&rsquo;에서 종류를 학습지로 골라 메일 제목과 본문을 붙여 넣으면 수업·퀴즈·정답으로 나뉘어 보입니다.</p>
    <p className="v2-meta" style={{ margin: 0 }}>Notion &lsquo;Lam 학습 로그&rsquo;는 같은 항목 구조이며 2026-10-20 기준 0건입니다. 학습 기록의 원본은 이 사이트입니다.</p>
  </details>;
}

/**
 * Saved mail text shown safely: React text nodes only (no innerHTML), so scripts never run and no remote image loads.
 * A small subset of the mail's markdown is understood (tables, bold and emphasis stars, [text](https link) links, "###" headings
 * and bullets) so the lesson reads like the mail instead of showing raw symbols.
 */
function Text({ heading, text }: { heading: string | null; text: string }) {
  return <div className="v2-lam-text">{heading && <p className="v2-lam-text-h">{heading}</p>}<RichText text={text} /></div>;
}

function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      for (; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]); i += 1) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) continue; // separator row
        rows.push(lines[i].trim().slice(1, -1).split("|").map(cell => cell.trim()));
      }
      i -= 1;
      const [head, ...rest] = rows;
      out.push(<div key={`t${i}`} className="v2-lam-table-wrap"><table className="v2-lam-table"><thead><tr>{head.map((c, k) => <th key={k}><Inline text={c} /></th>)}</tr></thead><tbody>{rest.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const h = /^#{2,4}\s+(.+)$/.exec(line.trim());
    if (h) { out.push(<p key={i} className="v2-lam-text-h"><Inline text={h[1]} /></p>); continue; }
    const bullet = /^(\s*)[*-]\s+(.*)$/.exec(line);
    out.push(<p key={i} className="v2-lam-line" data-indent={line.match(/^\s*/)![0].length > 1 || undefined}>{bullet ? <>• <Inline text={bullet[2]} /></> : line.trim() ? <Inline text={line.trim()} /> : "\u00a0"}</p>);
  }
  return <div className="v2-lam-rich">{out}</div>;
}

function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;
  let last = 0; let m: RegExpExecArray | null; let k = 0;
  while ((m = pattern.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<a key={k++} href={m[2]} target="_blank" rel="noopener noreferrer nofollow">{m[1]}</a>);
    else parts.push(<strong key={k++}>{m[3] ?? m[4]}</strong>);
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

