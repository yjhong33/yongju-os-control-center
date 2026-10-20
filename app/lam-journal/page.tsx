import { env } from "cloudflare:workers";
import Link from "next/link";
import LamInsightLinks from "@/app/components/v2/lam/lam-insight-links";
import { CalendarCheck2, Target } from "lucide-react";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createLamJournalStore } from "@/lib/lam/lam-journal-store.mjs";
import { createLibraryStore } from "@/lib/library/library-store.mjs";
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

type LessonMaterial = { id: string; title: string; receivedOn: string; readAt: string | null; sourceService: string | null; snippet: string | null };

/**
 * Lam 학습 (UX-01). Flow per study date: 주제·수업 자료 → 퀴즈 결과 → 내 답안 → 이해도·시간·오답 → 복습.
 * Three dates stay separate: 자료 도착일 (library receivedOn), 학습일 (the record's studyDate, entered by the user),
 * and — not stored yet — the lesson date written inside a mail. A delivered or read mail is never shown as studied.
 * Lesson answers/explanations are not parsed here; they stay in the original material (library detail).
 */
export default async function LamJournalPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const user = await requireChatGPTUser(filter === "review" ? "/lam-journal?filter=review" : "/lam-journal");
  const today = kstDate(new Date());
  let entries: JournalEntry[] = [];
  let materials: LessonMaterial[] = [];
  let storageAvailable = Boolean(env.DB);

  if (env.DB) {
    try {
      [entries, materials] = await Promise.all([
        createLamJournalStore(env.DB).listByUser(user.userId, 100) as Promise<JournalEntry[]>,
        createLibraryStore(env.DB).list(user.userId, { kind: "learning_sheet", limit: 30 }).catch(() => []) as Promise<LessonMaterial[]>,
      ]);
    } catch (error) {
      storageAvailable = false;
      console.error("Lam journal history load failed", error);
    }
  }

  const totalMinutes = entries.reduce((sum, entry) => sum + (entry.studyMinutes ?? 0), 0);
  const due = entries.filter((entry) => entry.reviewDate && entry.reviewDate <= today);
  const reviewOnly = filter === "review";
  const shown = reviewOnly ? due : entries;
  const byDate = new Map<string, JournalEntry[]>();
  for (const entry of shown) byDate.set(entry.studyDate, [...(byDate.get(entry.studyDate) ?? []), entry]);
  const dates = [...byDate.keys()].sort((x, y) => y.localeCompare(x));
  const unreadMaterials = materials.filter(item => !item.readAt);

  return (
    <AppShell active="projects" maxWidth={960}>
      <div>
        <Link href="/life?tab=projects" className="v2-back">‹ 프로젝트</Link>
        <header className="v2-page-head" style={{ marginTop: 2 }}>
          <h1 className="v2-h1">Lam 학습</h1>
          {!storageAvailable && <StatusBadge tone="danger">저장소 확인 필요</StatusBadge>}
        </header>
      </div>

      <section aria-label="학습 현황" className="v2-metrics">
        <div className="v2-metric"><span className="v2-meta">학습 기록</span><b>{entries.length}회</b></div>
        <div className="v2-metric"><span className="v2-meta">학습 시간</span><b>{totalMinutes}분</b></div>
        <div className="v2-metric"><span className="v2-meta">복습 대기</span><b style={{ color: due.length ? "var(--v2-deadline)" : undefined }}>{due.length}건</b></div>
      </section>

      <section className="v2-section" aria-labelledby="materials-title">
        <div className="v2-section-head"><h2 id="materials-title" className="v2-h2">수업 자료</h2><span className="v2-meta">도착한 자료 · 학습 완료와 별개</span></div>
        {materials.length === 0 ? <p className="v2-empty">저장된 Lam 수업 자료가 없습니다. 사이트의 Gmail 연결 전이라 메일은 자동으로 가져오지 않습니다. 홈의 &lsquo;자료 직접 저장&rsquo;으로 수업 원문을 남길 수 있습니다.</p> : (
          <div className="v2-list">{materials.slice(0, 6).map(item => <Link key={item.id} href={`/library/${encodeURIComponent(item.id)}`} className="v2-row">
            {!item.readAt && <span className="v2-dot" aria-hidden="true" />}
            <span className="v2-row-main"><span className="v2-row-title">{item.title}</span><span className="v2-meta v2-num">{formatStudyDate(item.receivedOn)} 도착 · {item.readAt ? "열어 봄" : "안 읽음"}{item.snippet ? ` · ${item.snippet.slice(0, 60)}` : ""}</span></span>
          </Link>)}</div>
        )}
        {unreadMaterials.length > 0 && <p className="v2-meta" style={{ margin: 0 }}>자료를 읽었다고 학습 완료로 기록되지 않습니다. 공부한 뒤 아래 &lsquo;학습 기록 남기기&rsquo;로 답안과 결과를 남기세요.</p>}
      </section>

      <details className="v2-details v2-inline-panel" id="new-entry">
        <summary id="new-entry-title">학습 기록 남기기</summary>
        <p className="v2-meta" style={{ margin: 0 }}>필수 항목은 학습일, 주제, 내 답안입니다. 수업의 정답과 내 답안은 따로 보관됩니다.</p>
        {storageAvailable ? <LamJournalForm defaultDate={today} /> : <p className="v2-alert v2-alert-danger" style={{ margin: 0 }}>저장소 연결을 확인한 뒤 기록할 수 있습니다. 데이터 유실을 막기 위해 입력을 잠시 비활성화했습니다.</p>}
      </details>

      <section aria-labelledby="history-title" className="v2-section">
        <div className="v2-section-head">
          <h2 id="history-title" className="v2-h2">학습 이력</h2>
          <nav className="v2-chips" aria-label="학습 이력 보기">
            <Link href="/lam-journal" className="v2-chip" aria-current={!reviewOnly ? "page" : undefined}>전체</Link>
            <Link href="/lam-journal?filter=review" className="v2-chip" aria-current={reviewOnly ? "page" : undefined}>복습 대기 {due.length}</Link>
          </nav>
        </div>
        {dates.length > 1 && <nav className="v2-chips v2-lam-dates" aria-label="학습일로 이동">{dates.slice(0, 14).map(date => <a key={date} href={`#date-${date}`} className="v2-chip v2-num">{shortDay(date)}</a>)}</nav>}
        {dates.map(date => <div key={date} id={`date-${date}`} className="v2-lam-day" style={{ scrollMarginTop: 20 }}>
          <h3 className="v2-section-label v2-num">{formatStudyDate(date)} 학습</h3>
          {byDate.get(date)!.map((entry) => <JournalCard key={entry.id} entry={entry} today={today} />)}
        </div>)}
        {shown.length === 0 && storageAvailable && <p className="v2-empty"><strong>{reviewOnly ? "복습할 기록이 없습니다." : "아직 저장된 학습 기록이 없습니다."}</strong>{reviewOnly ? "복습 예정일이 된 기록이 이곳에 모입니다." : "공부한 뒤 답안을 남기면 이곳에 학습일별로 쌓입니다."}</p>}
      </section>
    </AppShell>
  );
}

function JournalCard({ entry, today }: { entry: JournalEntry; today: string }) {
  const reviewDue = Boolean(entry.reviewDate && entry.reviewDate <= today);
  return (
    <article id={`lam-${entry.id}`} className="v2-panel v2-lam-card" style={{ scrollMarginTop: 20 }}>
      <div>
        <div className="v2-meta v2-num" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {entry.dayNumber && <span style={{ fontWeight: 700 }}>Day {entry.dayNumber}</span>}
          <span>학습일 <time dateTime={entry.studyDate}>{shortDay(entry.studyDate)}</time></span>
          {entry.provenance !== "user_authored" && <StatusBadge tone="unverified">출처 미확인</StatusBadge>}
          {reviewDue && <StatusBadge tone="deadline">복습할 시간</StatusBadge>}
        </div>
        <h4 className="v2-text" style={{ margin: "4px 0 0", fontSize: 17, fontWeight: 700 }}>{entry.topic}</h4>
      </div>
      <LamInsightLinks lamId={entry.id} />
      <div className="v2-lam-step">
        <p className="v2-section-label" style={{ margin: 0 }}>퀴즈 결과</p>
        <p className="v2-body" style={{ marginTop: 2 }}>{entry.quizScore !== null ? `${entry.quizScore}/6 정답` : "점수 기록 없음"} · 수업의 정답·해설은 연결된 수업 원문에서 확인합니다.</p>
      </div>
      <div className="v2-lam-step v2-lam-answer">
        <p className="v2-section-label" style={{ margin: 0 }}>내 답안</p>
        <p className="v2-body" style={{ marginTop: 4 }}>{entry.answer}</p>
      </div>
      <dl className="v2-lam-facts v2-num">
        <div><dt>이해도</dt><dd>{entry.understanding !== null ? `${entry.understanding}/5` : "—"}</dd></div>
        <div><dt>공부 시간</dt><dd>{entry.studyMinutes !== null ? `${entry.studyMinutes}분` : "—"}</dd></div>
        {entry.reviewDate && <div><dt>복습</dt><dd><CalendarCheck2 size={13} aria-hidden="true" /> {shortDay(entry.reviewDate)}</dd></div>}
        {entry.nextDepth && <div><dt>다음</dt><dd><Target size={13} aria-hidden="true" /> {depthLabels[entry.nextDepth]}</dd></div>}
      </dl>
      {(entry.keyMistake || entry.hardestPart) && <div className="v2-grid" style={{ gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
        {entry.keyMistake && <Note title="오답·교정" body={entry.keyMistake} tone="danger" />}
        {entry.hardestPart && <Note title="가장 어려웠던 점" body={entry.hardestPart} tone="deadline" />}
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

function shortDay(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", weekday: "short" }).format(new Date(`${value}T12:00:00+09:00`));
}
