"use client";
import { useEffect, useSyncExternalStore } from "react";
import { ATTENTION_CHANGED, loadSummary, peekSummary, subscribeSummary } from "./attention-api";

const count = () => { const s = peekSummary(); return !s || s.state === "not_connected" ? 0 : s.badge; };

/**
 * Count of Gmail mail still to confirm (NA-D2: Promotions are never counted), on the Attention tab and sidebar row.
 * Reads the app-wide shared summary (one request for both badges, reused across screens); a failure keeps it hidden.
 */
export default function AttentionTabBadge({ variant }: { variant: "tab" | "side" }) {
  const value = useSyncExternalStore(subscribeSummary, count, () => 0);
  useEffect(() => {
    const load = (maxAge?: number) => { void loadSummary(maxAge).catch(() => { /* hidden on failure */ }); };
    load();
    const changed = () => load(0);
    const visible = () => { if (document.visibilityState === "visible") load(60_000); };
    window.addEventListener(ATTENTION_CHANGED, changed);
    document.addEventListener("visibilitychange", visible);
    return () => { window.removeEventListener(ATTENTION_CHANGED, changed); document.removeEventListener("visibilitychange", visible); };
  }, []);
  if (value <= 0) return null;
  const text = value > 99 ? "99+" : String(value);
  return <span className={variant === "tab" ? "v2-tab-badge v2-num" : "v2-side-badge v2-num"}><span aria-hidden="true">{text}</span><span className="v2-sr-only">, {value} to confirm</span></span>;
}
