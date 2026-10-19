import { env } from "cloudflare:workers";
import Link from "next/link";
import LamInsightLinks from "@/app/components/v2/lam/lam-insight-links";
import { CalendarCheck2, Target } from "lucide-react";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createLamJournalStore } from "@/lib/lam/lam-journal-store.mjs";
import AppShell from "@/app/components/v2/app-shell";
import { StatusBadge } from "@/app/components/v2/ui";
import { LamJournalForm } from "./lam-journal-form";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type JournalEntry = {
  id: string;
  studyDate: string;
  dayNumber: number | null;
  topic: string;
  answer: string;
  quizScore: number | null;
  keyMistake: string | null;
  understanding: number | null;
  studyMinutes: number | null;
  hardestPart: string | null;
  reviewDate: string | null;
  nextDepth: "lighter" | "same" | "deeper" | null;
  createdAt: string;
  provenance: string;
};

const depthLabels = { lighter: "조금 더 쉽게", same: "같은 깊이로", deeper: "더 깊게" } as const;

export default async function LamJournalPage() {
  const user = await requireChatGPTUser("/lam-journal");
  const today = kstDate(new Date());
  let entries: JournalEntry[] = [];
  let storageAvailable = Boolean(env.DB);

  if (env.DB) {
    try {
      entries = await createLamJournalStore(env.DB).listByUser(user.userId, 100) as JournalEntry[];
    } catch (error) {
      storageAvailable = false;
      console.error("Lam journal history load failed", error);
    }
  }

  const totalMinutes = entries.reduce((sum, entry) => sum + (entry.studyMinutes ?? 0), 0);
  const reviewCount = entries.filter((entry) => entry.reviewDate && entry.reviewDate <= today).length;

  return (
    <AppShell active="projects" maxWidth={1100}>
      <div>
        <Link href="/life#projects" className="v2-back">‹ 프로젝트</Link>
        <header className="v2-page-head" style={{ marginTop: 2 }}>
          <h1 className="v2-h1">Lam 학습일지</h1>
          <StatusBadge tone={storageAvailable ? "done" : "danger"}>{storageAvailable ? "저장소 연결" : "저장소 확인 필요"}</StatusBadge>
        </header>
        <p className="v2-meta" style={{ margin: "4px 0 0" }}>답하고 · 틀리고 · 다시 이해한 기록. 학습 이력 캘린더·날짜 상세(v2 D4·D5)는 학습 이력 API(BE-6) 이후 제공합니다.</p>
      </div>

      <section aria-label="학습 현황" className="v2-metrics">
        <div className="v2-metric"><span className="v2-meta">기록</span><b>{entries.length}회</b></div>
        <div className="v2-metric"><span className="v2-meta">학습 시간</span><b>{totalMinutes}분</b></div>
        <div className="v2-metric"><span className="v2-meta">복습 대기</span><b style={{ color: reviewCount ? "var(--v2-deadline)" : undefined }}>{reviewCount}건</b></div>
      </section>
      <p className="v2-meta" style={{ margin: "-10px 0 0" }}>정해진 커리큘럼 총량이 없어 진행률(%)은 계산하지 않습니다. 실제 기록된 횟수와 시간만 보여 줍니다.</p>

      <details className="v2-details v2-panel">
        <summary id="new-entry-title">오늘의 답변 직접 기록하기</summary>
        <p className="v2-meta" style={{ margin: 0 }}>자동 수집 전까지는 직접 남겨야 이력에 쌓입니다. 필수 항목은 날짜, 주제, 내 답변입니다.</p>
        {storageAvailable ? <LamJournalForm defaultDate={today} /> : <p className="v2-alert v2-alert-danger" style={{ margin: 0 }}>저장소 연결을 확인한 뒤 기록할 수 있습니다. 데이터 유실을 막기 위해 입력을 잠시 비활성화했습니다.</p>}
      </details>

      <section aria-labelledby="history-title" className="v2-section">
        <div className="v2-section-head"><h2 id="history-title" className="v2-h2">나의 학습 히스토리</h2><span className="v2-meta">최신순 · 최대 100건</span></div>
        {entries.map((entry) => <JournalCard key={entry.id} entry={entry} today={today} />)}
        {entries.length === 0 && storageAvailable && <p className="v2-empty"><strong>아직 저장된 학습일지가 없습니다.</strong>첫 답변을 남기면 이곳에 날짜순으로 쌓입니다.</p>}
      </section>
    </AppShell>
  );
}

function JournalCard({ entry, today }: { entry: JournalEntry; today: string }) {
  const reviewDue = Boolean(entry.reviewDate && entry.reviewDate <= today);
  return (
    <article id={`lam-${entry.id}`} className="v2-panel" style={{ scrollMarginTop: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div className="v2-meta v2-num" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <time dateTime={entry.studyDate}>{formatStudyDate(entry.studyDate)}</time>
            {entry.dayNumber && <span>Day {entry.dayNumber}</span>}
            <StatusBadge tone={entry.provenance === "user_authored" ? "done" : "unverified"}>{entry.provenance === "user_authored" ? "본인 작성" : "출처 미확인"}</StatusBadge>
            {reviewDue && <StatusBadge tone="deadline">복습할 시간</StatusBadge>}
          </div>
          <h3 className="v2-text" style={{ margin: "4px 0 0", fontSize: 17, fontWeight: 700 }}>{entry.topic}</h3>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {entry.quizScore !== null && <StatusBadge tone="primary">퀴즈 {entry.quizScore}/6</StatusBadge>}
          {entry.understanding !== null && <StatusBadge tone="learn">이해도 {entry.understanding}/5</StatusBadge>}
          {entry.studyMinutes !== null && <StatusBadge tone="neutral">{entry.studyMinutes}분</StatusBadge>}
        </div>
      </div>
      <div style={{ padding: 14, borderRadius: 12, background: "var(--v2-bg)" }}>
        <p className="v2-section-label" style={{ margin: 0 }}>내 답변</p>
        <p className="v2-body" style={{ marginTop: 4 }}>{entry.answer}</p>
      </div>
      {(entry.keyMistake || entry.hardestPart) && <div className="v2-grid" style={{ gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
        {entry.keyMistake && <Note title="핵심 오답·교정" body={entry.keyMistake} tone="danger" />}
        {entry.hardestPart && <Note title="가장 어려웠던 점" body={entry.hardestPart} tone="deadline" />}
      </div>}
      <LamInsightLinks lamId={entry.id} />
      {(entry.reviewDate || entry.nextDepth) && <div className="v2-meta v2-num" style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", borderTop: "1px solid var(--v2-line-soft)", paddingTop: 10 }}>
        {entry.reviewDate && <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><CalendarCheck2 size={14} aria-hidden="true" />복습 {formatStudyDate(entry.reviewDate)}</span>}
        {entry.nextDepth && <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Target size={14} aria-hidden="true" />다음 {depthLabels[entry.nextDepth]}</span>}
      </div>}
    </article>
  );
}

function Note({ title, body, tone }: { title: string; body: string; tone: "danger" | "deadline" }) {
  return <div style={{ padding: 12, borderRadius: 12, background: tone === "danger" ? "var(--v2-danger-bg)" : "var(--v2-deadline-bg)" }}><p className="v2-section-label" style={{ margin: 0, color: tone === "danger" ? "var(--v2-danger)" : "var(--v2-deadline)" }}>{title}</p><p className="v2-body" style={{ marginTop: 4 }}>{body}</p></div>;
}

function kstDate(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function formatStudyDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date(`${value}T12:00:00+09:00`));
}
