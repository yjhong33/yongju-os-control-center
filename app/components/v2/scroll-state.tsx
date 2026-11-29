"use client";
import { useEffect } from "react";
import { endLaunch } from "./launch-screen";
import { applyPrefs, readPrefs } from "./settings/preferences";

/**
 * UX-11: marks <html data-scrolled> once the page has scrolled past 8px (Home uses it for the page and status-bar colour;
 * the top scroll fade it once showed was removed 2026-11-30). One passive listener, read in an animation frame, and the attribute changes only when the state
 * flips, so scrolling causes no React re-render.
 */
export default function ScrollState() {
  useEffect(() => {
    endLaunch(); // UX-18: once any app screen is up, later loads use the skeleton, never the start screen again.
    // The <html> flags set before first paint (text size, motion, Mail, Android) are set again here: a screen whose
    // first HTML no longer matches (React then redraws from the root) would otherwise drop them (2026-11-25).
    applyPrefs(readPrefs());
    const root = document.documentElement;
    let frame = 0, fade = -1, scrolled: boolean | null = null, lastY = window.scrollY, dockMin = false, upAcc = 0;
    const setDock = (min: boolean) => { if (min === dockMin) return; dockMin = min; if (min) root.setAttribute("data-dock-min", ""); else root.removeAttribute("data-dock-min"); };
    const read = () => {
      frame = 0;
      // The dock shrinks while scrolling down (iOS 26 tab bar) and stays small until a deliberate scroll up (36px) or
      // the top of the page. The bounce at the bottom edge (iOS rubber band) never counts as scrolling up (2026-11-18).
      const y = window.scrollY, dy = y - lastY, max = root.scrollHeight - window.innerHeight;
      lastY = y;
      if (y < 60) { upAcc = 0; setDock(false); }
      else if (dy > 0) { upAcc = 0; if (y > 120) setDock(true); }
      else if (dy < 0 && y < max - 6) { upAcc -= dy; if (upAcc > 36) setDock(false); }
      // The top blur grows with the scroll (2026-11-25, user: "tiny at first, growing as I scroll"): 0 → 1 over 160px.
      const p = Math.min(1, Math.max(0, (y - 8) / 160));
      if (p !== fade) { fade = p; root.style.setProperty("--scroll-fade", p.toFixed(3)); }
      const next = window.scrollY > 8;
      if (next === scrolled) return;
      scrolled = next;
      if (next) root.setAttribute("data-scrolled", ""); else root.removeAttribute("data-scrolled");
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); root.removeAttribute("data-scrolled"); root.removeAttribute("data-dock-min"); root.style.removeProperty("--scroll-fade"); };
  }, []);
  return null;
}
