"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ExternalLink, FileText, Paperclip } from "lucide-react";
import RichText from "../rich-text";
import { StatusBadge } from "../ui";
import { gmailErrorText } from "../settings/gmail-errors";

/**
 * Stored project mail (GET /api/gmail/project-messages). Optional metadata is supplied by the backend;
 * they are typed as optional and shown only when the server sends them (docs/contracts/ux-09-frontend.md), so nothing about
 * who sent a mail or what it says is guessed on screen.
 */
export type Mail = { messageId: string; threadId: string; category: string; receivedAt: number; subject: string; originalUrl: string; libraryId: string; hasAttachment: number;
  from?: { name?: string | null; email?: string | null } | null; to?: Array<{ name?: string | null; email?: string | null }> | null; direction?: "received" | "sent" | "other" | "unknown" | null; snippet?: string | null; metadataState?: string };
export type Detail = { bodyMayBeTruncated?: boolean; message: Partial<Mail> & { messageId: string; libraryId: string; subject: string; body: string; originalUrl: string }; attachments: Array<{ id: string; filename: string; mimeType: string; byteSize: number; importedAt: number | null }> };
export type Thread = { id: string; subject: string; latestAt: number; messages: Mail[]; hasAttachment: boolean };
type Load = { phase: "loading" } | { phase: "ready"; data: Detail } | { phase: "failed"; code: string };

export const CATEGORY_LABEL: Record<string, string> = { lam_onboarding: "Lam 온보딩", lam_study: "Lam 리터치", patent: "특허", general_requests: "일반 요청" };
const KST = { timeZone: "Asia/Seoul" } as const;
/** Today → "14:05", this year → "10/21", older → "2025. 10. 21." */
export function shortWhen(ms: number) {
  const d = new Date(ms), now = new Date();
  const ymd = (x: Date) => new Intl.DateTimeFormat("en-CA", KST).format(x);
  if (ymd(d) === ymd(now)) return new Intl.DateTimeFormat("ko-KR", { ...KST, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  if (ymd(d).slice(0, 4) === ymd(now).slice(0, 4)) return `${Number(ymd(d).slice(5, 7))}/${Number(ymd(d).slice(8, 10))}`;
  return new Intl.DateTimeFormat("ko-KR", { ...KST, dateStyle: "medium" }).format(d);
}
const fullWhen = (ms: number) => new Intl.DateTimeFormat("ko-KR", { ...KST, dateStyle: "medium", timeStyle: "short" }).format(ms);
export const person = (p?: { name?: string | null; email?: string | null } | null) => p ? (p.name?.trim() || p.email || null) : null;
/** Sent/received only when the server says so; never inferred from the subject or labels on the client. */
export function Direction({ mail }: { mail: Mail }) {
  if (mail.direction === "sent") return <StatusBadge tone="primary">보낸 메일</StatusBadge>;
  if (mail.direction === "received") return <StatusBadge tone="neutral">받은 메일</StatusBadge>;
  return <StatusBadge tone="neutral">{mail.direction === "other" ? "기타" : "방향 확인 전"}</StatusBadge>;
}

/**
 * One conversation (UX-09). Messages oldest → newest; the newest is open, older ones open on tap. The body is read in the
 * app (stored inert text, RichText — no HTML, no scripts, no remote images); Gmail is a secondary link. The body wraps to the
 * column; only a wide table scrolls inside its own box, never the page.
 */
export default function MailThread({ thread, onBack, renderAttachments, renderCompose }: { thread: Thread; onBack: () => void; renderAttachments: (mail: Mail, detail: Detail, reload: () => void) => ReactNode; renderCompose: (mail: Mail) => ReactNode }) {
  const latest = thread.messages[thread.messages.length - 1];
  const [open, setOpen] = useState<Set<string>>(() => new Set([latest.messageId]));
  const [loads, setLoads] = useState<Record<string, Load>>(() => ({ [latest.messageId]: { phase: "loading" } }));
  const fetchDetail = (id: string) => {
    fetch(`/api/gmail/project-messages/${encodeURIComponent(id)}`, { cache: "no-store", credentials: "same-origin" })
      .then(async r => { const d = await r.json().catch(() => ({})) as Detail & { code?: string }; if (!r.ok) throw new Error(d.code ?? "gmail_source_missing"); setLoads(c => ({ ...c, [id]: { phase: "ready", data: d } })); })
      .catch((e: Error) => setLoads(c => ({ ...c, [id]: { phase: "failed", code: e.message } })));
  };
  const load = (id: string) => { setLoads(c => ({ ...c, [id]: { phase: "loading" } })); fetchDetail(id); };
  // The newest mail starts in "loading" (initial state); fetching it here only sets state when the response arrives.
  useEffect(() => { fetchDetail(latest.messageId); }, [latest.messageId]);
  const toggle = (id: string) => setOpen(c => { const n = new Set(c); if (n.has(id)) n.delete(id); else { n.add(id); if (!loads[id]) load(id); } return n; });
  return <div className="v2-mail-thread" aria-labelledby="mail-thread-h">
    <button type="button" className="v2-back v2-link-btn" onClick={onBack}>‹ 메일 목록</button>
    <header className="v2-mail-thread-head">
      <h3 id="mail-thread-h" className="v2-h2 v2-break-any">{thread.subject || "(제목 없음)"}</h3>
      <p className="v2-meta v2-num" style={{ margin: 0 }}>{thread.messages.length > 1 ? `대화 ${thread.messages.length}건 · ` : ""}{CATEGORY_LABEL[latest.category] ?? latest.category} · 최근 {fullWhen(thread.latestAt)}</p>
    </header>
    <ol className="v2-mail-msgs">{thread.messages.map((m, i) => {
      const isOpen = open.has(m.messageId), state = loads[m.messageId];
      const shown = state?.phase === "ready" ? {...m,...state.data.message} : m;
      const who = person(shown.direction === "sent" ? shown.to?.[0] : shown.from);
      return <li key={m.messageId} className="v2-mail-msg" data-open={isOpen || undefined}>
        <button type="button" className="v2-mail-msg-head" aria-expanded={isOpen} aria-controls={`msg-${m.messageId}`} onClick={() => toggle(m.messageId)}>
          <span className="v2-mail-msg-who"><Direction mail={shown} />{who ? <b className="v2-break-any">{shown.direction === "sent" ? `받는 사람 ${who}` : who}</b> : <span className="v2-meta">{thread.messages.length > 1 ? `${i + 1}번째 메일` : "메일"}</span>}</span>
          <span className="v2-meta v2-num">{fullWhen(m.receivedAt)}{m.hasAttachment ? " · 첨부" : ""}</span>
          {!isOpen && m.snippet && <span className="v2-meta v2-clamp-2 v2-mail-snippet">{m.snippet}</span>}
        </button>
        <div id={`msg-${m.messageId}`} className="v2-mail-msg-body" hidden={!isOpen}>
          {!state || state.phase === "loading" ? <p role="status" className="v2-meta" style={{ margin: 0 }}>본문을 불러오는 중…</p>
            : state.phase === "failed" ? <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>{gmailErrorText(state.code)} <button type="button" className="v2-link-btn" onClick={() => load(m.messageId)}>다시 시도</button> <a href={m.originalUrl} target="_blank" rel="noopener noreferrer">Gmail에서 열기</a></p>
            : <>
              <div className="v2-mail-body">{state.data.message.body?.trim() ? <RichText text={state.data.message.body} /> : <p className="v2-meta" style={{ margin: 0 }}>저장된 본문이 없습니다. Gmail 원문에서 확인해 주세요.</p>}</div>
              {state.data.bodyMayBeTruncated && <p className="v2-meta">앱에 저장된 본문은 일부일 수 있습니다. 전체 내용은 아래 Gmail 원문에서 확인해 주세요.</p>}
              <section className="v2-mail-attach" aria-label="첨부">
                {state.data.attachments.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}><Paperclip size={13} aria-hidden="true" /> 첨부 없음</p>
                  : renderAttachments(m, state.data, () => load(m.messageId))}
              </section>
              <div className="v2-mail-actions">
                <Link href={`/library/${encodeURIComponent(state.data.message.libraryId)}`} className="v2-btn v2-btn-ghost"><FileText size={15} aria-hidden="true" />자료함 원문</Link>
                <a href={m.originalUrl} target="_blank" rel="noopener noreferrer" className="v2-btn v2-btn-ghost" aria-label="Gmail에서 열기 (새 창)"><ExternalLink size={15} aria-hidden="true" />Gmail</a>
              </div>
              <p className="v2-meta" style={{ margin: 0 }}>이 메일은 자료함에도 같은 원문으로 한 번 저장돼 있습니다(중복 아님).</p>
              {renderCompose(m)}
            </>}
        </div>
      </li>;
    })}</ol>
  </div>;
}
