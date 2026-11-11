"use client";
import { useEffect, useState } from "react";
import { ATTENTION_CHANGED, attentionApi } from "./attention-api";

const KEY = "yongju-attention-badge";
const read = () => { try { const n = Number(sessionStorage.getItem(KEY)); return Number.isFinite(n) && n > 0 ? n : 0; } catch { return 0; } };

/**
 * Count of Gmail mail still to confirm (NA-D2: Promotions are never counted). Shown on the Attention tab and sidebar row.
 * The last value is kept for the session so the badge does not flash while the next page loads; any failure hides it.
 */
export default function AttentionTabBadge({ variant }: { variant: "tab" | "side" }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => { if (alive) setCount(read()); });
    const load = () => attentionApi.summary().then(s => {
      const n = s.state === "not_connected" ? 0 : s.badge;
      try { sessionStorage.setItem(KEY, String(n)); } catch { /* optional */ }
      if (alive) setCount(n);
    }).catch(() => { if (alive) setCount(0); });
    void load();
    const onFocus = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener(ATTENTION_CHANGED, load);
    document.addEventListener("visibilitychange", onFocus);
    return () => { alive = false; window.removeEventListener(ATTENTION_CHANGED, load); document.removeEventListener("visibilitychange", onFocus); };
  }, []);
  if (count <= 0) return null;
  const text = count > 99 ? "99+" : String(count);
  return <span className={variant === "tab" ? "v2-tab-badge v2-num" : "v2-side-badge v2-num"}><span aria-hidden="true">{text}</span><span className="v2-sr-only">, {count} to confirm</span></span>;
}
