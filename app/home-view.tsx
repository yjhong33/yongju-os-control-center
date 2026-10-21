"use client";
import type { HomeData, LibraryItem } from "./home-screen";
import Link from "next/link";
import { Plus } from "lucide-react";
import AppShell from "./components/v2/app-shell";
import { buildNowList } from "./components/v2/home/focus.mjs";
import HomeWeeklyConcept from "./components/v2/weekly/home-weekly-concept";
import HomeProjectCard from "./components/v2/project/project-quick-actions";
import { useProjects } from "./components/v2/project/project-store";
import { useState } from "react";
import { HomeSchedule, type HomeCalendarRead } from "./components/v2/calendar/home-calendar";
import HomeWeather from "./components/v2/weather/home-weather";
import HomeCapture from "./home-capture";
import LibraryCapture from "./components/v2/library/library-capture";
import { usePrivateRead } from "./components/v2/private-read";
import { addDays } from "@/lib/integrations/calendar.mjs";
import { currentKstWeekWindow, isWithinWindow, timestampMillis } from "@/lib/home/arrival-window.mjs";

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
type Arrival = { key: string; title: string; href: string; meta: string; on: string | number; timeLabel: string; unread: boolean; original: string | null };

/**
 * Home (UX-09). Reading order on every width: 날짜·날씨·메모 → 이번 주 컨셉 → 오늘 일정 → 필수 확인 → 프로젝트 다음 행동.
 * 필수 확인 (was 이번 주 도착, same rule: actual arrival this week, Asia/Seoul) moved up so its heading and first items are on
 * the first mobile screen; it shows 3 and expands in place.
 * The separate "지금 할 일" and "Lam 리터치" sections are gone from home (to-dos stay in their projects, learning in the Lam
 * project); no data or feature behind them is removed. Desktop puts 오늘 일정 in the right column without changing DOM order.
 */
export default function HomeView({ life, lamEntries, library }: { life: HomeData["life"]; lamEntries: HomeData["lamEntries"]; library: LibraryItem[] }) {
  const today = kstDateString(new Date());
  const { items: execution } = useProjects();
  const calendar = usePrivateRead<NonNullable<HomeCalendarRead["data"]>>(`/api/calendar/events?from=${today}&to=${addDays(today, 1)}`) as HomeCalendarRead;

  const projects = life.projects.filter(project => !project.archivedAt).map(project => ({ ...project, pinned: execution[project.id]?.pinned ?? false }));
  // Urgency (overdue / due today / planned today) orders the cards; it is no longer shown as a separate to-do list.
  const now = buildNowList({ projects: life.executionAvailable ? projects : projects.map(p => ({ ...p, execution: null })), goals: [], lamEntries: [], todayIso: today }) as NowItem[];
  const urgency = new Map(now.filter(item => item.kind === "project").map((item, index) => [item.projectId, index]));
  // 홈에 고정 = listed first. Then the most urgent next action, then the rest in their saved order.
  const activeProjects = projects.filter(project => project.status === "active")
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (urgency.get(a.id) ?? 99) - (urgency.get(b.id) ?? 99));
  const heldProjects = projects.filter(project => project.status === "paused");

  const weekWindow = currentKstWeekWindow();
  const arrivedThisWeek = library.filter(item => isWithinWindow(item.arrivalAt ?? item.receivedOn, weekWindow)).sort((a, b) => (timestampMillis(b.arrivalAt ?? b.receivedOn) ?? 0) - (timestampMillis(a.arrivalAt ?? a.receivedOn) ?? 0));
  const arrivals: Arrival[] = [
    ...arrivedThisWeek.map(item => ({ key: `l-${item.id}`, title: item.title, href: `/library/${encodeURIComponent(item.id)}`, on: item.arrivalAt ?? item.receivedOn, timeLabel: item.sourceService === "gmail" ? "수신" : "받음", unread: !item.readAt, original: item.sourceRef && /^https?:\/\//.test(item.sourceRef) ? item.sourceRef : null,
      meta: [item.kind === "learning_sheet" ? "학습 자료" : null, sourceLabels[item.sourceService ?? ""] ?? "직접 저장"].filter(Boolean).join(" · ") })),
    ...life.journal.filter(entry => entry.createdAt && isWithinWindow(entry.createdAt, weekWindow)).map(entry => ({ key: `j-${entry.id}`, title: entry.title, href: "/settings#records", on: entry.createdAt!, timeLabel: "저장", unread: false, original: null, meta: "내 메모" })),
  ].sort((a, b) => (timestampMillis(b.on) ?? 0) - (timestampMillis(a.on) ?? 0));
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
        <HomeSchedule today={today} read={calendar} />

        <div className="v2-home-main">
          <MustCheck arrivals={arrivals} />
          <section className="v2-home-sec" aria-labelledby="pj-h">
            <div className="v2-home-sec-head"><h2 id="pj-h" className="v2-section-label">프로젝트 다음 행동</h2><Link href="/projects">전체</Link></div>
            {!life.executionAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>프로젝트 실행 요약을 불러오지 못했습니다. 저장된 프로젝트는 그대로 있습니다.</p>}
            {activeProjects.length === 0 ? (
              <div className="v2-empty v2-empty-actions"><strong>진행 중인 프로젝트가 없습니다</strong><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary"><Plus size={16} aria-hidden="true" />프로젝트 추가</Link></span></div>
            ) : (
              <div className="v2-list">{activeProjects.slice(0, 5).map(project => {
                // Card = project · its real next to-do · a short date only when it exists · one small action.
                const step = project.execution?.nextStepTitle ?? null;
                const action = step ?? project.nextAction ?? null;
                const dueOn = step ? project.execution?.nextStepDueOn ?? null : null;
                const due = dueOn ? `${dueOn < today ? "기한 지남 " : "기한 "}${shortDate(dueOn)}` : action && project.plannedOn ? `${shortDate(project.plannedOn)} 예정` : null;
                return <HomeProjectCard key={project.id} projectId={project.id} name={project.title} href={projectHref(project.id)} hasStep={Boolean(step)} actionTitle={action} due={due} overdue={Boolean(dueOn && dueOn < today)} />;
              })}</div>
            )}
            {activeProjects.length > 5 && <Link href="/projects" className="v2-text-link">진행 중 {activeProjects.length - 5}개 더 보기 ›</Link>}
            {heldProjects.length > 0 && <Link href="/projects" className="v2-meta v2-text-link">대기 중 {heldProjects.length}개</Link>}
          </section>
          <LibraryCapture />

        </div>
      </div>

      {isFirstRun && <section className="v2-panel"><h2 className="v2-h2">처음이시군요</h2><p className="v2-body">프로젝트를 하나 만들거나 메모로 오늘의 기록을 남겨 보세요.</p><span className="v2-quick-row"><Link href="/projects?new=1" className="v2-btn v2-btn-primary">프로젝트 추가</Link></span></section>}
    </AppShell>
  );
}

const MUST_FIRST = 3;
/** 필수 확인: mail·materials that actually arrived this week and memos created this week. Unread first is not inferred; newest first. */
function MustCheck({ arrivals }: { arrivals: Arrival[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? arrivals : arrivals.slice(0, MUST_FIRST);
  const unread = arrivals.filter(item => item.unread).length;
  return <section className="v2-home-sec" aria-labelledby="new-h">
    <div className="v2-home-sec-head"><h2 id="new-h" className="v2-section-label">필수 확인{arrivals.length > 0 && <span className="v2-meta v2-num v2-sec-count"> {unread > 0 ? `안 읽음 ${unread} · ` : ""}{arrivals.length}건</span>}</h2><Link href="/archive">보관함</Link></div>
    {arrivals.length === 0 ? <p className="v2-empty">이번 주에 새로 확인할 메일·자료·메모가 없습니다.</p> : <div className="v2-list" id="must-list">
      {shown.map(item => <div key={item.key} className="v2-row v2-arrival">
        <span className="v2-dot" aria-hidden="true" data-read={item.unread ? undefined : "1"} />
        <Link href={item.href} className="v2-row-main v2-arrival-main">
          <span className="v2-row-title v2-clamp-2">{item.unread && <span className="v2-sr-only">안 읽음 · </span>}{item.title}</span>
          <span className="v2-meta v2-num">{item.meta} · {item.timeLabel} {formatArrival(item.on)}</span>
        </Link>
        {item.original && <a href={item.original} target="_blank" rel="noopener noreferrer" className="v2-btn v2-btn-ghost v2-arrival-src" aria-label={`${item.title} 원문 열기`}>원문</a>}
      </div>)}
    </div>}
    {arrivals.length > MUST_FIRST && <button type="button" className="v2-link-btn v2-more-toggle" aria-expanded={all} aria-controls="must-list" onClick={() => setAll(v => !v)}>{all ? "접기" : `${arrivals.length - MUST_FIRST}건 더 보기`}</button>}
  </section>;
}

function formatArrival(value: string | number | null | undefined) {
  const at = timestampMillis(value);
  return at === null ? "시각 미확인" : new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));
}
