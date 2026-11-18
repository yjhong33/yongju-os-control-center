"use client";
import { useEffect } from "react";
import { endLaunch } from "./launch-screen";

/**
 * UX-11: marks <html data-scrolled> once the page has scrolled past 8px, which shows the top scroll fade
 * (.v2-top-fade). One passive listener, read in an animation frame, and the attribute changes only when the state
 * flips, so scrolling causes no React re-render.
 */
export default function ScrollState() {
  useEffect(() => {
    endLaunch(); // UX-18: once any app screen is up, later loads use the skeleton, never the start screen again.
    const root = document.documentElement;
    let frame = 0, scrolled: boolean | null = null, lastY = window.scrollY, dockMin = false;
    const read = () => {
      frame = 0;
      // HIG pass (2026-11-18): like the iOS 26 tab bar, the dock shrinks while scrolling down and returns on the way up.
      const y = window.scrollY, dy = y - lastY;
      if (Math.abs(dy) > 6 || y < 60) {
        const min = y > 120 && dy > 0;
        if (min !== dockMin) { dockMin = min; if (min) root.setAttribute("data-dock-min", ""); else root.removeAttribute("data-dock-min"); }
        lastY = y;
      }
      const next = window.scrollY > 8;
      if (next === scrolled) return;
      scrolled = next;
      if (next) root.setAttribute("data-scrolled", ""); else root.removeAttribute("data-scrolled");
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); root.removeAttribute("data-scrolled"); root.removeAttribute("data-dock-min"); };
  }, []);
  return null;
}
