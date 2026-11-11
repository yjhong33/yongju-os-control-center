"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronLeft, ChevronUp, Clock, Code2, EyeOff, ImageIcon, Mail, Paperclip } from "lucide-react";
import {
  AttentionError, attentionApi, CATEGORY_LABEL, fullTime, openInGmail, snoozePresets, type MailContent, type MailItem,
} from "./attention-api";

type Load = { phase: "loading" } | { phase: "ready"; data: MailContent } | { phase: "failed"; status: number; code: string };
type Props = {
  messageId: string; item: MailItem | null; position: { index: number; total: number } | null; triage: boolean;
  onPrev: (() => void) | null; onNext: (() => void) | null; onClose: () => void;
  onChanged: (item: MailItem, action: "acknowledge" | "hide" | "snooze") => void;
};

/** The sender's HTML on a white "paper" card in both themes: a mail's own colours are never inverted (dark rule). */
function frameDocument(html: string, images: boolean) {
  const body = images ? html.replace(/\sdata-remote-src="/g, ' src="') : html;
  const csp = `default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:${images ? " https: http:" : ""}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><base target="_blank"><style>html,body{margin:0;background:#fff;color:#1c1b19}body{padding:16px;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans KR",sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}img:not([src]){min-height:24px;background:repeating-linear-gradient(135deg,#efeae2 0 8px,#f5f1ea 8px 16px)}a{color:#0b57d0}pre{white-space:pre-wrap}</style></head><body>${body}</body></html>`;
}

export default function AttentionReader({ messageId, item, position, triage, onPrev, onNext, onClose, onChanged }: Props) {
  const [load, setLoad] = useState<Load>({ phase: "loading" });
  const [showRaw, setShowRaw] = useState(false);
  const [imagesChoice, setImages] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<null | "acknowledge" | "hide" | "snooze">(null);
  const [confirmed, setConfirmed] = useState(Boolean(item?.confirmed));
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);

  const fetchContent = useCallback(() => attentionApi.content(messageId).then(data => setLoad({ phase: "ready", data }))
    .catch(e => setLoad({ phase: "failed", status: e instanceof AttentionError ? e.status : 0, code: e instanceof AttentionError ? e.code : "network" })), [messageId]);
  useEffect(() => { void fetchContent(); }, [fetchContent]);
  const retry = () => { setLoad({ phase: "loading" }); void fetchContent(); };
  useEffect(() => { document.querySelector<HTMLElement>(".v2-na-reader h1")?.focus({ preventScroll: true }); }, [messageId]);

  const data = load.phase === "ready" ? load.data : null;
  const promotions = (data?.category ?? item?.category) === "promotions";
  // Promotions hide remote images by default (tracking); other mail shows them unless the user turns them off.
  const images = imagesChoice ?? (data ? data.category !== "promotions" : false);
  const srcDoc = useMemo(() => data?.html ? frameDocument(data.html, images) : null, [data, images]);

  // Size the frame to its content (same-origin srcdoc, scripts disabled) and scale wide 600px newsletters to fit.
  const fit = useCallback(() => {
    const el = frame.current, doc = el?.contentDocument;
    if (!el || !doc?.body) return;
    doc.body.style.zoom = "";
    const width = el.clientWidth, wide = doc.documentElement.scrollWidth;
    if (wide > width + 4) doc.body.style.zoom = String(Math.max(0.5, width / wide));
    // Collapse first: the frame's own height is a floor for scrollHeight, so measuring at full height never shrinks.
    el.style.height = "0px";
    el.style.height = `${Math.max(120, Math.ceil(doc.documentElement.scrollHeight))}px`;
  }, []);
  const onFrameLoad = () => {
    fit();
    const doc = frame.current?.contentDocument;
    doc?.querySelectorAll("img").forEach(img => img.addEventListener("load", fit, { once: true }));
  };
  useEffect(() => { window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit); }, [fit]);

  const act = async (action: "acknowledge" | "hide" | "snooze", until?: number) => {
    setBusy(action); setNote(null);
    try {
      const r = action === "acknowledge" ? await attentionApi.acknowledge(messageId) : action === "hide" ? await attentionApi.hide(messageId) : await attentionApi.snooze(messageId, until!);
      if (action === "acknowledge") setConfirmed(true);
      setSnoozeOpen(false);
      setNote({ text: action === "acknowledge" ? "Confirmed." : action === "hide" ? "Hidden from Attention. Gmail is unchanged." : "We’ll bring it back then." });
      onChanged(r.item, action);
    } catch (e) {
      setNote({ text: e instanceof AttentionError && e.status === 401 ? "Your session has ended. Sign in again." : "Couldn’t save. Try again.", error: true });
    } finally { setBusy(null); }
  };

  const original = () => {
    const url = data?.originalUrl ?? item?.originalUrl;
    if (!url) return;
    const how = openInGmail(url, data?.subject ?? item?.subject ?? "");
    if (how === "app") setNote({ text: "Gmail 앱으로 여는 중… 제목을 복사해 두었어요. 앱에서 바로 안 열리면 검색에 붙여 넣으세요." });
  };

  const subject = data?.subject ?? item?.subject ?? "";
  const from = data?.from ?? (item ? { name: item.sender, email: item.senderEmail } : null);
  const receivedAt = data?.receivedAt ?? item?.receivedAt;

  return <article className="v2-na-reader" aria-labelledby="na-subject">
    <div className="v2-na-reader-bar">
      <button type="button" className="v2-link-btn v2-na-back" onClick={onClose}><ChevronLeft size={20} aria-hidden="true" />{triage ? "Triage 종료" : "Attention"}</button>
      {position && <span className="v2-meta v2-num" aria-label={`${position.index + 1} of ${position.total}`}>{position.index + 1} / {position.total}</span>}
      <span className="v2-na-reader-nav">
        <button type="button" className="v2-icon-btn" aria-label="Previous mail" disabled={!onPrev} onClick={() => onPrev?.()}><ChevronUp size={18} aria-hidden="true" /></button>
        <button type="button" className="v2-icon-btn" aria-label="Next mail" disabled={!onNext} onClick={() => onNext?.()}><ChevronDown size={18} aria-hidden="true" /></button>
      </span>
    </div>

    <header className="v2-na-reader-head">
      <span className="v2-na-tags">
        <span className="v2-na-tag" data-cat={data?.category ?? item?.category ?? "general"}>{CATEGORY_LABEL[data?.category ?? item?.category ?? "general"] ?? "Other"}</span>
        {promotions && <span className="v2-na-tag" data-cat="note">배지에 포함 안 됨</span>}
      </span>
      <h1 id="na-subject" className="v2-na-reader-subject" tabIndex={-1}>{subject || (load.phase === "loading" ? "Loading…" : "(No subject)")}</h1>
      {from && <div className="v2-na-from">
        <span className="v2-na-avatar" data-cat={data?.category ?? item?.category} aria-hidden="true">{(from.name || from.email || "?").trim().slice(0, 1).toUpperCase()}</span>
        <span className="v2-na-from-text"><strong>{from.name || from.email}</strong>{from.name && from.email && <span className="v2-meta">{from.email}</span>}</span>
        {receivedAt && <span className="v2-meta v2-num">{fullTime(receivedAt)}</span>}
      </div>}
    </header>

    {load.phase === "loading" && <div className="v2-na-paper v2-na-paper-loading" aria-busy="true"><span className="v2-sr-only" role="status">Loading mail…</span></div>}
    {load.phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert">
      {load.status === 401 ? <>Your session has ended. <a href="/auth/login?returnTo=%2Fattention">Sign in again</a></>
        : load.code === "gmail_source_missing" || load.status === 404 ? <>This mail is no longer in Gmail.</>
        : ["gmail_auth_expired", "gmail_scope_insufficient", "gmail_not_connected"].includes(load.code) ? <>Reconnect Gmail to read this mail. <Link href="/api/gmail/connect" prefetch={false}>Reconnect</Link></>
        : <>본문을 불러오지 못했어요. <button type="button" className="v2-link-btn" onClick={retry}>다시 시도</button></>}
    </p>}

    {data && data.cleaned.count > 0 && <section className="v2-na-note" aria-label="Hidden code">
      <Code2 size={16} aria-hidden="true" />
      <p>본문 앞 숨은 코드 {data.cleaned.count}곳을 숨겼어요.</p>
      {data.cleaned.removedPreview && <button type="button" className="v2-btn v2-na-note-btn" aria-expanded={showRaw} onClick={() => setShowRaw(v => !v)}>{showRaw ? "닫기" : "숨긴 코드 보기"}</button>}
      {showRaw && data.cleaned.removedPreview && <pre className="v2-na-raw">{data.cleaned.removedPreview}</pre>}
    </section>}
    {data && data.images.remote > 0 && !images && <section className="v2-na-note" aria-label="Images">
      <ImageIcon size={16} aria-hidden="true" />
      <p>{promotions ? "광고 메일의 외부 이미지는 추적 방지를 위해 가려 두었어요." : "외부 이미지를 가려 두었어요."}</p>
      <button type="button" className="v2-btn v2-na-note-btn" onClick={() => setImages(true)}>이미지 표시</button>
    </section>}

    {data && (srcDoc
      ? <div className="v2-na-paper"><iframe ref={frame} title={`Mail: ${subject}`} className="v2-na-frame" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={srcDoc} onLoad={onFrameLoad} /></div>
      : <div className="v2-na-paper v2-na-paper-text">{data.text || "(No text in this mail.)"}</div>)}
    {data?.bodyMayBeTruncated && <p className="v2-meta">긴 메일이라 일부만 보여요. 전체는 원문 보기에서 확인하세요.</p>}
    {data && data.attachments.length > 0 && <ul className="v2-na-attach" aria-label="Attachments">{data.attachments.map((a, i) => <li key={i}><Paperclip size={14} aria-hidden="true" /><span>{a.filename}</span></li>)}</ul>}

    <section className="v2-na-more" aria-label="More actions">
      <button type="button" className="v2-btn v2-btn-ghost" aria-expanded={snoozeOpen} disabled={Boolean(busy)} onClick={() => setSnoozeOpen(v => !v)}><Clock size={16} aria-hidden="true" />나중에</button>
      <button type="button" className="v2-btn v2-btn-ghost" disabled={Boolean(busy)} onClick={() => void act("hide")}><EyeOff size={16} aria-hidden="true" />Attention에서 숨기기</button>
      {snoozeOpen && <div className="v2-na-snooze" role="group" aria-label="Remind me">{snoozePresets().map(p => <button key={p.key} type="button" className="v2-chip" disabled={Boolean(busy)} onClick={() => void act("snooze", p.until)}>{p.label}</button>)}</div>}
    </section>
    {note && <p className={note.error ? "v2-alert v2-alert-danger" : "v2-meta"} role={note.error ? "alert" : "status"}>{note.text}</p>}

    <div className="v2-na-actions">
      <button type="button" className="v2-btn v2-na-original" onClick={original} disabled={!data && !item}><Mail size={17} aria-hidden="true" />원문 보기<span className="v2-sr-only"> in Gmail</span></button>
      <button type="button" className={confirmed ? "v2-btn v2-btn-soft v2-na-confirm" : "v2-btn v2-btn-primary v2-na-confirm"} aria-pressed={confirmed} disabled={confirmed || busy === "acknowledge"} aria-busy={busy === "acknowledge" || undefined} onClick={() => void act("acknowledge")}>
        <Check size={17} aria-hidden="true" />{confirmed ? "Confirmed" : busy === "acknowledge" ? "Saving…" : "Confirm"}</button>
    </div>
  </article>;
}
