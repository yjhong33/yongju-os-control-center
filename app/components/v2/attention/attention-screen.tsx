"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDown, Check, Inbox, RefreshCw, RotateCcw, Tag } from "lucide-react";
import AppShell from "../app-shell";
import SwipeRow from "./swipe-row";
import { EmptyState } from "../icon-tile";
import AttentionReader from "./attention-reader";
import { useT } from "../settings/preferences";
import { syncMailSoon } from "../gmail-auto-sync";
import { AllowDeleteSheet, TopLayer } from "./attention-sheet";
import {
  announceAttentionChange, AttentionError, attentionApi, isRead, listCache, openedSet, peekCanDelete, subscribeCanDelete, groupLabel, rowTime,
  type MailItem,
} from "./attention-api";

type Load = { phase: "loading" } | { phase: "ready" } | { phase: "failed"; status: number };
/** Where the list was when a mail was opened (one Attention screen at a time). */
let listScrollY = 0;
/** "All" or one of the user's Gmail labels (its id, e.g. Label_12). */
type LabelView = string;
const ALL = "all";
/** The user's Gmail labels (id, name, message count), read once per session (GET /api/gmail/labels). */
type GmailLabel = { id: string; name: string };
let labelList: Promise<GmailLabel[]> | null = null;
const loadLabels = () => labelList ??= fetch("/api/gmail/labels", { credentials: "same-origin", cache: "no-store" })
  .then(r => (r.ok ? r.json() : { labels: [] }) as Promise<{ labels?: Array<{ id: string; name: string }> }>)
  .then(body => (body.labels ?? []).filter(l => /^Label_\d+$/.test(l.id)).map(l => ({ id: l.id, name: l.name })))
  .catch(() => { labelList = null; return []; });
/** Label tabs read their label from Gmail (incl. mail that skips the Inbox) at most every 5 minutes per label. */
const labelSyncedAt = new Map<string, number>();

const readUrl = () => {
  const q = new URLSearchParams(window.location.search);
  const m = q.get("m");
  return { open: m && /^[-_A-Za-z0-9]{8,200}$/.test(m) ? m : null, triage: q.get("triage") === "1" };
};

/**
 * Mail tab (redesign 2026-11-22, user request: "just my mail — no deleted mail — split by Gmail labels"): every received
 * Gmail message, newest first, grouped by day, with tabs for All and each of the user's own Gmail labels. Deleted / spam
 * mail never shows (it leaves the store at sync). Opening a row shows it in the in-app reader (?m=<messageId>); rows
 * swipe to Confirm / Delete as before. The badge still counts mail to confirm.
 */
export default function AttentionScreen() {
  const t = useT();
  const [label, setLabel] = useState<LabelView>(ALL);
  const [gmailLabels, setGmailLabels] = useState<GmailLabel[]>([]);
  useEffect(() => { let alive = true; void loadLabels().then(list => { if (alive) setGmailLabels(list); }); return () => { alive = false; }; }, []);
  // Returning to the tab paints the last first page at once (listCache); a fresh read replaces it.
  const [cached] = useState(() => listCache.get("inbox|all") ?? null);
  const [items, setItems] = useState<MailItem[]>(cached?.items ?? []);
  const [pinned, setPinned] = useState<MailItem[]>(cached?.pinned ?? []);
  const [cursor, setCursor] = useState<string | null>(cached?.cursor ?? null);
  const [hasMore, setHasMore] = useState(cached?.hasMore ?? false);
  const [moreAvailable, setMoreAvailable] = useState(cached?.moreAvailable ?? false);
  const [state, setState] = useState(cached?.state ?? "connected");
  const [load, setLoad] = useState<Load>(cached ? { phase: "ready" } : { phase: "loading" });
  const [more, setMore] = useState<"idle" | "loading" | "failed">("idle");
  const canDelete = useSyncExternalStore(subscribeCanDelete, peekCanDelete, () => false);
  const [sync, setSync] = useState<{ busy: boolean; note: string | null }>({ busy: false, note: null });
  const [openId, setOpenId] = useState<string | null>(() => typeof window === "undefined" ? null : readUrl().open);
  const [triage, setTriage] = useState<{ queue: MailItem[]; done: number } | null>(null);
  // Request ordering is imperative, never a render value. Keep the counter private to stable functions.
  const [requestGeneration] = useState(() => {
    let current = 0;
    return { next: () => ++current, read: () => current };
  });

  const [week, setWeek] = useState<{ open: number; failed: boolean } | null>(null);
  // Network only; callers that change filters or retry set the loading state first (no setState inside the effect body).
  const fetchList = useCallback(async (l: LabelView) => {
    const gen = requestGeneration.next();
    try {
      const page = await attentionApi.list("all", "all", null, { label: l === ALL ? null : l });
      if (gen !== requestGeneration.read()) return;
      setItems(page.items); setPinned(page.pinned ?? []); setCursor(page.page.nextCursor ?? null); setHasMore(page.page.hasMore);
      setMoreAvailable(page.sync?.moreAvailable ?? false); setState(page.state); setLoad({ phase: "ready" });
      if (l === ALL) setWeek({ open: page.summary.unconfirmed, failed: Boolean(page.sync?.failureCode) });
      // Mail deleted or archived in Gmail leaves now, not at the next background re-check (2026-11-22).
      const shown = [...(page.pinned ?? []), ...page.items].slice(0, 20).map(x => x.messageId);
      if (shown.length) void attentionApi.recheck(shown).then(r => {
        // The Inbox drops archived mail too; a label tab keeps it (Gmail labels list archived mail) and drops only deleted.
        const leave = (l === ALL ? r.removed : r.gone ?? []) ?? [];
        if (gen !== requestGeneration.read() || !leave.length) return;
        const drop = (rows: MailItem[]) => rows.filter(x => !leave.includes(x.messageId));
        setItems(drop); setPinned(drop); announceAttentionChange();
      }, () => undefined);
      listCache.set(`inbox|${l}`, { items: page.items, pinned: page.pinned ?? [], cursor: page.page.nextCursor ?? null, hasMore: page.page.hasMore, moreAvailable: page.sync?.moreAvailable ?? false, state: page.state });
    } catch (e) { if (gen === requestGeneration.read()) setLoad({ phase: "failed", status: e instanceof AttentionError ? e.status : 0 }); }
  }, [requestGeneration]);
  const reload = useCallback(async (l = label) => { setLoad({ phase: "loading" }); setMore("idle"); await fetchList(l); }, [label, fetchList]);
  // Switching views shows that view's last page at once when there is one; otherwise the skeleton.
  const showView = (l: LabelView) => {
    const snap = listCache.get(`inbox|${l}`);
    setMore("idle");
    if (!snap) { setLoad({ phase: "loading" }); return; }
    setItems(snap.items); setPinned(snap.pinned); setCursor(snap.cursor); setHasMore(snap.hasMore); setMoreAvailable(snap.moreAvailable); setState(snap.state); setLoad({ phase: "ready" });
  };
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
  const changeLabel = (l: LabelView) => {
    if (l === label) return; showView(l); setLabel(l);
    // Labels whose Gmail filter skips the Inbox (e.g. Daily) were never synced: read this label's newest mail first.
    if (l !== ALL && Date.now() - (labelSyncedAt.get(l) ?? 0) > 5 * 60_000) {
      labelSyncedAt.set(l, Date.now());
      void attentionApi.labelSync(l).then(r => { if (r.stored > 0) void fetchList(l); }, () => labelSyncedAt.delete(l));
    }
  };

  useEffect(() => {
    const onPop = () => { const u = readUrl(); setOpenId(u.open); if (!u.open) setTriage(null); };
    window.addEventListener("popstate", onPop);
    return () => { window.removeEventListener("popstate", onPop); };
  }, []);
  // Opening Mail checks Gmail (unless just checked); when that or the background check stores or removes mail, the list
  // re-reads this week's page in place.
  useEffect(() => { void syncMailSoon(); }, []);
  useEffect(() => {
    const refresh = () => { void fetchList(label); };
    window.addEventListener("yongju-gmail-refresh", refresh);
    return () => window.removeEventListener("yongju-gmail-refresh", refresh);
  }, [label, fetchList]);
  // fetchList only sets state after its first await (the request); the rule can't see through the async function.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void fetchList(label); }, [label, fetchList]);

  const loadMore = useCallback(async () => {
    if (!cursor || more === "loading") return;
    const gen = requestGeneration.read();
    setMore("loading");
    try {
      const page = await attentionApi.list("all", "all", cursor, { label: label === ALL ? null : label });
      if (gen !== requestGeneration.read()) return;
      setItems(list => [...list, ...page.items.filter(item => !list.some(x => x.messageId === item.messageId))]);
      setCursor(page.page.nextCursor ?? null); setHasMore(page.page.hasMore); setMore("idle");
    } catch { if (gen === requestGeneration.read()) setMore("failed"); }
  }, [cursor, more, label, requestGeneration]);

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
      setSync({ busy: false, note: r.state === "throttled" ? t("Gmail was checked a moment ago. Try again in a few minutes.", "방금 확인했어요. 몇 분 뒤에 다시 시도해 주세요.") : (r.stored ?? r.imported) ? t(`${r.stored ?? r.imported} new from Gmail.`, `새 메일 ${r.stored ?? r.imported}개를 가져왔어요.`) : t("Up to date.", "최신 상태예요.") });
      announceAttentionChange(); await reload();
    } catch (e) {
      const code = e instanceof AttentionError ? e.code : "";
      setSync({ busy: false, note: ["gmail_scope_insufficient", "gmail_auth_expired", "gmail_not_connected"].includes(code) ? t("Reconnect Gmail in Settings to keep syncing.", "설정에서 Gmail을 다시 연결해 주세요.") : t("Gmail sync failed.", "Gmail 동기화에 실패했어요.") });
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
    setFlash(t("Restoring…", "복원하는 중…")); setUndoId(null);
    try { await attentionApi.untrash(id); announceAttentionChange(); await fetchList(label); setFlash(t("Restored", "복원했어요")); }
    catch { setFlash(t("Couldn’t undo. Restore it from Gmail Trash.", "되돌리지 못했어요. Gmail 휴지통에서 복원해 주세요.")); }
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
  const applyChange = useCallback((item: MailItem, action: "acknowledge" | "hide" | "snooze" | "trash") => {
    const leaves = action !== "acknowledge"; // confirmed mail stays in the list (shown as confirmed)
    const update = (list: MailItem[]) => leaves ? list.filter(x => x.messageId !== item.messageId) : list.map(x => x.messageId === item.messageId ? item : x);
    setItems(update); setPinned(update);
    announceAttentionChange();
  }, []);

  const rowConfirm = useCallback(async (item: MailItem) => {
    setSwipeOpen(null);
    applyChange({ ...item, confirmed: true }, "acknowledge");
    try { const r = await attentionApi.acknowledge(item.messageId); applyChange(r.item, "acknowledge"); setFlash(t("Confirmed", "확인했어요")); setUndoId(null); }
    catch { await fetchList(label); setFlash(t("Couldn’t save. Nothing changed.", "저장하지 못했어요. 바뀐 건 없어요.")); setUndoId(null); }
  }, [applyChange, fetchList, label, t]);
  const rowDelete = useCallback(async (item: MailItem) => {
    setSwipeOpen(null);
    if (!canDelete) { setAllowFor(item.messageId); return; }
    applyChange(item, "trash");
    try { await attentionApi.trash(item.messageId); setFlash(t("Moved to Gmail Trash", "Gmail 휴지통으로 옮겼어요")); setUndoId(item.messageId); }
    catch { await fetchList(label); setFlash(t("Couldn’t delete. Nothing changed.", "삭제하지 못했어요. 바뀐 건 없어요.")); setUndoId(null); }
  }, [applyChange, fetchList, label, canDelete, t]);
  const hideHere = async (id: string) => {
    setAllowFor(null);
    const item = [...pinned, ...items].find(x => x.messageId === id);
    try { const r = await attentionApi.hide(id); applyChange(r.item ?? item!, "hide"); setFlash(t("Hidden from Attention", "메일 목록에서 숨겼어요")); setUndoId(null); }
    catch { setFlash(t("Couldn’t hide. Try again.", "숨기지 못했어요. 다시 시도해 주세요.")); setUndoId(null); }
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

  if (openId === "__done__" && triage) return <AppShell active="attention" maxWidth={760} newTask={false} back={{ label: "Attention", href: "/attention", onBack: close }}>
    <section className="v2-panel v2-na-done" aria-labelledby="triage-done">
      <span className="v2-na-done-ico" aria-hidden="true"><Check size={26} /></span>
      <h1 id="triage-done" className="v2-h2">Replies triaged</h1>
      <p className="v2-meta" role="status">{triage.done === 1 ? "1 mail" : `${triage.done} mails`} sorted.</p>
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
          setFlash(t("Removed in Gmail, so it left Attention", "Gmail에서 지워져 목록에서 빠졌어요"));
          close();
        }} />
    </AppShell>;
  }

  // Label tabs: every user label in Gmail (2026-11-22: Daily was missing — its mail skips the Inbox, and Gmail's label
  // list carries no message counts, so "has mail" can't be known up front). They are listed
  // by name (2026-11-25: the per-label counts came from a whole-mailbox scan, no longer read); opening one reads it from Gmail.
  const labelTabs = gmailLabels
    .map(l => ({ id: l.id, name: l.name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return <AppShell active="attention" maxWidth={760} newTask={false}>
    <div className="v2-na">
      <header className="v2-na-head">
        <div className="v2-na-title">
          <h1 className="v2-h1">{t("Needs Attention", "메일")}</h1>
          <p className="v2-meta v2-num">{week && state !== "not_connected" ? <><b className="v2-na-strong">{t(`${week.open} to confirm this week`, `이번 주 확인할 메일 ${week.open}개`)}</b>{week.failed ? <> · <button type="button" className="v2-link-btn v2-na-syncfail" disabled={sync.busy} onClick={() => void syncNow()}>{t("Sync failed · Try again", "동기화 실패 · 다시 시도")}</button></> : null}</> : t("Gmail mail you still need to look at", "확인할 Gmail 메일")}</p>
        </div>
        <button type="button" className="v2-icon-btn" aria-label={sync.busy ? t("Syncing Gmail", "Gmail 동기화 중") : t("Sync Gmail now", "지금 Gmail 동기화")} aria-busy={sync.busy || undefined} disabled={sync.busy || state === "not_connected"} onClick={() => void syncNow()}>
          <RefreshCw size={18} aria-hidden="true" className={sync.busy ? "v2-spin-icon" : undefined} /></button>
      </header>
      {sync.note && <p className="v2-meta" role="status">{sync.note}</p>}
      <TopLayer><div className="v2-na-toast" role="status" aria-live="polite" data-show={flash ? "" : undefined} data-action={undoId ? "" : undefined}>{flash && <><Check size={16} aria-hidden="true" /><span>{flash}</span>{undoId && <button type="button" className="v2-na-toast-undo" onClick={() => void undoDelete(undoId)}><RotateCcw size={15} aria-hidden="true" />Undo</button>}</>}</div></TopLayer>

      <div className="v2-na-labels-wrap">
        <div className="v2-na-labels" role="group" aria-label="Gmail labels">
          <button type="button" className="v2-na-labeltab" aria-pressed={label === ALL} onClick={() => changeLabel(ALL)}><Inbox size={15} aria-hidden="true" />{t("Inbox", "받은편지함")}</button>
          {labelTabs.map(tab => <button key={tab.id} type="button" className="v2-na-labeltab" aria-pressed={label === tab.id} onClick={() => changeLabel(tab.id)}>
            <Tag size={14} aria-hidden="true" /><span className="v2-na-labelname">{tab.name}</span></button>)}
        </div>
      </div>

      <div className="v2-na-swipe">
      {load.phase === "loading" && <div className="v2-na-skeleton" aria-busy="true"><span className="v2-sr-only" role="status">{t("Loading mail…", "메일 불러오는 중…")}</span>{[0, 1, 2].map(i => <div key={i} className="v2-na-skel-row" />)}</div>}
      {load.phase === "failed" && <p className="v2-alert v2-alert-danger" role="alert">{load.status === 401 ? <>{t("Your session has ended.", "로그인이 만료됐어요.")} <a href="/auth/login?returnTo=%2Fattention">{t("Sign in again", "다시 로그인")}</a></> : <>{t("Couldn’t load mail.", "메일을 불러오지 못했어요.")} <button type="button" className="v2-link-btn" onClick={() => void reload()}>{t("Try again", "다시 시도")}</button></>}</p>}
      {load.phase === "ready" && state === "not_connected" && <EmptyState icon={Inbox} tone={2} title={t("Gmail isn’t connected", "Gmail이 연결되지 않았어요")} action={<Link className="v2-btn v2-btn-primary" href="/api/gmail/connect" prefetch={false}>{t("Connect", "연결하기")}</Link>}></EmptyState>}
      {load.phase === "ready" && state !== "not_connected" && groups.length === 0 && <EmptyState icon={Inbox} tone={2} title={t("No mail this week", "이번 주 메일이 없어요")}>{label === ALL ? t("Nothing new in your inbox this week.", "이번 주 받은편지함에 새 메일이 없어요.") : t("No mail with this label this week.", "이번 주 이 라벨의 메일이 없어요.")}</EmptyState>}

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
          : moreAvailable ? <><button type="button" className="v2-btn v2-btn-soft" disabled={sync.busy} onClick={() => void syncNow()}><ArrowDown size={16} aria-hidden="true" />Load older mail from Gmail</button></>
          : null}
      </div>}
      </div>
    </div>
    <AllowDeleteSheet open={allowFor !== null} onClose={() => setAllowFor(null)} returnTo="/attention" onHide={() => { if (allowFor) void hideHere(allowFor); }} />
  </AppShell>;
}
