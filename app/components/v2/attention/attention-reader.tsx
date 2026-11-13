"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import AttentionSheet, { AllowDeleteSheet, SheetRow, TopLayer } from "./attention-sheet";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronUp, Clock, Code2, EyeOff, ImageIcon, Mail, Moon, Paperclip, Sun, Sunrise, Sunset, Trash2 } from "lucide-react";
import {
  AttentionError, attentionApi, CATEGORY_LABEL, markOpened, peekSummary, subscribeSummary, fullTime, openInGmail, snoozePresets, type MailContent, type MailItem,
} from "./attention-api";

type Load = { phase: "loading" } | { phase: "ready"; data: MailContent } | { phase: "failed"; status: number; code: string };
type Props = {
  messageId: string; item: MailItem | null; position: { index: number; total: number } | null; triage: boolean;
  onPrev: (() => void) | null; onNext: (() => void) | null; onClose: () => void;
  onChanged: (item: MailItem, action: "acknowledge" | "hide" | "snooze" | "trash") => void;
  /** The mail was deleted, trashed or marked spam in Gmail (the server has hidden it). */
  onGone?: (messageId: string) => void;
};

/** The sender's HTML on a white "paper" card in both themes: a mail's own colours are never inverted (dark rule). */
/**
 * Dark mode (2026-11-12 review: a white page inside the dark app glared): the mail is shown dark like Gmail's app does —
 * the page is inverted and hue-rotated so text stays readable and hues stay recognisable, and pictures are inverted back
 * so photos and logos keep their real colours. "Original colours" shows the sender's design untouched.
 */
const DARK_MAIL_CSS = "html{background:#1b1d25!important}body{filter:invert(.9) hue-rotate(180deg);background:#fff}img,video,picture,svg,[style*=background-image],[background]{filter:invert(1) hue-rotate(180deg)}";
function frameDocument(html: string, images: boolean, dark: boolean) {
  const body = images ? html.replace(/\sdata-remote-src="/g, ' src="') : html;
  const csp = `default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:${images ? " https: http:" : ""}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><base target="_blank"><style>html,body{margin:0;background:#fff;color:#1c1b19}${dark ? DARK_MAIL_CSS : ""}body{padding:16px;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans KR",sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}img:not([src]){min-height:24px;background:repeating-linear-gradient(135deg,#efeae2 0 8px,#f5f1ea 8px 16px)}a{color:#0b57d0}pre{white-space:pre-wrap}</style></head><body>${body}</body></html>`;
}

export default function AttentionReader({ messageId, item, position, triage, onPrev, onNext, onClose, onChanged, onGone }: Props) {
  const [load, setLoad] = useState<Load>({ phase: "loading" });
  const [showRaw, setShowRaw] = useState(false);
  const [imagesChoice, setImages] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<null | "acknowledge" | "hide" | "snooze" | "trash">(null);
  const [confirmed, setConfirmed] = useState(Boolean(item?.confirmed));
  // One popover at a time above the action bar: the snooze choices, or the hide confirmation (hiding can't be undone here).
  const [menu, setMenu] = useState<null | "snooze" | "hide" | "trash">(null);
  const canDelete = useSyncExternalStore(subscribeSummary, () => Boolean(peekSummary()?.canDelete), () => false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);

  const fetchContent = useCallback(() => attentionApi.content(messageId).then(data => setLoad({ phase: "ready", data }))
    .catch(e => setLoad({ phase: "failed", status: e instanceof AttentionError ? e.status : 0, code: e instanceof AttentionError ? e.code : "network" })), [messageId]);
  useEffect(() => { void fetchContent(); markOpened(messageId); }, [fetchContent, messageId]);
  const retry = () => { setLoad({ phase: "loading" }); void fetchContent(); };
  const gone = load.phase === "failed" && load.code === "gmail_source_missing";
  useEffect(() => { if (gone) onGone?.(messageId); }, [gone, messageId, onGone]);
  useEffect(() => { document.querySelector<HTMLElement>(".v2-na-reader h1")?.focus({ preventScroll: true }); }, [messageId]);

  const data = load.phase === "ready" ? load.data : null;
    // Promotions hide remote images by default (tracking); other mail shows them unless the user turns them off.
  const images = imagesChoice ?? (data ? data.category !== "promotions" : false);
  const [originalColors, setOriginalColors] = useState(false);
  const darkApp = typeof document !== "undefined" && document.documentElement.dataset.theme !== "light";
  const darkMail = darkApp && !originalColors;
  const srcDoc = useMemo(() => data?.html ? frameDocument(data.html, images, darkMail) : null, [data, images, darkMail]);
  // While a mail is open the app dock steps aside (phones): the reader's own bar takes its place instead of stacking on it.
  useEffect(() => { const html = document.documentElement; html.dataset.reader = "1"; return () => { delete html.dataset.reader; }; }, []);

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

  const act = async (action: "acknowledge" | "hide" | "snooze" | "trash", until?: number) => {
    setBusy(action); setNote(null);
    try {
      const r = action === "acknowledge" ? await attentionApi.acknowledge(messageId) : action === "hide" ? await attentionApi.hide(messageId)
        : action === "trash" ? await attentionApi.trash(messageId) : await attentionApi.snooze(messageId, until!);
      if (action === "acknowledge") setConfirmed(true);
      setMenu(null);
      setNote({ text: action === "acknowledge" ? "Confirmed." : action === "hide" ? "Hidden from Attention. Nothing changed in Gmail." : action === "trash" ? "Moved to Gmail’s Trash." : "Snoozed. It comes back then." });
      onChanged(r.item, action);
    } catch (e) {
      setNote({ text: e instanceof AttentionError && e.status === 401 ? "Your session has ended. Sign in again."
        : e instanceof AttentionError && e.code === "gmail_scope_insufficient" && action === "trash" ? "Deleting needs Gmail edit access. Turn it on in Settings › Gmail."
        : action === "trash" ? "Couldn’t move it to Gmail’s Trash. Nothing was deleted. Try again." : "Couldn’t save. Try again.", error: true });
    } finally { setBusy(null); }
  };

  const closeMenu = useCallback(() => setMenu(null), []);

  const original = () => {
    const url = data?.originalUrl ?? item?.originalUrl;
    if (!url) return;
    const how = openInGmail(url, data?.subject ?? item?.subject ?? "");
    if (how === "app") setNote({ text: "Opening Gmail… The subject is copied, so you can paste it into Gmail search if the app doesn’t open this mail." });
  };

  const subject = data?.subject ?? item?.subject ?? "";
  const from = data?.from ?? (item ? { name: item.sender, email: item.senderEmail } : null);
  const receivedAt = data?.receivedAt ?? item?.receivedAt;

  const category = data?.category ?? item?.category ?? "general";
  const blockedImages = Boolean(data && data.images.remote > 0 && !images);

  return <article className="v2-na-reader" aria-labelledby="na-subject" data-triage={triage || undefined}>
    <div className="v2-na-reader-bar">
      <button type="button" className="v2-link-btn v2-na-back" onClick={onClose}><ChevronLeft size={20} aria-hidden="true" />{triage ? "Done" : "Attention"}</button>
      {position && <span className="v2-meta v2-num v2-na-pos" aria-label={`${position.index + 1} of ${position.total}`}>{position.index + 1} / {position.total}</span>}
      <span className="v2-na-reader-nav">
        <button type="button" className="v2-icon-btn" aria-label="Previous mail" disabled={!onPrev} onClick={() => onPrev?.()}><ChevronUp size={18} aria-hidden="true" /></button>
        <button type="button" className="v2-icon-btn" aria-label="Next mail" disabled={!onNext} onClick={() => onNext?.()}><ChevronDown size={18} aria-hidden="true" /></button>
      </span>
      {triage && position && <span className="v2-na-progress" aria-hidden="true"><i style={{ transform: `scaleX(${(position.index + 1) / position.total})` }} /></span>}
    </div>

    <header className="v2-na-reader-head">
      <span className="v2-na-tag" data-cat={category}>{CATEGORY_LABEL[category] ?? "Other"}</span>
      <h1 id="na-subject" className="v2-na-reader-subject" tabIndex={-1}>{subject || (load.phase === "loading" ? "Loading…" : "(No subject)")}</h1>
      {from && <div className="v2-na-from">
        <span className="v2-na-avatar" data-cat={category} aria-hidden="true">{(from.name || from.email || "?").trim().slice(0, 1).toUpperCase()}</span>
        <span className="v2-na-from-text"><strong>{from.name || from.email}</strong>{from.name && from.email && <span className="v2-meta">{from.email}</span>}</span>
        {receivedAt && <time className="v2-meta v2-num v2-na-when" dateTime={new Date(receivedAt).toISOString()}>{fullTime(receivedAt)}</time>}
      </div>}
    </header>

    {load.phase === "loading" && <div className="v2-na-paper v2-na-paper-loading" aria-busy="true"><span className="v2-sr-only" role="status">Loading mail…</span></div>}
    {load.phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert">
      {load.status === 401 ? <>Your session has ended. <a href="/auth/login?returnTo=%2Fattention">Sign in again</a></>
        : load.code === "gmail_source_missing" || load.status === 404 ? <>This mail is no longer in Gmail.</>
        : ["gmail_auth_expired", "gmail_scope_insufficient", "gmail_not_connected"].includes(load.code) ? <>Reconnect Gmail to read this mail. <Link href="/api/gmail/connect" prefetch={false}>Reconnect</Link></>
        : <>Couldn’t load this mail. <button type="button" className="v2-link-btn" onClick={retry}>Try again</button></>}
    </p>}

    {blockedImages && <p className="v2-na-inline-note"><ImageIcon size={15} aria-hidden="true" /><span>Images hidden to block tracking.</span><button type="button" className="v2-link-btn" onClick={() => setImages(true)}>Show images</button></p>}

    {data && srcDoc && darkApp && <div className="v2-na-paper-tools"><button type="button" className="v2-na-colors" aria-pressed={originalColors} onClick={() => setOriginalColors(v => !v)}>{originalColors ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}{originalColors ? "Dark view" : "Original colours"}</button></div>}
    {data && (srcDoc
      ? <div className="v2-na-paper" data-dark={darkMail || undefined}><iframe ref={frame} title={`Mail: ${subject}`} className="v2-na-frame" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={srcDoc} onLoad={onFrameLoad} /></div>
      : <div className="v2-na-paper v2-na-paper-text">{data.text || "(No text in this mail.)"}</div>)}
    {data?.bodyMayBeTruncated && <p className="v2-meta">This is a long mail; only the first part is shown. Open the original for the rest.</p>}
    {data && data.attachments.length > 0 && <ul className="v2-na-attach" aria-label="Attachments">{data.attachments.map((a, i) => <li key={i}><Paperclip size={14} aria-hidden="true" /><span>{a.filename}</span></li>)}</ul>}
    {/* The cleanup is reported, quietly, after the mail: it matters only when someone wonders what was removed. */}
    {data && data.cleaned.count > 0 && <div className="v2-na-cleaned">
      <p className="v2-meta"><Code2 size={13} aria-hidden="true" />{data.cleaned.count === 1 ? "1 piece" : `${data.cleaned.count} pieces`} of hidden code removed from the top.
        {data.cleaned.removedPreview && <> <button type="button" className="v2-link-btn" aria-expanded={showRaw} onClick={() => setShowRaw(v => !v)}>{showRaw ? "Hide" : "View"}</button></>}</p>
      {showRaw && data.cleaned.removedPreview && <pre className="v2-na-raw">{data.cleaned.removedPreview}</pre>}
    </div>}
    {note && <p className={note.error ? "v2-alert v2-alert-danger" : "v2-meta v2-na-note-line"} role={note.error ? "alert" : "status"}>{note.text}</p>}

    {/* One action bar: three secondary tools and the primary Confirm. */}
    {/* At the app root (TopLayer) so it can take the dock's place; inside the screen a containing block kept it inline. */}
    <TopLayer><div className="v2-na-actions">
      <div className="v2-na-tools">
        <button type="button" className="v2-na-tool" aria-expanded={menu === "snooze"} disabled={Boolean(busy)} onClick={() => setMenu(m => m === "snooze" ? null : "snooze")}><Clock size={19} aria-hidden="true" /><span>Later</span></button>
        <button type="button" className="v2-na-tool" aria-expanded={menu === "hide"} disabled={Boolean(busy)} onClick={() => setMenu(m => m === "hide" ? null : "hide")}><EyeOff size={19} aria-hidden="true" /><span>Hide</span></button>
        <button type="button" className="v2-na-tool" aria-expanded={menu === "trash"} disabled={Boolean(busy)} onClick={() => setMenu(m => m === "trash" ? null : "trash")}><Trash2 size={19} aria-hidden="true" /><span>Delete</span></button>
        <button type="button" className="v2-na-tool" disabled={!data && !item} onClick={original}><Mail size={19} aria-hidden="true" /><span>Gmail</span><span className="v2-sr-only"> (open the original)</span></button>
      </div>
      <button type="button" className={confirmed ? "v2-btn v2-btn-soft v2-na-confirm" : "v2-btn v2-btn-primary v2-na-confirm"} aria-pressed={confirmed} disabled={confirmed || busy === "acknowledge"} aria-busy={busy === "acknowledge" || undefined} onClick={() => void act("acknowledge")}>
        <Check size={18} aria-hidden="true" />{confirmed ? "Confirmed" : busy === "acknowledge" ? "Saving…" : "Confirm"}</button>
    </div></TopLayer>

    {/* Sheets (2026-11-12 redesign): one clear question each, with what will happen and how to undo it. */}
    <AttentionSheet open={menu === "snooze"} onClose={closeMenu} icon={Clock} tone="info" labelledBy="sheet-later" title="Remind me later"
      description="It leaves Attention until then, then comes back to the top.">
      <div className="v2-sheet-choices">{snoozePresets().map(p => <SheetRow key={p.key} icon={p.key === "evening" ? Sunset : p.key === "morning" ? Sunrise : CalendarDays} title={p.label} detail={p.detail} disabled={Boolean(busy)} onClick={() => void act("snooze", p.until)} />)}</div>
    </AttentionSheet>
    <AttentionSheet open={menu === "hide"} onClose={closeMenu} icon={EyeOff} tone="neutral" labelledBy="sheet-hide" title="Hide this mail?"
      description="It leaves Attention for good. Nothing changes in Gmail."
      footer={<><button type="button" className="v2-sheet-btn" data-kind="primary" data-autofocus="" disabled={Boolean(busy)} onClick={() => void act("hide")}><EyeOff size={18} aria-hidden="true" />{busy === "hide" ? "Hiding…" : "Hide from Attention"}</button>
        <button type="button" className="v2-sheet-btn" data-kind="quiet" onClick={closeMenu}>Cancel</button></>} />
    <AttentionSheet open={menu === "trash" && canDelete} onClose={closeMenu} icon={Trash2} tone="danger" labelledBy="sheet-delete" title="Delete this mail?"
      description={<>It moves to Gmail’s Trash. You can undo right after, or restore it in Gmail for 30 days.</>}
      footer={<><button type="button" className="v2-sheet-btn" data-kind="danger" data-autofocus="" disabled={Boolean(busy)} aria-busy={busy === "trash" || undefined} onClick={() => void act("trash")}><Trash2 size={18} aria-hidden="true" />{busy === "trash" ? "Deleting…" : "Delete"}</button>
        <button type="button" className="v2-sheet-btn" data-kind="quiet" onClick={closeMenu}>Cancel</button></>}>
      <div className="v2-sheet-mail"><span className="v2-na-avatar" data-cat={category} aria-hidden="true">{(from?.name || from?.email || "?").trim().slice(0, 1).toUpperCase()}</span>
        <span><strong>{subject || "(No subject)"}</strong><span>{from?.name || from?.email}</span></span></div>
    </AttentionSheet>
    <AllowDeleteSheet open={menu === "trash" && !canDelete} onClose={closeMenu} returnTo={`/attention?m=${messageId}`} busy={Boolean(busy)} onHide={() => void act("hide")} />
  </article>;
}
