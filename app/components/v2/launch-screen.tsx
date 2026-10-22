"use client";
import { useEffect } from "react";
import { Wordmark, YIcon } from "./brand";

/**
 * UX-17 launch screen (Claude-style): the dark page with the existing Y icon and the "YH manager" serif wordmark side by
 * side in the middle. It continues the Android system splash (same #0E0F11 background, same icon) and is shown only while
 * the first screen's code and data load on a cold start — never a minimum time, never again after Home has appeared
 * (in-app loads use the shell skeleton). It is styled inline so the first painted frame is already correct, before any
 * stylesheet arrives. When Home is ready it fades out over 180 ms (instantly with reduced motion), so a Light theme
 * appears underneath without a hard switch.
 */
export const launch = { done: false };
const BG = "#0E0F11";
export default function LaunchScreen({ leaving = false, onGone }: { leaving?: boolean; onGone?: () => void }) {
  useEffect(() => {
    if (!leaving) return;
    launch.done = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => onGone?.(), reduce ? 0 : 200);
    return () => clearTimeout(timer);
  }, [leaving, onGone]);
  return <div className="yh-launch" role="status" aria-label="Opening YH manager" data-private-shell-loading="" data-leaving={leaving || undefined}
    style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", background: BG, color: "#ECEDEE", colorScheme: "dark" }}>
    <span style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
      <YIcon size={40} /><Wordmark height={30} />
    </span>
  </div>;
}
