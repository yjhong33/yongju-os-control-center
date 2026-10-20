"use client";
import type { HomeData, LibraryItem } from "./home-screen";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import AppShell from "./components/v2/app-shell";
import { StatusBadge, type BadgeTone } from "./components/v2/ui";
import { buildNowList, scheduleContext } from "./components/v2/home/focus.mjs";
import HomeWeeklyConcept from "./components/v2/weekly/home-weekly-concept";
import ProjectQuickActions from "./components/v2/project/project-quick-actions";
import { useProjects } from "./components/v2/project/project-store";
import HomeCalendar, { type HomeCalendarRead } from "./components/v2/calendar/home-calendar";
import HomeWeather from "./components/v2/weather/home-weather";
import HomeCapture from "./home-capture";
import LibraryCapture from "./components/v2/library/library-capture";
import { usePrivateRead } from "./components/v2/private-read";
import ClampTitle from "./components/v2/home/clamp-title";
import { addDays } from "@/lib/integrations/calendar.mjs";
import { currentKstWeekWindow, isWithinWindow, timestampMillis } from "@/lib/home/arrival-window.mjs";

const libraryKindLabels: Record<string, string> = { learning_sheet: "학습 자료", briefing: "브리핑", research: "리서치", other: "자료" };
const sourceLabels: Record<string, string> = { gmail: "Gmail", manual: "직접 저장", chatgpt: "ChatGPT", notion: "Notion" };
type NowItem = ReturnType<typeof buildNowList>[number];

function kstDateString(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
function formatKoreanDate(isoDate: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(new Date(`${isoDate}T12:00:00+09:00`));
}
const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const projectHref = (id: string) => `/projects?id=${encodeURIComponent(id)}`;

/**
 * Home (UX-01). Reading order on every width: 날짜·날씨·메모 → 이번 주 컨셉 → 오늘 일정 → 지금 할 일 → 프로젝트 다음 행동 → 새로 도착 → Lam 학습.
 * Desktop places 오늘 일정 and Lam 학습 in the right column without changing that DOM order.
 */
export default function HomeView({ life, lamEntries, library }: { life: HomeData["life"]; lamEntries: HomeData["lamEntries"]; library: LibraryItem[] }) {
  const today = kstDateString(new Date());
  const tomorrow = addDays(today, 1);
  const { items: execution } = useProjects();
  const calendar = usePrivateRead<NonNullable<HomeCalendarRead["data"]>>(`/api/calendar/events?from=${today}&to=${addDays(today, 1)}`) as HomeCalendarRead;
  // Clock for the schedule context line, refreshed each minute while the page is open.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNowMs(Date.now()), 60_000); return () => clearInterval(timer); }, []);
  const context = scheduleContext(calendar.data?.events ?? [], nowMs);

  const projects = life.projects.filter(project => !project.archivedAt).map(project => ({ ...project, pinned: execution[project.id]?.pinned ?? false }));
  const now = buildNowList({ projects: life.executionAvailable ? projects : projects.map(p => ({ ...p, execution: null })), goals: life.goals, lamEntries, todayIso: today }) as NowItem[];
  // One place per item: the top item is the focus card; other project actions stay in their project card (with its
  // badge and buttons) and only goals/reviews are listed under it, so nothing is counted or shown twice.
  const [focus] = now;
  const rest = now.slice(1).filter(item => item.kind !== "project");
  const urgency = new Map(now.filter(item => item.kind === "project").map((item, index) => [item.projectId, { item, index }]));
  const activeProjects = projects.filter(project => project.status === "active" && !project.archivedAt);
  const otherProjects = activeProjects.filter(project => project.id !== focus?.projectId)
    .sort((a, b) => (urgency.get(a.id)?.index ?? 99) - (urgency.get(b.id)?.index ?? 99) || Number(b.pinned) - Number(a.pinned));
  const heldProjects = projects.filter(project => project.status === "paused" && !project.archivedAt);

  // Counts behind the calendar link: goal dates and Lam reviews only — exactly what /calendar shows as app dates.
  const activeGoals = life.goals.filter(goal => goal.status === "active" && goal.targetDate);
  const dateCounts = ([
    ["지연", activeGoals.filter(goal => goal.targetDate! < today).length],
    ["오늘", activeGoals.filter(goal => goal.targetDate === today).length + lamEntries.filter(entry => entry.reviewDate === today).length],
    ["내일", activeGoals.filter(goal => goal.targetDate === tomorrow).length + lamEntries.filter(entry => entry.reviewDate === tomorrow).length],
  ] as Array<[string, number]>).filter(([, count]) => count > 0);

  const weekWindow = currentKstWeekWindow();
  const arrivedThisWeek = library.filter(item => isWithinWindow(item.arrivalAt ?? item.receivedOn, weekWindow)).sort((a, b) => (timestampMillis(b.arrivalAt ?? b.receivedOn) ?? 0) - (timestampMillis(a.arrivalAt ?? a.receivedOn) ?? 0));
  const learningNew = arrivedThisWeek.filter(item => item.kind === "learning_sheet");
  const otherNew = arrivedThisWeek.filter(item => item.kind !== "learning_sheet");
  const recentNotes = life.journal.filter(entry => isWithinWindow(entry.createdAt, weekWindow)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const reviews = lamEntries.filter(entry => entry.reviewDate && entry.reviewDate <= today).sort((a, b) => a.reviewDate!.localeCompare(b.reviewDate!));
  const latestLam = [...lamEntries].sort((a, b) => b.studyDate.localeCompare(a.studyDate) || b.createdAt.localeCompare(a.createdAt))[0];
  const isFirstRun = life.domains.length === 0 && life.goals.length === 0 && projects.length === 0 && life.journal.length === 0 && lamEntries.length === 0 && library.length === 0;

  return (
    <AppShell active="home" maxWidth={1160}>
      <header className="v2-home-head">
        <div className="v2-home-head-main">
          <h1 className="v2-h1 v2-home-date">{formatKoreanDate(today)}</h1>
          <HomeWeather />
        </div>
        <HomeCapture notes={life.journal.slice(0, 8)} today={today} available />
      </header>

      <HomeWeeklyConcept today={today} />

      <div className="v2-home-grid">
        <section className="v2-home-sec v2-home-schedule" aria-labelledby="agenda-h" id="agenda">
          <div className="v2-home-sec-head"><h2 id="agenda-h" className="v2-section-label">오늘 일정</h2><Link href={`/calendar?date=${today}&view=day`}>캘린더</Link></div>
          <HomeCalendar today={today} read={calendar} />
        </section>

        <div className="v2-home-main">
          <section className="v2-home-sec" aria-labelledby="now-h">
            <div className="v2-home-sec-head"><h2 id="now-h" className="v2-section-label">지금 할 일</h2>{now.length > 0 && <span className="v2-meta v2-num">{now.length}건</span>}</div>
            {context && <p className="v2-meta v2-now-context" data-kind={context.kind}>{context.text}</p>}
            {focus ? <FocusCard item={focus} /> : (
              <div className="v2-empty v2-empty-actions">
                <strong>지금 할 일이 없습니다</strong>
                <span>프로젝트의 다음 행동이나 목표 날짜를 정하면 이곳에 나타납니다.</span>
                <span className="v2-quick-row">
                  <Link href="/projects?new=1" className="v2-btn v2-btn-primary"><Plus size={16} aria-hidden="true" />프로젝트 추가</Link>
                  <Link href="/settings?new=goal#goals" className="v2-btn">목표 날짜 정하기</Link>
                </span>
              </div>
            )}
            {rest.length > 0 && <div className="v2-list">{rest.slice(0, 2).map(item => <NowRow key={item.id} item={item} />)}</div>}
            {rest.length > 2 && <details className="v2-details"><summary>나머지 {rest.length - 2}건</summary><div className="v2-list">{rest.slice(2).map(item => <NowRow key={item.id} item={item} />)}</div></details>}
            {dateCounts.length > 0 && <Link href={`/calendar?date=${today}&view=week`} className="v2-text-link v2-now-dates">이번 주 목표·복습 날짜 보기 · {dateCounts.map(([label, count]) => `${label} ${count}`).join(" · ")} ›</Link>}
          </section>

          <section className="v2-home-sec" aria-labelledby="pj-h">
            <div className="v2-home-sec-head"><h2 id="pj-h" className="v2-section-label">프로젝트 다음 행동</h2><Link href="/projects">전체</Link></div>
            {!life.executionAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>프로젝트 실행 요약을 불러오지 못했습니다. 저장된 프로젝트는 그대로 있습니다.</p>}
            {activeProjects.length === 0 ? (
              <div className="v2-empty v2-empty-actions"><strong>진행 중인 프로젝트가 없습니다</strong><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary"><Plus size={16} aria-hidden="true" />프로젝트 추가</Link></span></div>
            ) : otherProjects.length === 0 ? (
              <p className="v2-meta" style={{ margin: 0 }}>진행 중인 프로젝트는 위 &lsquo;지금 할 일&rsquo;의 프로젝트 하나뿐입니다.</p>
            ) : (
              <div className="v2-list">{otherProjects.slice(0, 4).map(project => {
                const step = project.execution?.nextStepTitle ?? null;
                const action = step ?? project.nextAction ?? null;
                const due = step && project.execution?.nextStepDueOn ? `기한 ${shortDate(project.execution.nextStepDueOn)}` : action && project.plannedOn ? `${shortDate(project.plannedOn)} 예정` : null;
                const flag = urgency.get(project.id)?.item;
                return <article key={project.id} className="v2-pj-card" data-project-row={project.id}>
                  <div className="v2-pj-top"><Link href={projectHref(project.id)} className="v2-pj-name">{project.title}</Link>{flag && <StatusBadge tone={flag.tone as BadgeTone}>{flag.badge}</StatusBadge>}{due && <span className="v2-meta v2-num v2-pj-due">{due}</span>}</div>
                  {action && <ClampTitle text={action} className="v2-pj-action" />}
                  <ProjectQuickActions projectId={project.id} hasStep={Boolean(step)} actionTitle={action} />
                </article>;
              })}</div>
            )}
            {otherProjects.length > 4 && <Link href="/projects" className="v2-text-link">진행 중 {otherProjects.length - 4}개 더 보기 ›</Link>}
            {heldProjects.length > 0 && <Link href="/projects" className="v2-meta v2-text-link">대기 중 {heldProjects.length}개</Link>}
          </section>

          <section className="v2-home-sec" aria-labelledby="new-h">
            <div className="v2-home-sec-head"><h2 id="new-h" className="v2-section-label">이번 주 도착</h2><Link href="/archive">보관함</Link></div>
            {learningNew.length + otherNew.length + recentNotes.length === 0 ? <p className="v2-empty">이번 주 도착한 학습 자료·자료·메모가 없습니다.</p> : <div className="v2-list">
              <ArrivalGroup label="학습 자료" items={learningNew} />
              <ArrivalGroup label="자료" items={otherNew} />
              {recentNotes.length > 0 && <div className="v2-arrival-group"><p className="v2-arrival-label">새 메모 <span className="v2-num">{recentNotes.length}</span></p>{recentNotes.map(note => <Link key={note.id} href="/settings#records" className="v2-row"><span className="v2-row-main"><span className="v2-row-title">{note.title}</span><span className="v2-meta v2-num v2-arrival-snippet">저장 {formatArrival(note.createdAt)} · 작성일 {shortDate(note.occurredAt)}{note.body ? ` · ${note.body.slice(0, 80)}` : ""}</span></span><ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" /></Link>)}</div>}
            </div>}
            <LibraryCapture />
          </section>
        </div>

        <section className="v2-home-sec v2-home-lam" aria-labelledby="learn-h">
          <div className="v2-home-sec-head"><h2 id="learn-h" className="v2-section-label">Lam 학습</h2><Link href="/projects?module=lam">학습 기록</Link></div>
          <div className="v2-list">
            {reviews.length > 0 ? reviews.slice(0, 2).map(entry => <Link key={entry.id} href={`/projects?module=lam&entry=${encodeURIComponent(entry.id)}`} className="v2-row"><StatusBadge tone="learn">복습</StatusBadge><span className="v2-row-main"><span className="v2-row-title">{entry.topic}</span><span className="v2-meta v2-num">{entry.dayNumber ? `Day ${entry.dayNumber} · ` : ""}복습 예정 {shortDate(entry.reviewDate!)}</span></span><ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" /></Link>)
              : <p className="v2-meta v2-list-note">오늘 복습할 기록이 없습니다.</p>}
            {latestLam ? <Link href={`/projects?module=lam&entry=${encodeURIComponent(latestLam.id)}`} className="v2-row"><span className="v2-row-main"><span className="v2-meta">최근 학습 기록</span><span className="v2-row-title">{latestLam.dayNumber ? `Day ${latestLam.dayNumber} · ` : ""}{latestLam.topic}</span><span className="v2-meta v2-num">학습일 {shortDate(latestLam.studyDate)}</span></span><ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" /></Link>
              : <p className="v2-meta v2-list-note">아직 학습 기록이 없습니다. <Link href="/projects?module=lam#new-entry">첫 기록 남기기</Link></p>}
          </div>
          {reviews.length > 2 && <Link href="/projects?module=lam" className="v2-text-link">복습 {reviews.length - 2}건 더 보기 ›</Link>}
          {learningNew.length > 0 && <p className="v2-meta" style={{ margin: 0 }}>이번 주 수신한 학습 자료 {learningNew.length}건은 위 목록에서 볼 수 있습니다.</p>}
        </section>
      </div>

      {isFirstRun && <section className="v2-panel"><h2 className="v2-h2">처음이시군요</h2><p className="v2-body">프로젝트나 목표를 하나 만들거나 메모로 오늘의 기록을 남겨 보세요.</p><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary">프로젝트 추가</Link><Link href="/settings?new=goal#goals" className="v2-btn">목표 만들기</Link></span></section>}
    </AppShell>
  );
}

function FocusCard({ item }: { item: NowItem }) {
  return (
    <article className="v2-focus">
      <div className="v2-focus-tags"><StatusBadge tone={item.tone as BadgeTone}>{item.badge}</StatusBadge>{item.kind === "project" ? <Link href={item.href} className="v2-focus-context">{item.context}</Link> : <span className="v2-focus-context">{item.context}</span>}</div>
      <ClampTitle text={item.title} className="v2-focus-title" />
      <p className="v2-meta" style={{ margin: 0 }}>선정 이유: {item.reason}</p>
      {item.kind === "project" && item.projectId
        ? <ProjectQuickActions projectId={item.projectId} hasStep={Boolean(item.hasStep)} actionTitle={item.title} />
        : <div className="v2-quick-row"><Link href={item.href} className="v2-btn v2-btn-primary">{item.kind === "lam_review" ? "복습하기" : "목표 열기"}</Link></div>}
    </article>
  );
}

function NowRow({ item }: { item: NowItem }) {
  return <Link href={item.href} className="v2-row">
    <StatusBadge tone={item.tone as BadgeTone}>{item.badge}</StatusBadge>
    <span className="v2-row-main"><span className="v2-row-title">{item.title}</span><span className="v2-meta">{item.context} · {item.reason}</span></span>
    <ChevronRight size={16} aria-hidden="true" className="v2-row-chevron" />
  </Link>;
}

function ArrivalGroup({ label, items }: { label: string; items: LibraryItem[] }) {
  if (!items.length) return null;
  return <div className="v2-arrival-group">
    <p className="v2-arrival-label">{label} <span className="v2-num">{items.length}</span></p>
    {items.slice(0, 3).map(item => <div key={item.id} className="v2-row v2-arrival">
      <span className="v2-dot" aria-hidden="true" />
      <Link href={`/library/${encodeURIComponent(item.id)}`} className="v2-row-main v2-arrival-main">
        <span className="v2-row-title">{item.title}</span>
        <span className="v2-meta v2-num">{libraryKindLabels[item.kind] ?? "자료"} · {sourceLabels[item.sourceService ?? ""] ?? "직접 저장"} · {item.sourceService === "gmail" ? "수신" : "저장"} {formatArrival(item.arrivalAt ?? item.receivedOn)}</span>
        {item.snippet && <span className="v2-meta v2-arrival-snippet">{item.snippet}</span>}
      </Link>
      {item.sourceRef && /^https?:\/\//.test(item.sourceRef) && <a href={item.sourceRef} target="_blank" rel="noopener noreferrer" className="v2-btn v2-btn-ghost v2-arrival-src" aria-label={`${item.title} 원문 열기`}>원문</a>}
    </div>)}
    {items.length > 3 && <Link href="/archive" className="v2-meta v2-text-link">{label} {items.length - 3}건 더 보기</Link>}
  </div>;
}

function formatArrival(value: string | number | null | undefined) {
  const at = timestampMillis(value);
  return at === null ? "시각 미확인" : new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));
}
