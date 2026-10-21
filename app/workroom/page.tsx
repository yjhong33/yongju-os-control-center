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
      <Link href="/settings#more" className="v2-back">‹ Settings</Link>
      <header className="v2-page-head" style={{ marginTop: 2 }}>
        <h1 className="v2-h1">Past AI requests</h1>
        <StatusBadge tone="neutral">Read only</StatusBadge>
      </header>
      <p className="v2-alert v2-alert-info" role="note" style={{ margin: 0 }}>The site no longer runs AI. Existing records are kept as they are until it’s decided how to tidy them.</p>

      <section className="v2-section" aria-labelledby="ai-history-title">
        <div className="v2-section-head">
          <h2 id="ai-history-title" className="v2-h2">Request history</h2>
          {!loadFailed && records.length > 0 && <span className="v2-meta v2-num">{records.length} · newest first</span>}
        </div>
        {loadFailed && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load records. Saved records are safe.</p>}
        {!loadFailed && records.length === 0 && <p className="v2-empty">No past AI requests.</p>}
        {records.map(record => <AiRecordCard key={record.id} record={record} titles={titles} />)}
        {!loadFailed && records.length >= LIST_LIMIT && <p className="v2-meta" style={{ margin: 0 }}>Showing the latest {LIST_LIMIT}. Find older ones with <Link href="/search">Search</Link>.</p>}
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
    <article className="v2-panel" aria-label={`${formatDate(record.createdAt)} AI request`}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge>
        {goal && <StatusBadge tone="deadline">Goal · {goal}</StatusBadge>}
        {project && <StatusBadge tone="primary">Project · {project}</StatusBadge>}
        <time className="v2-meta v2-num" dateTime={record.createdAt} style={{ marginLeft: "auto" }}>{formatDate(record.createdAt)}</time>
      </div>
      <p className="v2-text v2-plain">{record.requestText}</p>
      {record.desiredOutput && <p className="v2-meta v2-plain" style={{ margin: 0 }}>Wanted · {record.desiredOutput}</p>}
      {record.runId ? (
        <details className="v2-details">
          <summary>AI result{mode ? ` · ${mode}` : ""}{record.runCreatedAt ? ` · ${formatDate(record.runCreatedAt)}` : ""}</summary>
          {record.outputText ? <p className="v2-text v2-plain v2-ai-output">{record.outputText}</p> : <p className="v2-meta" style={{ margin: 0 }}>No saved result.</p>}
        </details>
      ) : <p className="v2-meta" style={{ margin: 0 }}>No result was produced.</p>}
      {record.reviewDecision && (
        <p className="v2-meta v2-plain" style={{ margin: 0 }}>
          <strong>{record.reviewDecision === "approve" ? "Review · approved" : "Review · changes requested"}</strong>
          {record.reviewCreatedAt ? ` (${formatDate(record.reviewCreatedAt)})` : ""}{record.reviewNote ? ` — ${record.reviewNote}` : ""}
        </p>
      )}
    </article>
  );
}

function formatDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Date unknown";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "short", day: "numeric" }).format(parsed);
}
