"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { MomentMark } from "./brand";
import { SCENERY } from "./home/scenery";

/**
 * Start screen (UX-26, design "Moment Lab Splash": 첫 화면 · Launch → 대기화면 · Loading): the Moment mark + "Curlio" centred,
 * "Moment Lab" at the foot, on the design's ground #161616. The installed-app icons (public/app-icon*.png, which Android also
 * draws on its own system splash before this screen) show the same mark on the same ground.
 * Motion (keyframes in app/layout.tsx PAINT_BOOT, so it runs from the first paint): the ring turns in from a quarter turn
 * back while it fades in (0–900 ms), the dot pops, "Curlio" rises at 350 ms and "Moment Lab" at 650 ms. If Home is still
 * loading, the screen becomes the waiting state: the mark orbits (1.6 s loop), the dot pulses and "잠시만 기다려 주세요"
 * appears and breathes. One copy (LaunchHold in home-deferred.tsx) stays mounted through every loading step (first HTML →
 * code loading → data loading → fading cover); Home only says when it is ready (releaseLaunch). Until 2026-11-25 each step
 * mounted its own copy, and on an iPhone every swap of the element showed as a flicker.
 * Reduced motion: no movement, the waiting line still appears. It is shown only while Home's code and first data load on a
 * cold start — no minimum time, never again once any app screen has appeared (in-app loads use the shell skeleton) — then
 * fades out over 180 ms (instantly with reduced motion).
 *
 * 2026-11-24 redesign (user: "too bold and heavy for a gentle app; match the onboarding"): the onboarding's dusk — a night
 * dark sky — with a faint ridge line at the foot, a light-weight "30 Days" and a warm mark.
 * Colours: inline dark values so the first painted frame is right before any stylesheet. A Light browser tab repaints it
 * in Light from the pre-paint style in app/layout.tsx (no dark flash). Since 2026-11-25 an installed Light app does the
 * same (it used to stay dark to match Android's system splash; on an iPhone that read as a dark flash). While it shows,
 * the status bar (theme-color) takes the start screen's colour and gets the page's back when it leaves.
 */
export const launch: { done: boolean; t0?: number; bar?: string | null } = { done: false };
// Edge colours (2026-11-26, user screenshot: "a block at the bottom cuts the picture"). iOS 26 tints the status-bar and
// home-indicator strips with the background-color of the fixed element touching that edge, not with its gradient. So the
// ground's colour is the sky's top colour, and a fixed base band at the foot carries the ridge's bottom colour (the far,
// mid and near layers over the sky's last stop): each strip continues the picture next to it.
// 2026-12-04 (owner: "brighter — start the day fresh"): a clear morning sky with a soft sun haze above the lockup, the
// icon's mineral ridges at the foot; ink is deep teal on the light sky.
const GROUND = "radial-gradient(70% 42% at 50% 34%, rgba(255, 255, 255, 0.5), transparent 70%), #6fa3c4 linear-gradient(180deg, #6fa3c4 0%, #9cc4d9 40%, #cfe3e8 66%, #e6eee9 78%, #e6eee9 100%)";
export const LAUNCH_BASE = "#1f3a3a";
const motion = (root?: Element) => document.getAnimations().filter((a): a is CSSAnimation => a instanceof CSSAnimation && a.animationName.startsWith("curlio-")
  && (!root || root.contains((a.effect as KeyframeEffect | null)?.target ?? null)));
const startOf = (list: Animation[]) => { const t = list.map(a => a.startTime).filter(v => v !== null).map(Number); return t.length ? Math.min(...t) : null; };
const bar = () => document.querySelector<HTMLMetaElement>("meta[name=theme-color]");
/** Marks the cold start over and gives the status bar the page's colour back (also called once any app screen is up). */
export function endLaunch() { launch.done = true; if (launch.bar != null) { bar()?.setAttribute("content", launch.bar); launch.bar = null; } }
// The start screen in the first HTML is already moving when this code arrives: its start is the shared timeline's origin.
if (typeof document !== "undefined") launch.t0 = startOf(motion()) ?? undefined;
// Cold start: Home (or a failed load) releases the one start screen; it then fades over the ready screen.
let released = false;
const listeners = new Set<() => void>();
export function releaseLaunch() { if (released) return; released = true; listeners.forEach(f => f()); }
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** Releases the start screen once it has been committed (rendered by Home when its first screen is ready). */
export function LaunchRelease() { useEffect(() => releaseLaunch(), []); return null; }
/** The single start screen of a cold start: mounted with the first HTML and kept until it has faded out. */
export function LaunchHold() {
  const [on, setOn] = useState(() => !launch.done);
  const leaving = useSyncExternalStore(subscribe, () => released, () => false);
  const gone = useCallback(() => setOn(false), []);
  return on ? <LaunchScreen leaving={leaving} onGone={gone} /> : null;
}
export default function LaunchScreen({ leaving = false, onGone }: { leaving?: boolean; onGone?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const own = startOf(motion(el)) ?? Number(document.timeline.currentTime ?? performance.now());
    launch.t0 ??= own;
    if (own > launch.t0) el.style.setProperty("--launch-e", `${Math.round(own - launch.t0)}ms`);
    const meta = bar();
    if (meta && launch.bar === undefined && !launch.done) { launch.bar = meta.getAttribute("content"); meta.setAttribute("content", getComputedStyle(el).backgroundColor); }
  }, []);
  useEffect(() => {
    if (!leaving) return;
    endLaunch();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => onGone?.(), reduce ? 0 : 200);
    return () => clearTimeout(timer);
  }, [leaving, onGone]);
  return <div ref={ref} className="yh-launch" role="status" aria-label="Opening 30 Days" data-private-shell-loading="" data-leaving={leaving || undefined}
    style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", overflow: "hidden", background: GROUND, color: "#173a47", colorScheme: "light", ["--curlio-accent" as string]: "#1d4a5a", ["--curlio-quiet" as string]: "#3e6370" }}>
    {/* A faint ridge line at the foot, the same land as Home and the onboarding. */}
    <svg aria-hidden="true" viewBox="330 0 560 200" preserveAspectRatio="xMidYMax slice" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: "34%" }}>
      <path d={SCENERY.far} fill="rgba(108, 150, 166, 0.55)" /><path d={SCENERY.mid} fill="#4f7a7e" /><path d={SCENERY.near} fill="#1f3a3a" />
    </svg>
    <i className="yh-launch-base" aria-hidden="true" style={{ position: "fixed", left: 0, right: 0, bottom: 0, height: "calc(env(safe-area-inset-bottom) + 12px)", background: LAUNCH_BASE }} />
    {/* The lockup sits at the true centre (as on the system splash); the waiting line and the foot are placed around it. */}
    <span className="yh-launch-lockup" style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 12 }}>
      <MomentMark size={40} />
      <span className="yh-launch-word" style={{ display: "inline-flex", fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Segoe UI\", Roboto, \"Apple SD Gothic Neo\", sans-serif", fontSize: 26, lineHeight: 1, fontWeight: 300, letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap" }}>30 Days</span>
      {/* The motto (2026-11-25): what 30 Days is for, under the name. */}
      <span className="yh-launch-motto" lang="ko" aria-hidden="true" style={{ position: "absolute", top: "calc(100% + 16px)", left: -60, right: -60, textAlign: "center", whiteSpace: "nowrap", fontSize: 13, lineHeight: "18px", fontWeight: 400, letterSpacing: "0.06em", color: "var(--curlio-quiet, #CAD8D8)" }}>30일, 내가 변하기 위한 시간</span>
      <span className="yh-launch-wait" lang="ko" aria-hidden="true" style={{ position: "absolute", top: "calc(100% + 52px)", left: -40, right: -40, textAlign: "center", whiteSpace: "nowrap", fontSize: 13, lineHeight: "20px", fontWeight: 400, letterSpacing: "0.02em", color: "var(--curlio-quiet, #CAD8D8)", opacity: 0 }}><span className="yh-launch-breathe">잠시만 기다려 주세요</span></span>
    </span>
    <span className="yh-launch-foot" style={{ position: "absolute", left: 24, right: 24, bottom: "calc(64px + env(safe-area-inset-bottom))", textAlign: "center", fontSize: 11, lineHeight: "16px", fontWeight: 500, letterSpacing: "0.32em", textIndent: "0.32em", textTransform: "uppercase", color: "rgba(255, 255, 255, 0.82)" }}>Moment Lab</span>
  </div>;
}
