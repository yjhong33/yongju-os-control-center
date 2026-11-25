"use client";
import { useEffect } from "react";
import { readPrefs } from "./settings/preferences";

const INTERVAL = 15 * 60_000; // 2026-11-25: was 5 min; each run costs Gmail calls and D1 reads/writes
// Responsiveness (2026-11-16): every screen mounts its own AppShell, so this used to run a status read + an Attention
// sync POST on every tab tap, and the "gmail refresh" it announced made the new screen re-read its mail data. Now one
// run per 15 minutes for the whole tab (kept across client navigation), started after the new screen's own reads.
const FIRST_DELAY = 2500;
let lastRun = -Infinity;
let inFlight: Promise<void> | null = null;

type GmailStatus = {
  ok: boolean;
  configured: boolean;
  scope: string;
  state: string;
  failure: string | null;
  syncInProgress: boolean;
  nextAllowedAt: number | null;
};

type GmailSyncResult = { ok?: boolean; state?: string; stored?: number; removed?: number | unknown[] };
/** Something actually changed in the mailbox (D1 read budget, 2026-11-25): a quiet or throttled run must not make every
 *  mail view re-read the whole mailbox. */
const changedMail = (r: GmailSyncResult | null) => Boolean(r?.ok) && r?.state !== "throttled"
  && (Number(r?.stored ?? 0) > 0 || (Array.isArray(r?.removed) ? r.removed.length > 0 : Number(r?.removed ?? 0) > 0) || r?.state === "more_available");

async function refreshIfDue(gap = INTERVAL) {
  if (!readPrefs().mail) return; // Mail is off (Settings › 메일): no Gmail check at all
  if (inFlight) return inFlight;
  if (Date.now() - lastRun < gap) return;
  lastRun = Date.now();
  inFlight = (async () => {
    try {
      const statusResponse = await fetch("/api/gmail/status", { cache: "no-store", credentials: "same-origin" });
      if (!statusResponse.ok) return;
      const status = await statusResponse.json() as GmailStatus;
      if (!status?.ok || !status.configured || status.state === "not_connected") return;
      // Project-label mail keeps its own gates (scope, failure, running lease, backoff). The Attention mailbox no longer
      // waits on them (2026-11-12: a stuck or backed-off project sync kept Attention at "synced Thu"); its own server-side
      // 5-minute throttle applies, and a connection problem is recorded and shown as "Sync failed".
      const projectReady = ["gmail.readonly", "gmail.modify"].includes(status.scope) && ["configured", "connected", "cached", "authorized_read_pending"].includes(status.state)
        && !status.failure && !status.syncInProgress && !(Number(status.nextAllowedAt ?? 0) > Date.now());
      if (projectReady) await fetch("/api/gmail/sync-recent", { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
      const attention = await fetch("/api/gmail/attention/sync", { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
      const inboxResult = await attention.json().catch(() => null) as GmailSyncResult | null;
      if (attention.ok && changedMail(inboxResult)) window.dispatchEvent(new Event("yongju-gmail-refresh"));
    } catch {
      // Preserve the last successful snapshot; server-side backoff controls the next eligible attempt.
    }
  })().finally(() => { inFlight = null; });
  return inFlight;
}

/** Opening the Mail screen checks Gmail now unless it was checked in the last 2 minutes (2026-11-25, user: "mail doesn't
 *  sync" — with the 15-minute background check, new mail waited up to 15 minutes). The server still throttles to 5 minutes. */
export function syncMailSoon() { return refreshIfDue(2 * 60_000); }

export default function GmailAutoSync() {
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") void refreshIfDue(); };
    const onVisibility = () => { if (document.visibilityState === "visible") tick(); };
    const first = window.setTimeout(tick, FIRST_DELAY);
    const timer = setInterval(tick, INTERVAL);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearTimeout(first);
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", tick);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return null;
}
