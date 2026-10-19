"use client";
import type { HomeData } from "./home-screen";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { buildDailyBriefing } from "@/lib/home/daily-briefing.mjs";
import { ROADMAP_ITEMS, groupRoadmapByPeriod } from "@/lib/roadmap/roadmap.mjs";
import AppShell from "./components/v2/app-shell";
import { StatusBadge, type BadgeTone } from "./components/v2/ui";
import { buildFocusCandidates } from "./components/v2/home/focus.mjs";
import { weekRangeLabel, weekStartOf } from "@/lib/integrations/weekly-concept.mjs";
import ProjectQuickActions from "./components/v2/project/project-quick-actions";
import HomeCalendar from "./components/v2/calendar/home-calendar";
import HomeWeather from "./components/v2/weather/home-weather";
import HomeCapture from "./home-capture";
import HomeBriefing from "./home-briefing";
import LibraryCapture from "./components/v2/library/library-capture";



const roadmapStatusLabels = { in_progress: "진행 중", planned: "예정", done: "완료" } as const;
const libraryKindLabels: Record<string, string> = { learning_sheet: "학습지", briefing: "브리핑", research: "리서치", other: "자료" };

function kstDateString(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function formatKoreanDate(isoDate: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(new Date(`${isoDate}T12:00:00+09:00`));
}

export default function HomeView({ life, lamEntries, library }: { life: HomeData["life"]; lamEntries: HomeData["lamEntries"]; library: Array<{id:string;kind:string;title:string;receivedOn:string;readAt:string|null}> }) {
  const today = kstDateString(new Date());
  const storageAvailable = true;
  const libraryAvailable = true;
  const briefing = buildDailyBriefing({ goals: life.goals, journal: life.journal, lamEntries, todayIso: today });
  const roadmapGroups = groupRoadmapByPeriod(ROADMAP_ITEMS);
  const overdue = life.goals.filter(goal => goal.status === "active" && goal.targetDate && goal.targetDate < today).map(goal => ({ type: "goal", id: `goal-${goal.id}`, title: goal.title, detail: `목표 날짜 · ${goal.targetDate}`, href: "/life#goals" }));
  const arrivals = library.filter(item => !item.readAt).sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));
  const learningSheets = library.filter(item => item.kind === "learning_sheet" && !item.readAt).length;
  const agenda = briefing.today.filter(item => item.type === "goal" || item.type === "lam_review");
  const lamReviewDue = lamEntries.filter(entry => entry.reviewDate && entry.reviewDate <= today).length;
  const isFirstRun = storageAvailable && life.domains.length === 0 && life.goals.length === 0 && life.projects.length === 0 && life.journal.length === 0 && lamEntries.length === 0 && library.length === 0;
  const candidates = buildFocusCandidates({ goals: life.goals, lamEntries, todayIso: today });
  const focus = candidates[0];
  const nextUp = candidates.slice(1, 3);
  const activeProjects = life.projects.filter(project => project.status === "active" && !project.archivedAt);
  const heldProjects = life.projects.filter(project => project.status === "paused" && !project.archivedAt);
  const dueCount = overdue.length + briefing.today.length + briefing.tomorrow.length;

  return (
    <AppShell active="home" maxWidth={1160}>
      <header className="v2-page-head">
        <div>
          <h1 className="v2-h1 v2-home-date">{formatKoreanDate(today)}</h1>
          <HomeWeather />
        </div>
        <div className="v2-head-actions">
          <Link href="/search" className="v2-input v2-home-search"><Search size={16} aria-hidden="true" /><span>일정·자료·기록 검색</span></Link>
          <HomeCapture notes={life.journal.slice(0, 8)} today={today} available={storageAvailable} />
        </div>
      </header>

      {!storageAvailable && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>저장소를 불러오지 못했습니다. 기존 기록은 보존됩니다. 새로고침해 다시 시도해 주세요.</p>}

      <Link href="/weekly" className="v2-panel v2-weekly-card" aria-label="이번 주 컨셉 열기">
        <span className="v2-section-label">이번 주 컨셉 · {weekRangeLabel(weekStartOf(today))}</span>
        <span className="v2-meta">이번 주 컨셉을 적고 지난 주를 다시 봅니다 ›</span>
      </Link>

      <div className="v2-grid v2-grid-8-4 v2-interleave">
        <div className="v2-stack">
          <section className="v2-section v2-o1" aria-labelledby="now-h">
            <h2 id="now-h" className="v2-section-label">지금 할 일</h2>
            {focus ? (
              <div className="v2-focus">
                <div className="v2-focus-tags"><StatusBadge tone={focus.tone as BadgeTone}>{focus.badge}</StatusBadge><span className="v2-meta" style={{ color: "var(--v2-primary)", fontWeight: 500 }}>{focus.source}</span></div>
                <p className="v2-focus-title">{focus.title}</p>
                <p className="v2-meta" style={{ margin: 0 }}>{focus.detail} · 선정: {focus.reason}</p>
                <div className="v2-form-actions">
                  <Link href={focus.href} className="v2-btn v2-btn-primary">열기</Link>
                  <span className="v2-meta">목표·복습 항목은 원래 위치에서 바꿉니다. 프로젝트의 완료·내일로·고정은 아래 &ldquo;프로젝트 다음 행동&rdquo;에서 할 수 있습니다.</span>
                </div>
              </div>
            ) : (
              <p className="v2-empty"><strong>지금 할 일 후보가 없습니다</strong>실행할 일이 떠오르면 <Link href="/life#projects">첫 프로젝트 만들기</Link>를 선택하거나 <Link href="/life#goals">목표 날짜 정하기</Link>로 시작하세요.</p>
            )}
            {nextUp.length > 0 && <div>
              <p className="v2-section-label" style={{ margin: "6px 0 0" }}>다음 순서</p>
              {nextUp.map(item => <Link key={item.id} href={item.href} className="v2-row">
                <StatusBadge tone={item.tone as BadgeTone}>{item.badge}</StatusBadge>
                <span className="v2-row-main"><span className="v2-text" style={{ display: "block" }}>{item.title}</span><span className="v2-meta">{item.source} · {item.detail}</span></span>
                <ChevronRight size={16} aria-hidden="true" color="#5B6966" />
              </Link>)}
            </div>}
            <details className="v2-details">
              <summary>날짜별 전체 보기 · 지연·오늘·내일 {dueCount}건</summary>
              <HomeBriefing overdue={overdue} today={briefing.today} tomorrow={briefing.tomorrow} />
            </details>
          </section>

          <section className="v2-section v2-o3" aria-labelledby="new-h">
            <div className="v2-section-head"><h2 id="new-h" className="v2-section-label">새로 도착 <span className="v2-num" style={{ color: "var(--v2-primary)" }}>{libraryAvailable ? arrivals.length : "—"}</span></h2><span className="v2-meta">아직 읽지 않은 자료함 항목</span></div>
            {!libraryAvailable ? <p className="v2-alert v2-alert-danger" style={{ margin: 0 }}>자료 저장소를 불러오지 못했습니다. 저장된 자료는 그대로 있습니다.</p>
              : arrivals.length === 0 ? <p className="v2-empty">새로 도착한 자료가 없습니다.</p>
              : <div className="v2-panel" style={{ padding: "4px 16px", gap: 0 }}>{arrivals.slice(0, 4).map(item => <Link key={item.id} href={`/library/${encodeURIComponent(item.id)}`} className="v2-row">
                <span className="v2-dot" aria-hidden="true" />
                <span className="v2-row-main"><span className="v2-text" style={{ display: "block", fontWeight: 500 }}>{item.title}</span><span className="v2-meta v2-num">{libraryKindLabels[item.kind] ?? "자료"} · 자료함(직접 저장) · {item.receivedOn} · {item.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</span></span>
                <span className="v2-meta">안 읽음</span>
              </Link>)}</div>}
            <LibraryCapture />
          </section>
        </div>

        <aside className="v2-stack">
          <section className="v2-section v2-o2" id="agenda" aria-labelledby="agenda-h">
            <div className="v2-section-head"><h2 id="agenda-h" className="v2-section-label">오늘 일정</h2><Link href="/calendar">전체 일정</Link></div>
            <HomeCalendar today={today} />
            {agenda.length ? <ol className="v2-agenda">{agenda.slice(0, 3).map(item => <li key={item.id}><Link href={item.href} className="v2-agenda-item"><span className="v2-meta" style={{ flex: "0 0 40px", fontWeight: 700 }}>종일</span><span className="v2-row-main"><span className="v2-text" style={{ display: "block", fontSize: 14, fontWeight: 500 }}>{item.title}</span><span className="v2-meta">{item.type === "lam_review" ? "Lam 복습" : "목표 날짜"} · 앱에 저장된 날짜</span></span></Link></li>)}</ol>
              : <p className="v2-empty">오늘 날짜로 저장된 목표·복습 일정이 없습니다.</p>}
            {agenda.length > 3 && <p className="v2-meta" style={{ margin: 0 }}>외 {agenda.length - 3}건은 날짜별 전체 보기에서 확인</p>}
          </section>

          <section className="v2-section v2-o4" aria-labelledby="pj-h">
            <div className="v2-section-head"><h2 id="pj-h" className="v2-section-label">프로젝트 다음 행동</h2><Link href="/life#projects">전체</Link></div>
            {activeProjects.length ? <div>{activeProjects.slice(0, 3).map(project => <div key={project.id} data-project-row={project.id}><Link href="/life#projects" className="v2-row" style={{ alignItems: "flex-start" }}>
              <span className="v2-dot" aria-hidden="true" style={{ marginTop: 7 }} />
              <span className="v2-row-main"><span className="v2-text" style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{project.title}</span>{project.provenance === "unknown" && <span className="v2-meta">출처 미확인 · 보존 중</span>}<span className="v2-meta">{life.goals.find(goal => goal.id === project.goalId)?.title ?? "목표 미연결"} · {life.executionAvailable ? (project.execution?.nextStepTitle ?? project.nextAction ?? "다음 행동 없음") : "프로젝트 실행 요약을 불러올 수 없습니다"}</span>
                {life.executionAvailable && project.execution && <span className="v2-meta">{project.execution.nextStepDueOn ? `다음 단계 기한 ${project.execution.nextStepDueOn} · ` : ""}지연 {project.execution.overdueCount} · 막힘 {project.execution.blockedCount} · 완료 {project.execution.doneCount}/{project.execution.doneCount + project.execution.openCount}{project.execution.lastActivityAt ? ` · 최근 활동 ${project.execution.lastActivityAt.slice(0, 10)}` : ""}</span>}
              </span>
            </Link><ProjectQuickActions projectId={project.id} /></div>)}</div> : <p className="v2-empty">진행 중인 프로젝트가 없습니다. <Link href="/life#projects">프로젝트 만들기</Link></p>}
            {heldProjects.length > 0 && <Link href="/life#projects" className="v2-meta" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>대기 {heldProjects.length}개 ({heldProjects.slice(0, 2).map(project => project.title).join(", ")})</Link>}
          </section>

          <section className="v2-section v2-o5" aria-labelledby="learn-h">
            <div className="v2-section-head"><h2 id="learn-h" className="v2-section-label">학습</h2><Link href="/lam-journal">Lam 학습일지</Link></div>
            <div className="v2-metrics" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <div className="v2-metric"><b>{lamReviewDue}</b><span className="v2-meta">복습 대기</span></div>
              <div className="v2-metric"><b>{libraryAvailable ? learningSheets : "—"}</b><span className="v2-meta">안 읽은 학습지</span></div>
            </div>
          </section>
        </aside>
      </div>

      {isFirstRun && <section className="v2-panel"><h2 className="v2-h2">처음이시군요 — 이렇게 시작해 보세요</h2><p className="v2-body">목표를 하나 만들거나 메모 남기기로 오늘의 기록을 남겨 보세요.</p><Link href="/life#goals">첫 목표 만들기</Link></section>}

      <details className="v2-details v2-panel" id="connections">
        <summary>연결·설정과 기존 기능</summary>
        <div className="v2-body" style={{ whiteSpace: "normal" }}>
          <p style={{ margin: "0 0 4px" }}><Link href="/settings">Notion 연결·저장 상태 확인</Link> · 확인된 연결과 수동 적용 제한은 설정에 표시됩니다. 자동 동기화는 하지 않습니다.</p>
          <p style={{ margin: "0 0 4px" }}>Gmail은 연결되지 않았습니다. 날씨·Google Calendar 연결 권한과 상태는 설정에서 확인합니다.</p>
          <p style={{ margin: "0 0 12px" }}><Link href="/workroom">이전 AI 요청(읽기 전용)</Link> · <Link href="/archive">메모 보관함</Link> · <Link href="/lam-journal">Lam 학습일지</Link></p>
          <h3 className="v2-section-label" style={{ margin: "0 0 4px" }}>YONGJU OS 다음 개선 로드맵</h3>
          {roadmapGroups.map(group => <div key={group.period}><p className="v2-meta" style={{ margin: "6px 0 2px", fontWeight: 700 }}>{group.period}</p>{group.items.map(item => <p key={item.id} style={{ margin: 0 }}>{item.title} · {roadmapStatusLabels[item.status as keyof typeof roadmapStatusLabels]}</p>)}</div>)}
        </div>
      </details>
    </AppShell>
  );
}
