"use client";
import { useEffect } from "react";
import { YhMark, YIcon } from "./brand";

/**
 * UX-18 start screen: the existing Y icon on the left and "YH" (Source Serif 4 outlines) on the right, centred on the
 * page colour. It is shown only while Home's code and first data load on a cold start — no minimum time, never again
 * once any app screen has appeared (in-app loads use the shell skeleton) — then fades out over 180 ms (instantly with
 * reduced motion).
 *
 * Colours: inline Midnight values so the first painted frame is right before any stylesheet. A Light browser tab
 * repaints it in Light from the pre-paint style in app/layout.tsx (no dark flash); an installed Light app keeps it dark,
 * because Android's system splash before it is always the manifest's dark colour, and fades into the Light Home.
 * Android itself draws only the centred icon on its own splash; this horizontal lockup is the web start screen after it.
 */
export const launch = { done: false };
export default function LaunchScreen({ leaving = false, onGone }: { leaving?: boolean; onGone?: () => void }) {
  useEffect(() => {
    if (!leaving) return;
    launch.done = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => onGone?.(), reduce ? 0 : 200);
    return () => clearTimeout(timer);
  }, [leaving, onGone]);
  return <div className="yh-launch" role="status" aria-label="Opening YH manager" data-private-shell-loading="" data-leaving={leaving || undefined}
    style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", background: "#0E0F11", color: "#ECECEE", colorScheme: "dark" }}>
    <span className="yh-launch-lockup" style={{ display: "inline-flex", alignItems: "center", gap: 14 }}>
      <YIcon size={44} /><YhMark height={28} />
    </span>
  </div>;
}
