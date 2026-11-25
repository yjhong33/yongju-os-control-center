/** Client side of docs/contracts/needs-attention-mailbox.md (NA-01). Read-only Gmail; no model calls. */
export type AttentionCategory = "action_required" | "important_information" | "research_insights" | "daily_briefing" | "general" | "promotions";
import { dateLocale } from "../../../../lib/ui-locale.mjs";
export type AttentionStatus = "open" | "all" | "confirmed";
export type MailItem = {
  id: string; messageId: string; threadId: string; sender: string; senderEmail: string; subject: string; snippet: string;
  receivedAt: number; category: AttentionCategory | "low_priority"; confirmed: boolean; pinned: boolean; snoozedUntil: number | null;
  previewCleaned?: boolean; dueHint?: { date: string; text: string; source: string } | null; originalUrl: string; gmailReadState?: "unread" | "read";
};
export type MailboxPage = {
  ok: true; state: string; items: MailItem[]; pinned?: MailItem[];
  summary: { total: number; unconfirmed: number; confirmed: number };
  page: { limit: number; hasMore: boolean; nextCursor?: string | null };
  sync: { lastSuccessAt: number | null; failureCode: string | null; moreAvailable: boolean; nextAllowedAt?: number | null };
};
export type MailboxSummary = { ok: true; state: string; badge: number; canDelete?: boolean; labels?: Array<{ id: string; total: number; unconfirmed: number }>; byCategory: Partial<Record<AttentionCategory, { total: number; unconfirmed: number }>>; sync?: { lastSuccessAt: number | null; failureCode: string | null; moreAvailable: boolean } };
export type MailContent = {
  ok: true; messageId: string; threadId: string; rfc822MessageId: string | null; subject: string;
  from: { name: string | null; email: string }; to: Array<{ name: string | null; email: string }>; receivedAt: number; category: string; labels: string[];
  html: string | null; text: string; cleaned: { count: number; kinds: string[]; removedPreview?: string };
  images: { remote: number; trackingRemoved: number }; links: number;
  attachments: Array<{ filename: string; mimeType: string; byteSize: number }>; originalUrl: string; bodyMayBeTruncated: boolean;
};

export const CATEGORY_ORDER: AttentionCategory[] = ["action_required", "important_information", "research_insights", "daily_briefing", "general", "promotions"];
export const CATEGORY_LABEL: Record<string, string> = {
  action_required: "Reply needed", important_information: "Important", research_insights: "Research",
  daily_briefing: "Briefing", general: "General", promotions: "Promotions", low_priority: "Other",
};

/** Dock badge, Home and the mailbox listen to this to re-read the count after a confirm, snooze or hide. */
export const ATTENTION_CHANGED = "yongju-attention-changed";
export const announceAttentionChange = () => {
  summaryCache = null; listCache.clear();
  try { window.dispatchEvent(new Event(ATTENTION_CHANGED)); } catch { /* no window */ }
};

/*
 * One shared summary for the whole app (2026-11-12 speed pass). The dock badge sits in both the tab bar and the sidebar
 * and every screen mounts a new shell, so each tap used to send four identical summary requests. Now: one request in
 * flight at a time, reused for 2 minutes (was 20 s — each summary reads the whole mailbox in D1, 2026-11-25), kept in
 * memory across client navigations, and dropped after any change.
 */
let summaryCache: { at: number; value: MailboxSummary } | null = null;
let summaryFlight: Promise<MailboxSummary> | null = null;
const summaryListeners = new Set<() => void>();
export const peekSummary = () => summaryCache?.value ?? null;
export function subscribeSummary(listener: () => void) { summaryListeners.add(listener); return () => { summaryListeners.delete(listener); }; }
export function loadSummary(maxAge = 120_000): Promise<MailboxSummary> {
  if (summaryCache && Date.now() - summaryCache.at < maxAge) return Promise.resolve(summaryCache.value);
  if (summaryFlight) return summaryFlight;
  summaryFlight = attentionApi.summary().then(value => {
    summaryCache = { at: Date.now(), value }; summaryListeners.forEach(l => l()); return value;
  }).finally(() => { summaryFlight = null; });
  return summaryFlight;
}

/** The last first page per (status, category), so returning to the tab shows it at once while a fresh read runs. */
export type ListSnapshot = { items: MailItem[]; pinned: MailItem[]; cursor: string | null; hasMore: boolean; moreAvailable: boolean; state: string };
export const listCache = new Map<string, ListSnapshot>();

export class AttentionError extends Error { constructor(public status: number, public code: string) { super(code); } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/gmail/${path}`, { cache: "no-store", credentials: "same-origin", ...init,
    headers: init?.body ? { "content-type": "application/json" } : undefined });
  const body = await response.json().catch(() => null) as (T & { code?: string }) | null;
  if (!response.ok || !body) throw new AttentionError(response.status, body?.code ?? "request_failed");
  return body;
}

export const attentionApi = {
  /** `inbox` (2026-11-22): every received mail, optionally one Gmail label; otherwise the attention cohort. */
  list: (status: AttentionStatus, category: AttentionCategory | "all", cursor?: string | null, inbox?: { label: string | null }) => {
    const q = new URLSearchParams({ range: "all", status, category, limit: "50" });
    if (inbox) { q.set("scope", "inbox"); if (inbox.label) q.set("label", inbox.label); }
    if (cursor) q.set("cursor", cursor);
    return call<MailboxPage>(`attention?${q}`);
  },
  summary: () => call<MailboxSummary>("attention/summary"),
  /** Re-read up to 20 shown mails from Gmail; returns the ones no longer in the Inbox (deleted, spam or archived). */
  recheck: (messageIds: string[]) => call<{ ok: true; checked: number; removed: string[]; gone?: string[] }>("attention/recheck", { method: "POST", body: JSON.stringify({ messageIds: messageIds.slice(0, 20) }) }),
  /** Reads a label's newest mail from Gmail (incl. mail that skips the Inbox) and stores what is new. */
  labelSync: (labelId: string) => call<{ ok: true; labelId: string; listed: number; stored: number }>("attention/label-sync", { method: "POST", body: JSON.stringify({ labelId }) }),
  content: (messageId: string) => call<MailContent>(`attention/${encodeURIComponent(messageId)}/content`),
  acknowledge: (messageId: string) => call<{ ok: true; item: MailItem }>(`attention/${encodeURIComponent(messageId)}/acknowledge`, { method: "POST", body: "{}" }),
  untrash: (messageId: string) => call<{ ok: true; item: MailItem }>(`attention/${encodeURIComponent(messageId)}/untrash`, { method: "POST", body: "{}" }),
  trash: (messageId: string) => call<{ ok: true; item: MailItem }>(`attention/${encodeURIComponent(messageId)}/trash`, { method: "POST", body: "{}" }),
  hide: (messageId: string) => call<{ ok: true; item: MailItem }>(`attention/${encodeURIComponent(messageId)}/hide`, { method: "POST", body: "{}" }),
  snooze: (messageId: string, until: number) => call<{ ok: true; item: MailItem }>(`attention/${encodeURIComponent(messageId)}/snooze`, { method: "POST", body: JSON.stringify({ until }) }),
  sync: () => call<{ ok: true; state?: string; imported?: number; retryAt?: number }>("attention/sync", { method: "POST", body: "{}" }),
};

const KST = "Asia/Seoul";
const ymd = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: KST }).format(ms);
/** Today / Yesterday / This week (last 7 days) / "October 2026"-style month groups, newest first. */
export function groupLabel(ms: number, now = Date.now()) {
  const day = ymd(ms), today = ymd(now), yesterday = ymd(now - 86_400_000);
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  if (now - ms < 7 * 86_400_000) return "This week";
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat(dateLocale(), { timeZone: KST, month: "long", ...(sameYear ? {} : { year: "numeric" }) }).format(ms);
}
export function rowTime(ms: number, now = Date.now()) {
  const day = ymd(ms);
  if (day === ymd(now)) return new Intl.DateTimeFormat("en-GB", { timeZone: KST, hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
  if (now - ms < 7 * 86_400_000) return new Intl.DateTimeFormat(dateLocale(), { timeZone: KST, weekday: "short" }).format(ms);
  return new Intl.DateTimeFormat(dateLocale(), { timeZone: KST, month: "short", day: "numeric", ...(day.slice(0, 4) === ymd(now).slice(0, 4) ? {} : { year: "numeric" }) }).format(ms);
}
/** "Nov 12, 08:08"; the year only when it is not this year. */
export const fullTime = (ms: number, now = Date.now()) => new Intl.DateTimeFormat(dateLocale(), { timeZone: KST, month: "short", day: "numeric", ...(ymd(ms).slice(0, 4) === ymd(now).slice(0, 4) ? {} : { year: "numeric" }), hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);

/** Snooze presets in KST: this evening 19:00 (or +3h when it is already late), tomorrow 08:00, next Monday 08:00. */
export function snoozePresets(now = Date.now()) {
  const kstNow = new Date(now + 9 * 3_600_000);
  const at = (days: number, hour: number) => Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), kstNow.getUTCDate() + days, hour - 9, 0, 0);
  const evening = kstNow.getUTCHours() < 17 ? at(0, 19) : now + 3 * 3_600_000;
  const toMonday = ((8 - kstNow.getUTCDay()) % 7) || 7;
  const when = (ms: number, withDay: boolean) => new Intl.DateTimeFormat(dateLocale(), { timeZone: KST, ...(withDay ? { weekday: "short", month: "short", day: "numeric" } : {}), hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
  return [
    { key: "evening", label: kstNow.getUTCHours() < 17 ? "This evening" : "In 3 hours", detail: `Today · ${when(evening, false)}`, until: evening },
    { key: "morning", label: "Tomorrow morning", detail: when(at(1, 8), true), until: at(1, 8) },
    { key: "week", label: "Next week", detail: when(at(toMonday, 8), true), until: at(toMonday, 8) },
  ];
}

/**
 * "원문 보기 · Gmail": prefer the Gmail app, fall back to Gmail on the web.
 * Gmail has no documented URL that opens one specific message in the app, so on phones this opens the app and copies
 * the subject for search; the exact-message jump is unverified until checked on a real Android/iOS device.
 */
export function openInGmail(webUrl: string, subject: string): "app" | "web" {
  const ua = navigator.userAgent;
  const android = /Android/i.test(ua), ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!android && !ios) { window.open(webUrl, "_blank", "noopener,noreferrer"); return "web"; }
  try { void navigator.clipboard?.writeText(subject); } catch { /* clipboard is optional */ }
  if (android) {
    window.location.href = `intent://mail.google.com/mail/#Intent;scheme=https;package=com.google.android.gm;S.browser_fallback_url=${encodeURIComponent(webUrl)};end`;
    return "app";
  }
  const started = Date.now();
  window.location.href = "googlegmail://";
  window.setTimeout(() => { if (document.visibilityState === "visible" && Date.now() - started < 2500) window.location.href = webUrl; }, 1500);
  return "app";
}

/** Turn on Delete: Google consent for gmail.modify, then back to `returnTo` (this app's Attention/Settings only). */
export const allowDeleteUrl = (returnTo: string) => `/api/gmail/connect?access=modify&returnTo=${encodeURIComponent(returnTo)}`;

/*
 * Read state for the list (2026-11-12): a mail counts as read when Gmail says so, or once it was opened in this app.
 * The app never marks Gmail itself, so mails opened here are remembered on this device (newest 800).
 */
const OPENED_KEY = "yj-attention-opened";
function openedIds(): string[] { try { const v = JSON.parse(localStorage.getItem(OPENED_KEY) ?? "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; } catch { return []; } }
export function markOpened(messageId: string) {
  try { const ids = openedIds().filter(id => id !== messageId); ids.unshift(messageId); localStorage.setItem(OPENED_KEY, JSON.stringify(ids.slice(0, 800))); } catch { /* optional */ }
}
export const openedSet = () => new Set(openedIds());
export const isRead = (item: Pick<MailItem, "messageId" | "gmailReadState">, opened: Set<string>) => item.gmailReadState === "read" || opened.has(item.messageId);
