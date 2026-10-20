import Link from "next/link";
import { env } from "cloudflare:workers";
import { requireChatGPTUser } from "@/app/chatgpt-auth";
import { createAiRequestStore } from "@/lib/ai/ai-request-store.mjs";
import { createLifeDataStore } from "@/lib/life/life-data-store.mjs";
import AppShell from "@/app/components/v2/app-shell";
import { StatusBadge, type BadgeTone } from "@/app/components/v2/ui";
import { aiRecordState, executionModeLabel } from "./record-state.mjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const LIST_LIMIT = 100;

type AiRecord = {
  id: string; requestText: string; desiredOutput: string | null; goalId: string | null; projectId: string | null; status: string; createdAt: string;
  runId: string | null; executionMode: string | null; outputText: string | null; runCreatedAt: string | null;
  reviewDecision: string | null; reviewNote: string | null; reviewCreatedAt: string | null;
};

/** 이전 AI 요청 (IMPL-04): read-only history. The site no longer runs AI; records are kept as they are. */
export default async function WorkroomPage() {
  const user = await requireChatGPTUser("/workroom");
  let records: AiRecord[] = [];
  const titles = new Map<string, string>();
  let loadFailed = !env.DB;
  if (env.DB) {
    try {
      const [stored, life] = await Promise.all([
        createAiRequestStore(env.DB).listByUser(user.userId, LIST_LIMIT),
        createLifeDataStore(env.DB).listByUser(user.userId),
      ]);
      records = stored as AiRecord[];
      for (const item of [...life.goals, ...life.projects]) titles.set(item.id, item.title);
    } catch (error) {
      loadFailed = true;
      console.error("AI history load failed", error);
    }
  }

  return (
    <AppShell active="archive" maxWidth={900}>
      <Link href="/settings#more" className="v2-back">‹ 설정</Link>
      <header className="v2-page-head" style={{ marginTop: 2 }}>
        <h1 className="v2-h1">이전 AI 요청</h1>
        <StatusBadge tone="neutral">읽기 전용</StatusBadge>
      </header>
      <p className="v2-alert v2-alert-info" role="note" style={{ margin: 0 }}>사이트는 더 이상 AI를 실행하지 않습니다. 기존 기록은 정리 방식이 정해질 때까지 그대로 보존합니다.</p>

      <section className="v2-section" aria-labelledby="ai-history-title">
        <div className="v2-section-head">
          <h2 id="ai-history-title" className="v2-h2">요청 기록</h2>
          {!loadFailed && records.length > 0 && <span className="v2-meta v2-num">{records.length}건 · 최근 순</span>}
        </div>
        {loadFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>기록을 불러오지 못했습니다. 저장된 기록은 그대로 있습니다.</p>}
        {!loadFailed && records.length === 0 && <p className="v2-empty">이전 AI 요청 기록이 없습니다.</p>}
        {records.map(record => <AiRecordCard key={record.id} record={record} titles={titles} />)}
        {!loadFailed && records.length >= LIST_LIMIT && <p className="v2-meta" style={{ margin: 0 }}>최근 {LIST_LIMIT}건만 표시합니다. 더 오래된 기록은 <Link href="/search">검색</Link>으로 찾을 수 있습니다.</p>}
      </section>
    </AppShell>
  );
}

function AiRecordCard({ record, titles }: { record: AiRecord; titles: Map<string, string> }) {
  const state = aiRecordState(record.status);
  const goal = record.goalId ? titles.get(record.goalId) : null;
  const project = record.projectId ? titles.get(record.projectId) : null;
  const mode = executionModeLabel(record.executionMode);
  return (
    <article className="v2-panel" aria-label={`${formatDate(record.createdAt)} AI 요청`}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge>
        {goal && <StatusBadge tone="deadline">목표 · {goal}</StatusBadge>}
        {project && <StatusBadge tone="primary">프로젝트 · {project}</StatusBadge>}
        <time className="v2-meta v2-num" dateTime={record.createdAt} style={{ marginLeft: "auto" }}>{formatDate(record.createdAt)}</time>
      </div>
      <p className="v2-text v2-plain">{record.requestText}</p>
      {record.desiredOutput && <p className="v2-meta v2-plain" style={{ margin: 0 }}>원했던 결과 · {record.desiredOutput}</p>}
      {record.runId ? (
        <details className="v2-details">
          <summary>AI 결과{mode ? ` · ${mode}` : ""}{record.runCreatedAt ? ` · ${formatDate(record.runCreatedAt)}` : ""}</summary>
          {record.outputText ? <p className="v2-text v2-plain v2-ai-output">{record.outputText}</p> : <p className="v2-meta" style={{ margin: 0 }}>저장된 결과 내용이 없습니다.</p>}
        </details>
      ) : <p className="v2-meta" style={{ margin: 0 }}>실행된 결과가 없습니다.</p>}
      {record.reviewDecision && (
        <p className="v2-meta v2-plain" style={{ margin: 0 }}>
          <strong>{record.reviewDecision === "approve" ? "검토 · 승인" : "검토 · 수정 요청"}</strong>
          {record.reviewCreatedAt ? ` (${formatDate(record.reviewCreatedAt)})` : ""}{record.reviewNote ? ` — ${record.reviewNote}` : ""}
        </p>
      )}
    </article>
  );
}

function formatDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "날짜 확인 필요";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" }).format(parsed);
}
