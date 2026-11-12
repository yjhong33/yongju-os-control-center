"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CaretDown, CaretRight, CaretUp, Tray } from "@phosphor-icons/react/ssr";
import { ATTENTION_CHANGED, rowTime, type MailboxPage } from "./attention-api";

const HIDE_KEY = "yj-home-attention-collapsed";
const readCollapsed = () => { try { return localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; } };
const SHOWN = 3;

/**
 * Home "Needs Attention" (user request 2026-11-12: simpler, can be hidden, opens the Attention tab).
 * One read, the same one the Attention tab uses: GET /api/gmail/attention?range=all&status=open&category=all&limit=5
 * (Promotions excluded, NA-D2), so the count here equals the dock badge. Up to three rows; a row opens the in-app reader,
 * the heading opens the tab. No confirm buttons, tags or sync controls on Home.
 * Collapsing keeps a one-line bar and is remembered on this device only (a per-device view preference; the account's
 * section order has no hidden flag yet).
 */
export default function HomeAttention({ read, retry, error }: { read: MailboxPage | null; retry?: () => void; error: number | null }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = () => setCollapsed(value => { const next = !value; try { localStorage.setItem(HIDE_KEY, next ? "1" : "0"); } catch { /* optional */ } return next; });
  // Confirming or snoozing elsewhere (Attention tab, reader) re-reads Home's list.
  useEffect(() => { if (!retry) return; window.addEventListener(ATTENTION_CHANGED, retry); return () => window.removeEventListener(ATTENTION_CHANGED, retry); }, [retry]);

  const count = read?.state === "not_connected" ? 0 : read?.summary.total ?? 0;
  const rows = read ? [...(read.pinned ?? []), ...read.items].slice(0, SHOWN) : [];
  const head = <div className="v2-home-sec-head v2-home-na-head">
    <Link href="/attention" className="v2-home-na-title">
      <h2 id="na-h" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="rose" aria-hidden="true"><Tray size={16} weight="duotone" /></span>Needs Attention</h2>
      {count > 0 && <span className="v2-home-na-count v2-num" aria-label={`${count} to confirm`}>{count > 99 ? "99+" : count}</span>}
      <CaretRight size={13} weight="bold" aria-hidden="true" className="v2-home-na-caret" />
    </Link>
    <button type="button" className="v2-icon-btn v2-home-na-toggle" aria-expanded={!collapsed} aria-controls="home-na-list" aria-label={collapsed ? "Show Needs Attention" : "Hide Needs Attention"} onClick={toggle}>
      {collapsed ? <CaretDown size={16} weight="bold" aria-hidden="true" /> : <CaretUp size={16} weight="bold" aria-hidden="true" />}
    </button>
  </div>;

  if (collapsed) return <section key="needs-attention" className="v2-home-sec v2-home-left v2-home-na" data-collapsed="" aria-labelledby="na-h">{head}</section>;
  return <section key="needs-attention" className="v2-home-sec v2-home-left v2-home-na" aria-labelledby="na-h">
    {head}
    <div id="home-na-list">
      {error === 401 ? <p className="v2-home-na-empty" role="alert">Your session has ended. <a href="/auth/login?returnTo=%2F">Sign in again</a></p>
        : error ? <p className="v2-home-na-empty" role="alert">Couldn’t load mail. {retry && <button type="button" className="v2-link-btn" onClick={retry}>Try again</button>}</p>
        : !read ? <p className="v2-home-na-empty" role="status">Loading…</p>
        : read.state === "not_connected" ? <p className="v2-home-na-empty">Gmail isn’t connected. <Link href="/api/gmail/connect" prefetch={false}>Connect</Link></p>
        : rows.length === 0 ? <p className="v2-home-na-empty">All caught up.</p>
        : <ul className="v2-home-na-list">{rows.map(item => <li key={item.messageId}>
          <Link href={`/attention?m=${encodeURIComponent(item.messageId)}`} className="v2-home-na-row">
            <span className="v2-home-na-dot" data-cat={item.category} aria-hidden="true" />
            <span className="v2-home-na-text">
              <span className="v2-home-na-subject">{item.subject || "(No subject)"}</span>
              <span className="v2-home-na-meta"><span className="v2-home-na-from">{item.sender || item.senderEmail}</span><span aria-hidden="true">·</span><span className="v2-num">{rowTime(item.receivedAt)}</span></span>
            </span>
          </Link>
        </li>)}</ul>}
      {count > SHOWN && <Link href="/attention" className="v2-home-na-more">{count - SHOWN}건 더 보기</Link>}
    </div>
  </section>;
}
