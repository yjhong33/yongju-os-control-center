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
      if (!status?.ok || !status.configured || status.scope !== "gmail.readonly" || !["configured", "connected"].includes(status.state) || status.failure || status.syncInProgress) return;
      const dueAt = Number(status.nextAllowedAt ?? 0);
      if (Number.isFinite(dueAt) && dueAt > Date.now()) return;
      const response = await fetch("/api/gmail/sync-recent", { method: "POST", cache: "no-store", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" });
      const result = await response.json().catch(() => null) as GmailSyncResult | null;
      if (response.ok && result?.ok && result.state === "connected") window.dispatchEvent(new Event("yongju-gmail-refresh"));
    } catch {
      // Preserve the last successful snapshot; server-side backoff controls the next eligible attempt.
    }
  })().finally(() => { inFlight = null; });
  return inFlight;
}

export default function GmailAutoSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => { if (document.visibilityState === "visible") void refreshIfDue(); };
    const onVisibility = () => { if (document.visibilityState === "visible") tick(); };
    tick();
    timer = setInterval(tick, INTERVAL);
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
