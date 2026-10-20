"use client";
import Link from "next/link";
import { useState } from "react";
import { Archive, Download, FlaskConical, History, Plus, X } from "lucide-react";
import AppShell from "@/app/components/v2/app-shell";
import NotionSettingsLive from "@/app/components/v2/settings/notion-settings-live";
import WeatherSettings from "@/app/components/v2/weather/weather-settings";
import CalendarSettings from "@/app/components/v2/calendar/calendar-settings";
import ThemeSetting from "@/app/components/v2/settings/theme-setting";
import NotesPanel from "@/app/components/notes-panel";
import { CreateForm, DomainRow, Empty, Field, GoalRow, SelectField, type Domain, type Goal } from "@/app/components/v2/life/life-forms";
import { StatusBadge } from "@/app/components/v2/ui";
import { buildNotionSettingsModel } from "@/lib/integrations/notion-settings.mjs";
import { ROADMAP_ITEMS, groupRoadmapByPeriod } from "@/lib/roadmap/roadmap.mjs";
import type { NotionSettingsModel } from "@/app/components/v2/settings/notion-settings-view";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";

const initialModel = buildNotionSettingsModel({ configured: false, observed: null }) as NotionSettingsModel;
const roadmapStatusLabels = { in_progress: "진행 중", planned: "예정", done: "완료" } as const;
type LifeRead = { life: { domains: Domain[]; goals: Goal[]; journal: Array<{ id: string; occurredAt: string; title: string; body: string }> } };
const SECTIONS = [["display", "화면"], ["connections", "연결"], ["records", "기록 관리"], ["more", "추가 관리"]] as const;

/**
 * 설정 (UX-02), grouped by purpose: 화면 · 연결 · 기록 관리 · 추가 관리. Normal states stay short; details open on demand.
 * 미연결·오류·읽기 전용 are always shown as badges/alerts, never folded away.
 */
export default function SettingsScreen() {
  const projects = usePrivateRead<{ items: Array<{ id: string; title: string; status: string }> }>("/api/projects");
  const life = usePrivateRead<LifeRead>("/api/life?view=life");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  return <AppShell active="settings" maxWidth={960}>
    <header className="v2-page-head"><h1 className="v2-h1">설정</h1></header>
    <nav className="v2-chips" aria-label="설정 영역">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="v2-chip">{label}</a>)}</nav>

    <section id="display" className="v2-settings-section" aria-labelledby="display-h">
      <h2 id="display-h" className="v2-settings-section-title">화면</h2>
      <div className="v2-panel"><p className="v2-section-label">테마</p><ThemeSetting /><p className="v2-meta" style={{ margin: 0 }}>이 브라우저에 저장됩니다. 다른 기기에는 따로 선택하세요.</p></div>
    </section>

    <section id="connections" className="v2-settings-section" aria-labelledby="connections-h">
      <h2 id="connections-h" className="v2-settings-section-title">연결</h2>
      <CalendarSettings todayIso={today} />
      <section className="v2-panel" aria-labelledby="gmail-h">
        <div className="v2-settings-card-head"><h3 id="gmail-h" className="v2-h2">Gmail</h3><StatusBadge tone="unverified">사이트 미연결</StatusBadge></div>
        <p className="v2-meta" style={{ margin: 0 }}>이 사이트는 Gmail을 읽지 않습니다. ChatGPT·Claude의 Gmail 연결은 이 사이트에서 쓸 수 없습니다.</p>
        <details className="v2-details">
          <summary>연결하려면</summary>
          <p className="v2-meta" style={{ margin: 0 }}>Lam 수업 메일과 온보딩 메일을 가져오려면 서버 구현과 사용자의 Google 동의(메일 읽기 전용 권한)가 필요합니다. 메일 발송·삭제·라벨 변경·읽음 처리는 하지 않도록 설계합니다. 그 전까지는 &lsquo;자료 직접 저장&rsquo;으로 수업 원문을 남길 수 있습니다.</p>
        </details>
      </section>
      <NotionCard projects={projects} />
      <WeatherSettings />
    </section>

    <section id="records" className="v2-settings-section" aria-labelledby="records-h">
      <h2 id="records-h" className="v2-settings-section-title">기록 관리</h2>
      <section className="v2-panel" aria-labelledby="memo-h">
        <div className="v2-settings-card-head"><h3 id="memo-h" className="v2-h2">메모</h3><Link href="/archive" className="v2-btn v2-settings-head-action"><Archive size={16} aria-hidden="true" />메모 보관함</Link></div>
        {life.data ? <NotesPanel notes={life.data.life.journal.slice(0, 20)} today={today} /> : <PrivateReadState read={life} />}
      </section>
      <section className="v2-panel" aria-labelledby="export-h">
        <h3 id="export-h" className="v2-h2">내 기록 내보내기</h3>
        <p className="v2-meta" style={{ margin: 0 }}>본인 기록의 JSON 보관본입니다. 인증정보·연결 토큰·서버 설정은 포함하지 않습니다.</p>
        <details className="v2-details"><summary>포함 범위</summary><p className="v2-meta" style={{ margin: 0 }}>확인된 테스트 자료도 출처 구분과 관계·보관 정보와 함께 포함되며, 출처가 확인되지 않은 기록은 미분류 상태로 포함됩니다. 이 파일을 앱으로 다시 가져오는 기능은 없습니다.</p></details>
        <a className="v2-btn" href="/api/account/export" style={{ alignSelf: "flex-start" }}><Download size={16} aria-hidden="true" />JSON 다운로드</a>
      </section>
    </section>

    <section id="more" className="v2-settings-section" aria-labelledby="more-h">
      <h2 id="more-h" className="v2-settings-section-title">추가 관리</h2>
      {life.data ? <GoalsManager domains={life.data.life.domains} goals={life.data.life.goals} /> : <PrivateReadState read={life} />}
      <section className="v2-panel" aria-labelledby="extra-h">
        <h3 id="extra-h" className="v2-h2">기존 기능</h3>
        <div className="v2-settings-links">
          <Link href="/test-data" className="v2-btn"><FlaskConical size={16} aria-hidden="true" />테스트 자료 보기</Link>
          <Link href="/workroom" className="v2-btn"><History size={16} aria-hidden="true" />이전 AI 요청</Link>
          <Link href="/weekly" className="v2-btn">주간 컨셉</Link>
        </div>
        <details className="v2-details">
          <summary>데이터 안내와 개선 로드맵</summary>
          <p className="v2-meta" style={{ margin: "0 0 8px" }}>확인된 테스트 자료는 기본 목록·검색·선택란에서 제외하고, 출처가 확인되지 않은 기록은 지우지 않고 보존합니다. Notion은 확인된 연결과 수동 적용만 지원합니다.</p>
          {groupRoadmapByPeriod(ROADMAP_ITEMS).map((group: { period: string; items: Array<{ id: string; title: string; status: string }> }) => <div key={group.period}><p className="v2-meta" style={{ margin: "6px 0 2px", fontWeight: 700 }}>{group.period}</p>{group.items.map(item => <p key={item.id} className="v2-meta" style={{ margin: 0 }}>{item.title} · {roadmapStatusLabels[item.status as keyof typeof roadmapStatusLabels]}</p>)}</div>)}
        </details>
      </section>
    </section>
  </AppShell>;
}

/** 영역·목표 (moved from the old 프로젝트 › 영역·목표 tab). Same API and rows; nothing deleted. */
function GoalsManager({ domains, goals }: { domains: Domain[]; goals: Goal[] }) {
  // ?new=goal (from the home empty state) opens the goal form directly.
  const [open, setOpen] = useState<"goal" | "domain" | null>(() => typeof window !== "undefined" && new URL(window.location.href).searchParams.get("new") === "goal" ? "goal" : null);
  return <section className="v2-panel" id="goals" aria-labelledby="goals-h">
    <div className="v2-settings-card-head">
      <h3 id="goals-h" className="v2-h2">영역·목표</h3>
      <span className="v2-quick-row v2-settings-head-action">
        <button type="button" className="v2-btn" aria-expanded={open === "goal"} onClick={() => setOpen(v => v === "goal" ? null : "goal")}>{open === "goal" ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}목표</button>
        <button type="button" className="v2-btn" aria-expanded={open === "domain"} onClick={() => setOpen(v => v === "domain" ? null : "domain")}>{open === "domain" ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}영역</button>
      </span>
    </div>
    <p className="v2-meta" style={{ margin: 0 }}>목표 날짜는 홈의 &lsquo;지금 할 일&rsquo;과 캘린더에 쓰입니다.</p>
    {open === "goal" && <CreateForm type="goal" label="새 목표" button="목표 저장" onDone={() => setOpen(null)}>
      <Field name="title" label="목표" placeholder="이루고 싶은 결과" required autoFocus />
      <Field name="targetDate" label="목표 날짜 (선택)" type="date" />
      <SelectField name="domainId" label="삶의 영역 (선택)" options={domains.filter(item => !item.archivedAt).map(({ id, name }) => ({ id, name }))} placeholder="영역 선택" />
    </CreateForm>}
    {open === "domain" && <CreateForm type="domain" label="새 영역" button="영역 저장" onDone={() => setOpen(null)}><Field name="name" label="영역 이름" placeholder="예: 학습과 역량" required autoFocus /></CreateForm>}
    <details className="v2-details" open={goals.length > 0 && goals.length <= 6}>
      <summary>목표 {goals.length}개</summary>
      <div className="v2-list">{goals.length === 0 ? <Empty title="목표가 없습니다" detail="'목표'로 추가할 수 있습니다." /> : goals.map(goal => <GoalRow key={goal.id} goal={goal} domains={domains} />)}</div>
    </details>
    <details className="v2-details">
      <summary>삶의 영역 {domains.length}개</summary>
      <div className="v2-list">{domains.length === 0 ? <Empty title="영역이 없습니다" detail="커리어, 학습, 건강 등으로 만들 수 있습니다." /> : domains.map(domain => <DomainRow key={domain.id} domain={domain} goals={goals.filter(goal => goal.domainId === domain.id)} />)}</div>
    </details>
  </section>;
}

/** Notion: the connection state is always visible; mapping/outbox management (long) opens on demand. */
function NotionCard({ projects }: { projects: { data: { items: Array<{ id: string; title: string; status: string }> } | null; error: number | null; loading: boolean; retry: () => void } }) {
  const conn = usePrivateRead<{ ok?: boolean; transport?: string; writeFields?: string[] }>("/api/notion/connection");
  const t = conn.data?.transport;
  const badge = conn.error ? { tone: "danger" as const, label: "상태 확인 실패" } : !conn.data ? null : t === "live" ? { tone: "done" as const, label: "실제 연결" } : t === "mock" ? { tone: "sample" as const, label: "모의 연결 · 실제 아님" } : { tone: "unverified" as const, label: "미연결" };
  const writes = conn.data?.writeFields?.length ?? 0;
  return <section className="v2-panel" aria-labelledby="notion-h">
    <div className="v2-settings-card-head"><h3 id="notion-h" className="v2-h2">Notion</h3>{badge && <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>}{conn.data && <StatusBadge tone={writes ? "neutral" : "unverified"}>{writes ? `수동 적용 ${writes}개 항목` : "쓰기 없음"}</StatusBadge>}</div>
    <PrivateReadState read={conn} />
    <p className="v2-meta" style={{ margin: 0 }}>사이트 값이 기준이며, Notion으로는 미리보기 확인 후 수동으로만 보냅니다. 자동 동기화는 하지 않습니다.</p>
    <details className="v2-details">
      <summary>연결 대상·매핑·전송 관리</summary>
      {projects.data ? <NotionSettingsLive initialModel={initialModel} projects={projects.data.items} /> : <PrivateReadState read={projects} />}
    </details>
  </section>;
}
