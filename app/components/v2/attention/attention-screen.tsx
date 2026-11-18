"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDown, Check, CheckCheck, ChevronRight, Inbox, Mails, RefreshCw, RotateCcw, Zap } from "lucide-react";
import AppShell from "../app-shell";
import SwipeRow from "./swipe-row";
import { EmptyState } from "../icon-tile";
import AttentionReader from "./attention-reader";
import { AllowDeleteSheet, TopLayer } from "./attention-sheet";
import {
  announceAttentionChange, ATTENTION_CHANGED, AttentionError, attentionApi, isRead, listCache, openedSet, loadSummary, peekSummary, subscribeSummary, CATEGORY_LABEL, CATEGORY_ORDER, groupLabel, rowTime,
  type AttentionCategory, type AttentionStatus, type MailItem,
} from "./attention-api";

type Load = { phase: "loading" } | { phase: "ready" } | { phase: "failed"; status: number };
/** Where the list was when a mail was opened (one Attention screen at a time). */
let listScrollY = 0;
const STATUS: Array<[AttentionStatus, string]> = [["open", "To confirm"], ["all", "All mail"], ["confirmed", "Confirmed"]];
// Icon tabs (user request 2026-11-18: tab changes by icon, not by swiping the list).
const STATUS_ICON: Record<AttentionStatus, typeof Inbox> = { open: Inbox, all: Mails, confirmed: CheckCheck };

const readUrl = () => {
  const q = new URLSearchParams(window.location.search);
  const m = q.get("m");
  return { open: m && /^[-_A-Za-z0-9]{8,200}$/.test(m) ? m : null, triage: q.get("triage") === "1" };
};

/**
 * NA-01 Attention tab: every stored Gmail message (not only this week), by status and category, newest first,
 * grouped by day. Opening a row shows it in the in-app reader (?m=<messageId>) instead of leaving for Gmail on the web.
 * Promotions are never part of "To confirm" or the badge unless their chip is chosen (NA-D2).
 */
export default function AttentionScreen() {
  const [status, setStatus] = useState<AttentionStatus>("open");
  const [category, setCategory] = useState<AttentionCategory | "all">("all");
  // Returning to the tab paints the last first page at once (listCache); a fresh read replaces it.
  const [cached] = useState(() => listCache.get("open|all") ?? null);
  const [items, setItems] = useState<MailItem[]>(cached?.items ?? []);
  const [pinned, setPinned] = useState<MailItem[]>(cached?.pinned ?? []);
  const [cursor, setCursor] = useState<string | null>(cached?.cursor ?? null);
  const [hasMore, setHasMore] = useState(cached?.hasMore ?? false);
  const [moreAvailable, setMoreAvailable] = useState(cached?.moreAvailable ?? false);
  const [state, setState] = useState(cached?.state ?? "connected");
  const [load, setLoad] = useState<Load>(cached ? { phase: "ready" } : { phase: "loading" });
  const [more, setMore] = useState<"idle" | "loading" | "failed">("idle");
  const summary = useSyncExternalStore(subscribeSummary, peekSummary, () => null);
  const [sync, setSync] = useState<{ busy: boolean; note: string | null }>({ busy: false, note: null });
  const [openId, setOpenId] = useState<string | null>(() => typeof window === "undefined" ? null : readUrl().open);
  const [triage, setTriage] = useState<{ queue: MailItem[]; done: number } | null>(null);
  const generation = useRef(0);

  const refreshSummary = useCallback(() => loadSummary(5_000).catch(() => null), []);
  // Network only; callers that change filters or retry set the loading state first (no setState inside the effect body).
  const fetchList = useCallback(async (s: AttentionStatus, c: AttentionCategory | "all") => {
    const gen = ++generation.current;
    try {
      const page = await attentionApi.list(s, c);
      if (gen !== generation.current) return;
      setItems(page.items); setPinned(page.pinned ?? []); setCursor(page.page.nextCursor ?? null); setHasMore(page.page.hasMore);
      setMoreAvailable(page.sync?.moreAvailable ?? false); setState(page.state); setLoad({ phase: "ready" });
      listCache.set(`${s}|${c}`, { items: page.items, pinned: page.pinned ?? [], cursor: page.page.nextCursor ?? null, hasMore: page.page.hasMore, moreAvailable: page.sync?.moreAvailable ?? false, state: page.state });
    } catch (e) { if (gen === generation.current) setLoad({ phase: "failed", status: e instanceof AttentionError ? e.status : 0 }); }
  }, []);
  const reload = useCallback(async (s = status, c = category) => { setLoad({ phase: "loading" }); setMore("idle"); await fetchList(s, c); }, [status, category, fetchList]);
  // Switching views shows that view's last page at once when there is one; otherwise the skeleton.
  const showView = (s: AttentionStatus, c: AttentionCategory | "all") => {
    const snap = listCache.get(`${s}|${c}`);
    setMore("idle");
    if (!snap) { setLoad({ phase: "loading" }); return; }
    setItems(snap.items); setPinned(snap.pinned); setCursor(snap.cursor); setHasMore(snap.hasMore); setMoreAvailable(snap.moreAvailable); setState(snap.state); setLoad({ phase: "ready" });
  };
  const changeStatus = (s: AttentionStatus) => { if (s === status) return; showView(s, category); setStatus(s); };
  // Rows swipe like Gmail (user request 2026-11-18): left reveals Confirm / Delete, a long swipe deletes with Undo.
  // (The list no longer swipes between tabs; the icon tabs above do that.)
  const [swipeOpen, setSwipeOpen] = useState<string | null>(null);
  const [allowFor, setAllowFor] = useState<string | null>(null);
  useEffect(() => {
    if (!swipeOpen) return;
    const shut = (event: PointerEvent) => { if (!(event.target as Element).closest?.(`[data-swipe-id="${CSS.escape(swipeOpen)}"]`)) setSwipeOpen(null); };
    document.addEventListener("pointerdown", shut, true);
    return () => document.removeEventListener("pointerdown", shut, true);
  }, [swipeOpen]);
  const changeCategory = (c: AttentionCategory | "all") => { if (c === category) return; showView(status, c); setCategory(c); };

  useEffect(() => {
    const onPop = () => { const u = readUrl(); setOpenId(u.open); if (!u.open) setTriage(null); };
    window.addEventListener("popstate", onPop);
    void refreshSummary();
    window.addEventListener(ATTENTION_CHANGED, refreshSummary);
    return () => { window.removeEventListener("popstate", onPop); window.removeEventListener(ATTENTION_CHANGED, refreshSummary); };
  }, [refreshSummary]);
  // fetchList only sets state after its first await (the request); the rule can't see through the async function.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void fetchList(status, category); }, [status, category, fetchList]);

  const loadMore = useCallback(async () => {
    if (!cursor || more === "loading") return;
    const gen = generation.current;
    setMore("loading");
    try {
      const page = await attentionApi.list(status, category, cursor);
      if (gen !== generation.current) return;
      setItems(list => [...list, ...page.items.filter(item => !list.some(x => x.messageId === item.messageId))]);
      setCursor(page.page.nextCursor ?? null); setHasMore(page.page.hasMore); setMore("idle");
    } catch { if (gen === generation.current) setMore("failed"); }
  }, [cursor, more, status, category]);

  // Load the next page as the end of the list comes into view.
  const sentinel = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) void loadMore(); }, { rootMargin: "400px" });
    io.observe(el); return () => io.disconnect();
  }, [hasMore, loadMore]);

  const syncNow = async () => {
    setSync({ busy: true, note: null });
    try {
      const r = await attentionApi.sync();
      setSync({ busy: false, note: r.state === "throttled" ? "Gmail was checked a moment ago. Try again in a few minutes." : r.imported ? `${r.imported} new from Gmail.` : "Up to date." });
      announceAttentionChange(); await Promise.all([reload(), refreshSummary()]);
    } catch (e) {
      const code = e instanceof AttentionError ? e.code : "";
      setSync({ busy: false, note: ["gmail_scope_insufficient", "gmail_auth_expired", "gmail_not_connected"].includes(code) ? "Reconnect Gmail in Settings to keep syncing." : "Gmail sync failed. Saved mail is unchanged." });
    }
  };

  // Back from the reader lands where the list was left, with a short confirmation of what just happened.
  const [flash, setFlash] = useState<string | null>(null);
  // After a delete the toast offers Undo for a few seconds (moves the mail back out of Gmail's Trash).
  const [undoId, setUndoId] = useState<string | null>(null);
  useEffect(() => {
    if (openId !== null) return;
    const y = listScrollY;
    const frame = requestAnimationFrame(() => window.scrollTo({ top: y }));
    return () => cancelAnimationFrame(frame);
  }, [openId]);
  useEffect(() => { if (!flash) return; const timer = window.setTimeout(() => { setFlash(null); setUndoId(null); }, undoId ? 6000 : 3200); return () => window.clearTimeout(timer); }, [flash, undoId]);
  const undoDelete = async (id: string) => {
    setFlash("Restoring…"); setUndoId(null);
    try { await attentionApi.untrash(id); announceAttentionChange(); await fetchList(status, category); setFlash("Restored"); }
    catch { setFlash("Couldn’t undo. Restore it from Gmail Trash."); }
  };

  const open = useCallback((id: string) => {
    listScrollY = window.scrollY;
    setOpenId(id);
    const u = new URL(window.location.href); u.searchParams.set("m", id); window.history.pushState(null, "", u);
    window.scrollTo({ top: 0 });
  }, []);
  const close = () => {
    setTriage(null);
    if (readUrl().open && window.history.length > 1) { window.history.back(); return; }
    const u = new URL(window.location.href); u.searchParams.delete("m"); u.searchParams.delete("triage"); window.history.replaceState(null, "", u); setOpenId(null);
  };

  // Reader changes keep the list honest without a reload: confirmed rows move out of "To confirm", hidden/snoozed rows leave.
  const applyChange = (item: MailItem, action: "acknowledge" | "hide" | "snooze" | "trash") => {
    const leaves = action !== "acknowledge" || status === "open";
    const update = (list: MailItem[]) => leaves ? list.filter(x => x.messageId !== item.messageId) : list.map(x => x.messageId === item.messageId ? item : x);
    setItems(update); setPinned(update);
    announceAttentionChange();
  };

  const rowConfirm = async (item: MailItem) => {
    setSwipeOpen(null);
    applyChange({ ...item, confirmed: true }, "acknowledge");
    try { const r = await attentionApi.acknowledge(item.messageId); applyChange(r.item, "acknowledge"); setFlash("Confirmed"); setUndoId(null); }
    catch { await fetchList(status, category); setFlash("Couldn’t save. Nothing changed."); setUndoId(null); }
  };
  const rowDelete = async (item: MailItem) => {
    setSwipeOpen(null);
    if (!summary?.canDelete) { setAllowFor(item.messageId); return; }
    applyChange(item, "trash");
    try { await attentionApi.trash(item.messageId); setFlash("Moved to Gmail Trash"); setUndoId(item.messageId); }
    catch { await fetchList(status, category); setFlash("Couldn’t delete. Nothing changed."); setUndoId(null); }
  };
  const hideHere = async (id: string) => {
    setAllowFor(null);
    const item = [...pinned, ...items].find(x => x.messageId === id);
    try { const r = await attentionApi.hide(id); applyChange(r.item ?? item!, "hide"); setFlash("Hidden from Attention"); setUndoId(null); }
    catch { setFlash("Couldn’t hide. Try again."); setUndoId(null); }
  };

  const startTriage = async () => {
    try {
      const page = await attentionApi.list("open", "action_required");
      const queue = [...(page.pinned ?? []), ...page.items];
      if (!queue.length) return;
      setTriage({ queue, done: 0 });
      const u = new URL(window.location.href); u.searchParams.set("m", queue[0].messageId); u.searchParams.set("triage", "1"); window.history.pushState(null, "", u);
      setOpenId(queue[0].messageId); window.scrollTo({ top: 0 });
    } catch { setSync({ busy: false, note: "Couldn’t start Triage. Try again." }); }
  };

  const list = useMemo(() => [...pinned, ...items], [pinned, items]);
  // Re-read the "opened here" set whenever the list shows again (after the reader closes).
  const opened = useMemo(() => (openId === null ? openedSet() : new Set<string>()), [openId]);
  const groups = useMemo(() => {
    const out: Array<{ label: string; items: MailItem[] }> = [];
    if (pinned.length) out.push({ label: "Pinned", items: pinned });
    for (const item of items) {
      const label = groupLabel(item.receivedAt);
      const last = out[out.length - 1];
      if (last && last.label === label && label !== "Pinned") last.items.push(item); else out.push({ label, items: [item] });
    }
    return out;
  }, [pinned, items]);

  if (openId === "__done__" && triage) return <AppShell active="attention" maxWidth={760} newTask={false}>
    <section className="v2-panel v2-na-done" aria-labelledby="triage-done">
      <span className="v2-na-done-ico" aria-hidden="true"><Check size={26} /></span>
      <h1 id="triage-done" className="v2-h2">Replies triaged</h1>
      <p className="v2-meta" role="status">{triage.done === 1 ? "1 mail" : `${triage.done} mails`} sorted. Everything else is still in Attention.</p>
      <button type="button" className="v2-btn v2-btn-primary" onClick={close}>Back to Attention</button>
    </section>
  </AppShell>;
  if (openId && openId !== "__done__") {
    const queue = triage?.queue ?? list;
    const index = queue.findIndex(x => x.messageId === openId);
    const go = (offset: number) => { const next = queue[index + offset]; if (next) { const u = new URL(window.location.href); u.searchParams.set("m", next.messageId); window.history.replaceState(null, "", u); setOpenId(next.messageId); window.scrollTo({ top: 0 }); } };
    return <AppShell active="attention" maxWidth={760} newTask={false}>
      <AttentionReader key={openId} messageId={openId} item={index >= 0 ? queue[index] : null}
        position={index >= 0 ? { index, total: queue.length } : null} triage={Boolean(triage)}
        onPrev={index > 0 ? () => go(-1) : null} onNext={index >= 0 && index < queue.length - 1 ? () => go(1) : null}
        onClose={close}
        onChanged={(item, action) => {
          applyChange(item, action);
          if (triage) {
            const done = triage.done + 1;
            setTriage({ queue: triage.queue, done });
            if (index < triage.queue.length - 1) go(1); else setOpenId("__done__");
            return;
          }
          // Handled: back to the list (user request 2026-11-12), which now shows one fewer mail to confirm.
          setFlash(action === "acknowledge" ? "Confirmed" : action === "hide" ? "Hidden from Attention" : action === "trash" ? "Moved to Gmail Trash" : "Snoozed");
          setUndoId(action === "trash" ? item.messageId : null);
          close();
        }}
        onGone={goneId => {
          const drop = (rows: MailItem[]) => rows.filter(x => x.messageId !== goneId);
          setItems(drop); setPinned(drop); announceAttentionChange();
          if (triage) return;
          setFlash("Removed in Gmail, so it left Attention");
          close();
        }} />
    </AppShell>;
  }

  const counts = summary?.byCategory ?? {};
  const countFor = (c: AttentionCategory | "all") => {
    const pick = (x?: { total: number; unconfirmed: number }) => !x ? 0 : status === "open" ? x.unconfirmed : status === "confirmed" ? x.total - x.unconfirmed : x.total;
    if (c !== "all") return pick(counts[c]);
    return CATEGORY_ORDER.filter(k => k !== "promotions" || status === "all").reduce((n, k) => n + pick(counts[k]), 0);
  };
  const replyOpen = counts.action_required?.unconfirmed ?? 0;
  const lastSync = summary?.sync?.lastSuccessAt;

  return <AppShell active="attention" maxWidth={760} newTask={false}>
    <div className="v2-na">
      <header className="v2-na-head">
        <div className="v2-na-title">
          <h1 className="v2-h1">Needs Attention</h1>
          <p className="v2-meta v2-num">{summary && summary.state !== "not_connected" ? <><b className="v2-na-strong">{summary.badge} to confirm</b>{summary.sync?.failureCode ? <> · <button type="button" className="v2-link-btn v2-na-syncfail" disabled={sync.busy} onClick={() => void syncNow()}>Sync failed · Try again</button></> : lastSync ? <> · Gmail synced {rowTime(lastSync)}</> : null}</> : "Gmail mail you still need to look at"}</p>
        </div>
        <button type="button" className="v2-icon-btn" aria-label={sync.busy ? "Syncing Gmail" : "Sync Gmail now"} aria-busy={sync.busy || undefined} disabled={sync.busy || state === "not_connected"} onClick={() => void syncNow()}>
          <RefreshCw size={18} aria-hidden="true" className={sync.busy ? "v2-spin-icon" : undefined} /></button>
      </header>
      {sync.note && <p className="v2-meta" role="status">{sync.note}</p>}
      <TopLayer><div className="v2-na-toast" role="status" aria-live="polite" data-show={flash ? "" : undefined} data-action={undoId ? "" : undefined}>{flash && <><Check size={16} aria-hidden="true" /><span>{flash}</span>{undoId && <button type="button" className="v2-na-toast-undo" onClick={() => void undoDelete(undoId)}><RotateCcw size={15} aria-hidden="true" />Undo</button>}</>}</div></TopLayer>

      <div className="v2-na-tabs" role="tablist" aria-label="Status">
        {STATUS.map(([key, label]) => { const Icon = STATUS_ICON[key]; return <button key={key} type="button" role="tab" className="v2-na-tabbtn" aria-selected={status === key} onClick={() => changeStatus(key)}>
          <Icon size={17} aria-hidden="true" /><span>{label}</span>{key === "open" && summary && summary.badge > 0 && <span className="v2-na-tabcount v2-num">{summary.badge}</span>}</button>; })}
      </div>
      <div className="v2-na-chips-wrap">
        <div className="v2-chips v2-na-chips" role="group" aria-label="Category">
          {(["all", ...CATEGORY_ORDER] as const).map(key => <button key={key} type="button" className="v2-chip v2-na-chip" aria-pressed={category === key} data-cat={key} onClick={() => changeCategory(key)}>
            {key !== "all" && <span className="v2-na-dot" aria-hidden="true" />}{key === "all" ? "All" : CATEGORY_LABEL[key]}{summary && <span className="v2-num v2-na-count">{countFor(key)}</span>}
          </button>)}
        </div>
      </div>

      <div className="v2-na-swipe">
      {replyOpen > 0 && status !== "confirmed" && (category === "all" || category === "action_required") && <button type="button" className="v2-na-focus" onClick={() => void startTriage()}>
        <span className="v2-na-focus-ico" aria-hidden="true"><Zap size={15} /></span>
        <span className="v2-na-focus-text"><strong>{replyOpen === 1 ? "1 mail needs a reply" : `${replyOpen} mails need a reply`}</strong><span>Go through them one at a time</span></span>
        <span className="v2-na-focus-go">Triage<ChevronRight size={16} aria-hidden="true" /></span>
      </button>}

      {load.phase === "loading" && <div className="v2-na-skeleton" aria-busy="true"><span className="v2-sr-only" role="status">Loading mail…</span>{[0, 1, 2].map(i => <div key={i} className="v2-na-skel-row" />)}</div>}
      {load.phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert">{load.status === 401 ? <>Your session has ended. <a href="/auth/login?returnTo=%2Fattention">Sign in again</a></> : <>Couldn’t load mail. Nothing was changed. <button type="button" className="v2-link-btn" onClick={() => void reload()}>Try again</button></>}</p>}
      {load.phase === "ready" && state === "not_connected" && <EmptyState icon={Inbox} tone={2} title="Gmail isn’t connected" action={<Link className="v2-btn v2-btn-primary" href="/api/gmail/connect" prefetch={false}>Connect</Link>}>Connect Gmail (read-only) to see mail here.</EmptyState>}
      {load.phase === "ready" && state !== "not_connected" && groups.length === 0 && <EmptyState icon={Inbox} tone={2} title="All caught up">{status === "open" ? "Nothing left to confirm here." : "No mail in this view."}</EmptyState>}

      {load.phase === "ready" && groups.map(group => <section key={group.label} className="v2-na-group" aria-label={group.label}>
        <h2 className="v2-na-group-head"><span>{group.label}</span><span className="v2-num">{group.items.length}</span></h2>
        <ul className="v2-panel v2-na-list">{group.items.map(item => {
          const unread = !isRead(item, opened);
          return <SwipeRow key={item.messageId} id={item.messageId} className="v2-na-item" open={swipeOpen === item.messageId}
            onOpen={() => setSwipeOpen(item.messageId)} onClose={() => setSwipeOpen(id => id === item.messageId ? null : id)}
            onConfirm={item.confirmed ? undefined : () => void rowConfirm(item)} onDelete={() => void rowDelete(item)}>
            <a className="v2-na-row" draggable={false} href={`/attention?m=${encodeURIComponent(item.messageId)}`} data-unread={unread || undefined}
              onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); open(item.messageId); }}>
              <span className="v2-na-avatar" data-cat={item.category} aria-hidden="true">{(item.sender || item.senderEmail || "?").trim().slice(0, 1).toUpperCase()}</span>
              <span className="v2-na-main">
                <span className="v2-na-line">
                  {/* Unread (in Gmail and not yet opened here): dot + bold; read rows are muted. */}
                  {unread && <><span className="v2-na-unread" aria-hidden="true" /><span className="v2-sr-only">Unread · </span></>}
                  <span className="v2-na-sender">{item.sender || item.senderEmail || "Unknown sender"}</span>
                  <span className="v2-na-time v2-num">{rowTime(item.receivedAt)}</span>
                </span>
                <span className="v2-na-subject">{item.subject || "(No subject)"}</span>
                <span className="v2-na-snippet">
                  {category === "all" && <span className="v2-na-label" data-cat={item.category}>{CATEGORY_LABEL[item.category] ?? "Other"}</span>}
                  {item.dueHint && <span className="v2-na-due">Due {item.dueHint.text}</span>}
                  <span className="v2-na-snippet-text">{item.snippet}</span>
                </span>
              </span>
            </a>
          </SwipeRow>;
        })}</ul>
      </section>)}

      {load.phase === "ready" && state !== "not_connected" && <div className="v2-na-end" ref={sentinel}>
        {hasMore ? <button type="button" className="v2-btn v2-btn-soft" disabled={more === "loading"} aria-busy={more === "loading" || undefined} onClick={() => void loadMore()}>{more === "loading" ? "Loading…" : more === "failed" ? "Couldn’t load more · Try again" : "Load more"}</button>
          : moreAvailable ? <><button type="button" className="v2-btn v2-btn-soft" disabled={sync.busy} onClick={() => void syncNow()}><ArrowDown size={16} aria-hidden="true" />Load older mail from Gmail</button><p className="v2-meta">That’s everything saved. Each tap fetches 20 more from Gmail.</p></>
          : groups.length > 0 && <p className="v2-meta">You’ve reached the end.</p>}
      </div>}
      </div>
    </div>
    <AllowDeleteSheet open={allowFor !== null} onClose={() => setAllowFor(null)} returnTo="/attention" onHide={() => { if (allowFor) void hideHere(allowFor); }} />
  </AppShell>;
}
