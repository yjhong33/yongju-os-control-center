"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { CurlioMark, MomentMark } from "./brand";

/**
 * Start screen (UX-20): the Moment mark + "Curlio" centred, "Moment Lab" at the foot, on the page colour. The installed-app
 * icons (public/app-icon*.png, which Android also draws on its own system splash before this screen) show the same mark.
 * Motion (keyframes in app/layout.tsx PAINT_BOOT, so it runs from the first paint): the first frame repeats Android's
 * system splash (the mark alone, centred, at the splash icon's size); the mark turns once while it shrinks into its lockup
 * place (100–800 ms), the dot pops, the name rises at 450 ms and "Moment Lab" at 700 ms. If Home is still loading, the screen becomes
 * the waiting state: only the mark keeps turning (1.6 s loop) and "Just a moment" appears. Home's loading steps mount this
 * screen again (first HTML → code loading → data loading → fading cover); each later copy is put on the first copy's
 * timeline (`--launch-e`), so the motion plays once and never restarts. Reduced motion: no movement, the
 * waiting line still appears. It is shown only while Home's code and first data load on a cold start — no minimum time,
 * never again once any app screen has appeared (in-app loads use the shell skeleton) — then fades out over 180 ms
 * (instantly with reduced motion).
 *
 * Colours: inline Midnight values so the first painted frame is right before any stylesheet. A Light browser tab
 * repaints it in Light from the pre-paint style in app/layout.tsx (no dark flash); an installed Light app keeps it dark,
 * because Android's system splash before it is always the manifest's dark colour, and fades into the Light Home.
 * The system splash's exact icon size is chosen by Android (and differs by version/launcher), so the two can't be pixel-matched.
 */
export const launch: { done: boolean; t0?: number } = { done: false };
const motion = (root?: Element) => document.getAnimations().filter((a): a is CSSAnimation => a instanceof CSSAnimation && a.animationName.startsWith("curlio-")
  && (!root || root.contains((a.effect as KeyframeEffect | null)?.target ?? null)));
const startOf = (list: Animation[]) => { const t = list.map(a => a.startTime).filter(v => v !== null).map(Number); return t.length ? Math.min(...t) : null; };
// The start screen in the first HTML is already moving when this code arrives: its start is the shared timeline's origin.
if (typeof document !== "undefined") launch.t0 = startOf(motion()) ?? undefined;
export default function LaunchScreen({ leaving = false, onGone }: { leaving?: boolean; onGone?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const own = startOf(motion(el)) ?? Number(document.timeline.currentTime ?? performance.now());
    launch.t0 ??= own;
    if (own > launch.t0) el.style.setProperty("--launch-e", `${Math.round(own - launch.t0)}ms`);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    launch.done = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => onGone?.(), reduce ? 0 : 200);
    return () => clearTimeout(timer);
  }, [leaving, onGone]);
  return <div ref={ref} className="yh-launch" role="status" aria-label="Opening Curlio" data-private-shell-loading="" data-leaving={leaving || undefined}
    style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", background: "#141A2E", color: "#F5F2EC", colorScheme: "dark", ["--curlio-accent" as string]: "#E39A5B" }}>
    {/* The lockup sits at the true centre (as on the system splash); the waiting line and the foot are placed around it. */}
    <span className="yh-launch-lockup" style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 14 }}>
      <MomentMark size={44} />
      <span className="yh-launch-word" style={{ display: "inline-flex" }}><CurlioMark fontSize={40} /></span>
      <span className="yh-launch-wait" aria-hidden="true" style={{ position: "absolute", top: "calc(100% + 28px)", left: 0, right: 0, textAlign: "center", whiteSpace: "nowrap", fontSize: 14, lineHeight: "20px", fontWeight: 500, color: "var(--curlio-quiet, #9C9890)", opacity: 0 }}>Just a moment</span>
    </span>
    <span className="yh-launch-foot" style={{ position: "absolute", left: 24, right: 24, bottom: "calc(72px + env(safe-area-inset-bottom))", textAlign: "center", fontSize: 14, lineHeight: "20px", fontWeight: 600, letterSpacing: "0.22em", textIndent: "0.22em", color: "var(--curlio-quiet, #9C9890)" }}>Moment Lab</span>
  </div>;
}
