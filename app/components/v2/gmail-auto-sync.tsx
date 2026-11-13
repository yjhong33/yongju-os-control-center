"use client";
import { useEffect } from "react";

const INTERVAL = 5 * 60_000;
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

type GmailSyncResult = { ok?: boolean; state?: string };

async function refreshIfDue() {
  if (inFlight) return inFlight;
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
      if (attention.ok && inboxResult?.ok) window.dispatchEvent(new Event("yongju-gmail-refresh"));
    } catch {
      // Preserve the last successful snapshot; server-side backoff controls the next eligible attempt.
    }
  })().finally(() => { inFlight = null; });
  return inFlight;
}

export default function GmailAutoSync() {
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") void refreshIfDue(); };
    const onVisibility = () => { if (document.visibilityState === "visible") tick(); };
    tick();
    const timer = setInterval(tick, INTERVAL);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", tick);
    window.addEventListener("focus", tick);
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", tick);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return null;
}
