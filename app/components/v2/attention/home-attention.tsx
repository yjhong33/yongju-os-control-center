"use client";
import { useT } from "@/app/components/v2/settings/preferences";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CaretDown, CaretRight, CaretUp, Tray } from "@phosphor-icons/react/ssr";
import { Check, RotateCcw } from "lucide-react";
import { announceAttentionChange, ATTENTION_CHANGED, attentionApi, isRead, noteMailScope, openedSet, peekCanDelete, rowTime, subscribeCanDelete, type MailboxPage, type MailItem } from "./attention-api";
import { AllowDeleteSheet, TopLayer } from "./attention-sheet";
import SwipeRow from "./swipe-row";

const HIDE_KEY = "yj-home-attention-collapsed";
const readCollapsed = () => { try { return localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; } };
const SHOWN = 3;

/**
 * Home "Needs Attention" (user requests 2026-11-12: simpler, can be hidden, opens the Attention tab; rows swipe like iOS Mail).
 * One read, the same one the Attention tab uses (Promotions excluded), so the count equals the dock badge. Up to three
 * rows; a tap opens the in-app reader, the heading opens the tab. Swiping a row left reveals Confirm and Delete; a long
 * swipe deletes at once, with Undo. Delete needs the opt-in Gmail edit access; without it the explanation sheet opens.
 * The same actions exist in the reader as buttons, so nothing depends on the gesture.
 */
export default function HomeAttention({ read, retry, error }: { read: MailboxPage | null; retry?: () => void; error: number | null }) {
  const t = useT();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [openId, setOpenId] = useState<string | null>(null);
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<{ text: string; undo?: string; error?: boolean } | null>(null);
  const [allowFor, setAllowFor] = useState<string | null>(null);
  const canDelete = useSyncExternalStore(subscribeCanDelete, peekCanDelete, () => false);
  useEffect(() => { noteMailScope(read?.sync?.scope); }, [read]);
  const toggle = () => setCollapsed(value => { const next = !value; try { localStorage.setItem(HIDE_KEY, next ? "1" : "0"); } catch { /* optional */ } return next; });
  // Confirming or snoozing elsewhere (Attention tab, reader) re-reads Home's list.
  useEffect(() => { if (!retry) return; window.addEventListener(ATTENTION_CHANGED, retry); return () => window.removeEventListener(ATTENTION_CHANGED, retry); }, [retry]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), toast.undo ? 6000 : 3200); return () => window.clearTimeout(timer); }, [toast]);
  // Any tap outside an open row closes it (iOS behaviour).
  useEffect(() => {
    if (!openId) return;
    const close = (event: PointerEvent) => { if (!(event.target as Element).closest?.(`[data-swipe-id="${CSS.escape(openId)}"]`)) setOpenId(null); };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [openId]);

  const drop = (id: string, on: boolean) => setGone(set => { const next = new Set(set); if (on) next.add(id); else next.delete(id); return next; });
  const confirm = async (item: MailItem) => {
    setOpenId(null); drop(item.messageId, true);
    try { await attentionApi.acknowledge(item.messageId); announceAttentionChange(); setToast({ text: "Confirmed" }); }
    catch { drop(item.messageId, false); setToast({ text: "Couldn’t save. Try again.", error: true }); }
  };
  const remove = async (item: MailItem) => {
    setOpenId(null);
    if (!canDelete) { setAllowFor(item.messageId); return; }
    drop(item.messageId, true);
    try { await attentionApi.trash(item.messageId); announceAttentionChange(); setToast({ text: "Moved to Gmail Trash", undo: item.messageId }); }
    catch { drop(item.messageId, false); setToast({ text: "Couldn’t delete. Nothing changed.", error: true }); }
  };
  const undo = async (id: string) => {
    setToast({ text: "Restoring…" });
    try { await attentionApi.untrash(id); drop(id, false); announceAttentionChange(); setToast({ text: "Restored" }); }
    catch { setToast({ text: "Couldn’t undo. Restore it from Gmail Trash.", error: true }); }
  };
  const hideHere = async (id: string) => {
    setAllowFor(null); drop(id, true);
    try { await attentionApi.hide(id); announceAttentionChange(); setToast({ text: "Hidden from Attention" }); }
    catch { drop(id, false); setToast({ text: "Couldn’t save. Try again.", error: true }); }
  };

  const count = read?.state === "not_connected" ? 0 : read?.summary.total ?? 0;
  const [opened] = useState(openedSet);
  const rows = read ? [...(read.pinned ?? []), ...read.items].filter(item => !gone.has(item.messageId)).slice(0, SHOWN) : [];
  const head = <div className="v2-home-sec-head v2-home-na-head">
    <Link href="/attention" className="v2-home-na-title">
      <h2 id="na-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="amber" aria-hidden="true"><Tray size={16} weight="duotone" /></span>{t("Needs Attention", "확인할 메일")}</h2>
      {count > 0 && <span className="v2-home-na-count v2-num" aria-label={`${count} to confirm`}>{count > 99 ? "99+" : count}</span>}
      <CaretRight size={13} weight="bold" aria-hidden="true" className="v2-home-na-caret" />
    </Link>
    <button type="button" className="v2-icon-btn v2-home-na-toggle" aria-expanded={!collapsed} aria-controls="home-na-list" aria-label={collapsed ? t("Show Needs Attention", "확인할 메일 펼치기") : t("Hide Needs Attention", "확인할 메일 접기")} onClick={toggle}>
      {collapsed ? <CaretDown size={16} weight="bold" aria-hidden="true" /> : <CaretUp size={16} weight="bold" aria-hidden="true" />}
    </button>
  </div>;

  const toastEl = <div className="v2-na-toast" role="status" aria-live="polite" data-show={toast ? "" : undefined} data-action={toast?.undo ? "" : undefined} data-error={toast?.error || undefined}>
    {toast && <>{toast.error ? null : <Check size={16} aria-hidden="true" />}<span>{toast.text}</span>{toast.undo && <button type="button" className="v2-na-toast-undo" onClick={() => void undo(toast.undo!)}><RotateCcw size={15} aria-hidden="true" />Undo</button>}</>}
  </div>;

  if (collapsed) return <section key="needs-attention" className="v2-home-sec v2-home-left v2-home-na" data-collapsed="" aria-labelledby="na-h">{head}</section>;
  return <section key="needs-attention" className="v2-home-sec v2-home-left v2-home-na" aria-labelledby="na-h">
    {head}
    <div id="home-na-list">
      {error === 401 ? <p className="v2-home-na-empty" role="alert">Your session has ended. <a href="/auth/login?returnTo=%2F">Sign in again</a></p>
        : error ? <p className="v2-home-na-empty" role="alert">Couldn’t load mail. {retry && <button type="button" className="v2-link-btn" onClick={retry}>Try again</button>}</p>
        : !read ? <p className="v2-home-na-empty" role="status">{t("Loading…", "불러오는 중…")}</p>
        : read.state === "not_connected" ? <p className="v2-home-na-empty">{t("Gmail isn’t connected.", "Gmail을 연결하면 확인할 메일이 여기 모여요.")} <Link href="/api/gmail/connect" prefetch={false}>{t("Connect", "연결하기")}</Link></p>
        : rows.length === 0 ? <p className="v2-home-na-empty">{t("All caught up.", "확인할 메일이 없어요")}</p>
        : <ul className="v2-home-na-list">{rows.map(item => <SwipeRow key={item.messageId} id={item.messageId} open={openId === item.messageId}
            onOpen={() => setOpenId(item.messageId)} onClose={() => setOpenId(id => id === item.messageId ? null : id)}
            onConfirm={() => void confirm(item)} onDelete={() => void remove(item)}>
            <Link href={`/attention?m=${encodeURIComponent(item.messageId)}`} className="v2-home-na-row" data-read={isRead(item, opened) || undefined} draggable={false}>
              <span className="v2-home-na-dot" data-cat={item.category} aria-hidden="true" />
              <span className="v2-home-na-text">
                <span className="v2-home-na-subject">{!isRead(item, opened) && <span className="v2-sr-only">Unread · </span>}{item.subject || "(No subject)"}</span>
                <span className="v2-home-na-meta"><span className="v2-home-na-from">{item.sender || item.senderEmail}</span><span aria-hidden="true">·</span><span className="v2-num">{rowTime(item.receivedAt)}</span></span>
              </span>
            </Link>
          </SwipeRow>)}</ul>}
      {count > SHOWN && <Link href="/attention" className="v2-home-na-more">View all {count}</Link>}
    </div>
    <TopLayer>{toastEl}</TopLayer>
    <AllowDeleteSheet open={allowFor !== null} onClose={() => setAllowFor(null)} returnTo="/" onHide={() => { if (allowFor) void hideHere(allowFor); }} />
  </section>;
}

/** One mail row that slides left to show Confirm and Delete (iOS Mail style). Vertical scrolling stays with the page. */
