"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type MailKind = "action_required" | "important_information" | "research_insights" | "daily_briefing" | "general" | "low_priority";
type MailStatus = "open" | "done" | "hidden" | "snoozed";
type GmailMessage = {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  snippet: string;
  receivedAt: number | null;
  unread: boolean;
  classification: { type: MailKind; confidence: number; reason: string };
  status: MailStatus;
  snoozedUntil: number | null;
};
type GmailResponse = {
  status: "not_configured" | "not_connected" | "connected" | "reconnect_required" | "sync_error";
  connectedEmail?: string | null;
  lastSyncAt?: number | null;
  messages?: GmailMessage[];
  nextPageToken?: string | null;
  code?: string;
};

const KIND_LABEL: Record<MailKind, string> = {
  action_required: "조치 필요",
  important_information: "중요 정보",
  research_insights: "리서치·인사이트",
  daily_briefing: "Daily 브리핑",
  general: "일반",
  low_priority: "낮은 우선순위",
};

export function GmailAttentionPanel() {
  const [data, setData] = useState<GmailResponse>({ status: "not_connected", messages: [] });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [filter, setFilter] = useState<"all" | "action_required" | "research_insights" | "daily_briefing">("all");
  const [showProcessed, setShowProcessed] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [connectNotice, setConnectNotice] = useState("");

  const load = useCallback(async (pageToken?: string) => {
    const response = await fetch(`/api/gmail${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`, { cache: "no-store" });
    const body = await response.json() as GmailResponse;
    if (!response.ok && response.status !== 401 && response.status !== 403) throw new Error("Gmail을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    setData((current) => {
      const messages = body.messages ?? [];
      if (!pageToken) return { ...body, messages };
      const byThread = new Map((current.messages ?? []).map((message) => [message.threadId || message.id, message]));
      for (const message of messages) if (!byThread.has(message.threadId || message.id)) byThread.set(message.threadId || message.id, message);
      return { ...body, messages: [...byThread.values()] };
    });
    return body;
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void load().catch(() => { if (active) setError("Gmail 동기화를 완료하지 못했습니다. 기존 연결을 확인해 주세요."); }).finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [load]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const result = new URLSearchParams(window.location.search).get("gmail");
      const messages: Record<string, string> = {
        connected: "Google 계정의 읽기 전용 연결을 완료했습니다.",
        consent_denied: "Google 권한 동의를 완료하지 않았습니다. 메일은 조회되지 않습니다.",
        scope_denied: "필요한 Gmail 읽기 권한만 승인되지 않았습니다. 연결을 시작해 다시 확인해 주세요.",
        connect_failed: "Gmail 연결을 완료하지 못했습니다. 설정과 로그인 상태를 확인해 주세요.",
      };
      if (result && messages[result]) setConnectNotice(messages[result]);
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, []);

  const filtered = useMemo(() => (data.messages ?? []).filter((message) => {
    if (filter !== "all" && message.classification.type !== filter) return false;
    if (showProcessed) return message.status !== "open";
    if (message.status === "done" || message.status === "hidden") return false;
    if (message.status === "snoozed") return false;
    return true;
  }), [data.messages, filter, showProcessed]);

  async function sync() {
    setSyncing(true); setError("");
    try { await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "동기화에 실패했습니다."); }
    finally { setSyncing(false); }
  }

  async function update(message: GmailMessage, operation: "done" | "snooze" | "reopen" | "hide", snoozedUntil: number | null = null) {
    setSavingId(message.id); setError("");
    try {
      const response = await fetch("/api/gmail", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clientMutationId: crypto.randomUUID(),
          messageId: message.id,
          threadId: message.threadId,
          operation,
          ...(snoozedUntil !== null ? { snoozedUntil } : {}),
        }),
      });
      if (!response.ok) throw new Error("상태를 저장하지 못했습니다. 다시 시도해 주세요.");
      const status: MailStatus = operation === "snooze" ? "snoozed" : operation === "reopen" ? "open" : operation === "hide" ? "hidden" : "done";
      setData((current) => ({ ...current, messages: (current.messages ?? []).map((item) => item.id === message.id ? { ...item, status, snoozedUntil } : item) }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "상태를 저장하지 못했습니다."); }
    finally { setSavingId(null); }
  }

  return <section className="rounded-3xl border border-white/10 bg-card p-4 shadow-sm sm:p-5" aria-labelledby="gmail-attention-title">
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="gmail-attention-title" className="font-semibold">이메일 · Needs Attention</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">읽음 상태는 변경하지 않습니다. 조치 상태는 Curlio에만 저장됩니다.</p></div>
      {data.status === "connected" && <Button type="button" variant="outline" className="min-h-11" onClick={() => void sync()} disabled={syncing}><RefreshCw size={15} className={syncing ? "animate-spin" : ""} />{syncing ? "동기화 중" : "Sync now"}</Button>}
    </header>
    {connectNotice && <p className="mb-3 rounded-xl border border-white/10 p-3 text-sm" role="status">{connectNotice}</p>}
    {loading ? <p role="status" className="text-sm text-muted-foreground">Gmail 연결 상태 확인 중…</p> : data.status === "not_configured" ? <div className="rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm" role="status">Gmail 연결 설정이 아직 준비되지 않았습니다. OAuth 클라이언트와 암호화 비밀 설정이 필요합니다. 메일 샘플은 표시하지 않습니다.</div> : data.status === "not_connected" ? <div className="rounded-xl border border-white/10 p-3"><p className="text-sm text-muted-foreground">Gmail이 연결되지 않았습니다. 연결하면 받은편지함의 읽지 않음·중요·별표 메일을 읽기 전용으로 확인합니다.</p><a href="/api/gmail/connect" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">Google 계정 연결</a></div> : <>
      {data.status === "reconnect_required" && <div className="mb-3 rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-sm" role="alert">Google 권한이 만료되었거나 필요한 읽기 권한이 없습니다. 다시 연결해 주세요.<a href="/api/gmail/connect" className="ml-2 underline">재연결</a></div>}
      {data.status === "sync_error" && <div className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm" role="alert">동기화에 실패했습니다. 마지막 성공: {formatTimestamp(data.lastSyncAt)} · <button type="button" className="underline" onClick={() => void sync()}>다시 시도</button></div>}
      {data.status === "connected" && <>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>연결됨{data.connectedEmail ? ` · ${data.connectedEmail}` : ""} · 마지막 동기화 {formatTimestamp(data.lastSyncAt)}</span><button type="button" className="min-h-11 underline" onClick={() => setShowProcessed((value) => !value)}>{showProcessed ? "처리 중 메일 보기" : "완료·숨김 보기"}</button></div>
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="이메일 분류 필터">
          {([ ["all", "전체"], ["action_required", "조치 필요"], ["research_insights", "리서치"], ["daily_briefing", "Daily 브리핑"] ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className="min-h-11 rounded-xl border border-white/10 px-2 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10">{label}</button>)}
        </div>
        {filtered.length ? <div className="divide-y divide-white/10">{filtered.map((message) => <article key={message.id} className="py-4 first:pt-1 last:pb-1">
          <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-primary/30 px-2 py-1 text-xs text-primary">{KIND_LABEL[message.classification.type]}</span><span className="text-xs text-muted-foreground">{message.unread ? "읽지 않음" : "읽음"} · {formatTimestamp(message.receivedAt)}</span><span className="text-xs text-muted-foreground">Curlio: {message.status === "done" ? "확인 완료" : message.status === "hidden" ? "숨김" : message.status === "snoozed" ? "나중에 보기" : "미처리"}</span></div>
          <p className="mt-2 break-words text-sm font-medium">{message.from}</p><p className="mt-1 break-words font-semibold">{message.subject}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{message.snippet}</p><p className="mt-1 text-xs text-muted-foreground">규칙 기반 분류 · 신뢰도 {Math.round(message.classification.confidence * 100)}% · {message.classification.reason}</p>
      <div className="mt-3 flex flex-wrap gap-2"><a href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(message.id)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-white/10 px-3 text-sm">Gmail 원문 <ExternalLink size={14} /></a>{showProcessed ? <Button variant="outline" className="min-h-11" disabled={savingId === message.id} onClick={() => void update(message, "reopen")}>다시 열기</Button> : <><Button variant="outline" className="min-h-11" disabled={savingId === message.id} onClick={() => void update(message, "done")}>확인 완료</Button><Button variant="outline" className="min-h-11" disabled={savingId === message.id} onClick={() => void update(message, "snooze", Date.now() + 86400_000)}>내일 다시 보기</Button><Button variant="ghost" className="min-h-11" disabled={savingId === message.id} onClick={() => void update(message, "hide")}>숨기기</Button></>}</div>
        </article>)}</div> : <p className="rounded-xl border border-white/10 p-4 text-sm text-muted-foreground">이 분류에서 확인할 메일이 없습니다.</p>}
        {data.nextPageToken && <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void load(data.nextPageToken ?? undefined)}>이전 메일 더 보기</Button>}
      </>}
      </>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
  </section>;
}

function formatTimestamp(value: number | null | undefined) {
  if (!value) return "없음";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" }).format(value);
}
