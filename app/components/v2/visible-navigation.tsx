"use client";
import { useEffect } from "react";
import { isAppleTouchDevice, navigationBaseGap, nextNavigationLift, configuredNavigationScale } from "@/lib/mobile-navigation.mjs";

/** Some installed Android browsers retain a taller layout viewport than the visible screen.
 * Measure the actual bar instead of assuming position:fixed implies it is fully visible. */
export default function VisibleNavigation() {
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".v2-tabs");
    const viewport = window.visualViewport;
    // iOS keeps a fixed bottom bar in place by itself; its visual viewport shrinks for a moment while scrolling and the
    // lift then floated the dock up the screen (2026-11-21). The dock stays fixed there.
    if (!bar || !viewport || isAppleTouchDevice(navigator)) return;
    const baseScale=configuredNavigationScale(document.querySelector<HTMLMetaElement>('meta[name="viewport"]')?.content);
    let frame = 0, lift = 0;
    const update = () => {
      frame = 0;
      if (document.documentElement.dataset.keyboard === "open" || !bar.getClientRects().length) {
        lift = 0; bar.style.removeProperty("--v2-visible-lift"); return;
      }
      // Keep the same safe-area gap as the CSS base bottom. Subtract the previous lift.
      const style = getComputedStyle(bar);
      const baseGap = navigationBaseGap(style.bottom, lift);
      // UX-20: after the keyboard closes the tabs slide back in (transform transition). Measure the bar's place, not the
      // mid-slide offset, or the slide reads as clipping and the bar is left floating.
      const slide = style.transform === "none" ? 0 : new DOMMatrixReadOnly(style.transform).m42;
      const next = nextNavigationLift({current: lift, barBottom: bar.getBoundingClientRect().bottom - slide,
        viewportBottom: viewport.offsetTop + viewport.height, gap: baseGap, scale: viewport.scale/baseScale});
      if (next !== lift) { lift = next; bar.style.setProperty("--v2-visible-lift", `${lift}px`); }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    bar.addEventListener("transitionend", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {attributes: true, attributeFilter: ["data-keyboard"]});
    schedule();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect();
      viewport.removeEventListener("resize", schedule); viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule); bar.removeEventListener("transitionend", schedule); bar.style.removeProperty("--v2-visible-lift");
    };
  }, []);
  return null;
}
