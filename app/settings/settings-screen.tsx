"use client";
import AppShell from "@/app/components/v2/app-shell";
import NotionSettingsLive from "@/app/components/v2/settings/notion-settings-live";
import WeatherSettings from "@/app/components/v2/weather/weather-settings";
import CalendarSettings from "@/app/components/v2/calendar/calendar-settings";
import { buildNotionSettingsModel } from "@/lib/integrations/notion-settings.mjs";
import type { NotionSettingsModel } from "@/app/components/v2/settings/notion-settings-view";
import { usePrivateRead, PrivateReadState } from "@/app/components/v2/private-read";
import Link from "next/link";
import { ROADMAP_ITEMS, groupRoadmapByPeriod } from "@/lib/roadmap/roadmap.mjs";

const roadmapStatusLabels = { in_progress: "진행 중", planned: "예정", done: "완료" } as const;
const initialModel = buildNotionSettingsModel({ configured: false, observed: null }) as NotionSettingsModel;
export default function SettingsScreen() {
  const read = usePrivateRead<{ items: Array<{id:string;title:string;status:string}> }>("/api/projects");
  return <AppShell active="settings" maxWidth={1100}>
    <header className="v2-page-head"><h1 className="v2-h1">설정 · 연결</h1></header>
    {read.data ? <NotionSettingsLive initialModel={initialModel} projects={read.data.items} /> : <PrivateReadState read={read} />}
    <div className="v2-settings-other">
      <details className="v2-settings-card">
        <summary className="v2-h2">데이터 안내</summary>
        <p className="v2-meta">새 기록은 본인 계정에 저장됩니다. 확인된 테스트 자료는 기본 목록에서 제외하며, 출처 미확인 기록은 보존합니다. 기존 Sites 자료 이전은 아직 이루어지지 않았습니다.</p>
        <a className="v2-btn" href="/test-data">테스트 자료 보기</a>
      </details>
      <section className="v2-settings-card" aria-labelledby="personal-export-heading">
        <h2 id="personal-export-heading" className="v2-h2">내 기록 보관</h2>
        <p className="v2-meta" style={{ margin: 0 }}>로그인한 본인 기록의 JSON 보관본입니다. 확인된 테스트 자료도 출처 구분과 관계·보관 정보와 함께 포함되며, 출처가 확인되지 않은 기록은 미분류 상태로 포함됩니다. 인증정보·연결 토큰·서버 설정은 포함하지 않으며, 이 파일을 앱으로 다시 가져오는 기능은 없습니다.</p>
        <a className="v2-btn" href="/api/account/export" style={{ alignSelf: "flex-start" }}>내 기록 JSON 다운로드</a>
      </section>
      <CalendarSettings todayIso={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date())} />
      <WeatherSettings />
      <section className="v2-settings-card" aria-labelledby="features-heading">
        <h2 id="features-heading" className="v2-h2">기존 기능과 연결 상태</h2>
        <p className="v2-meta" style={{ margin: 0 }}>Notion은 확인된 연결과 수동 적용만 지원하며 자동 동기화는 하지 않습니다. 사이트의 Gmail은 연결되지 않았습니다(ChatGPT의 Gmail 연결과는 별개입니다).</p>
        <p className="v2-meta" style={{ margin: 0 }}><Link href="/workroom">이전 AI 요청(읽기 전용)</Link> · <Link href="/archive">보관함</Link> · <Link href="/lam-journal">Lam 학습</Link></p>
        <details className="v2-details">
          <summary>다음 개선 로드맵</summary>
          {groupRoadmapByPeriod(ROADMAP_ITEMS).map((group: { period: string; items: Array<{ id: string; title: string; status: string }> }) => <div key={group.period}><p className="v2-meta" style={{ margin: "6px 0 2px", fontWeight: 700 }}>{group.period}</p>{group.items.map(item => <p key={item.id} className="v2-meta" style={{ margin: 0 }}>{item.title} · {roadmapStatusLabels[item.status as keyof typeof roadmapStatusLabels]}</p>)}</div>)}
        </details>
      </section>
    </div>
  </AppShell>;
}
