"use client";
import { useEffect } from "react";
import { launch } from "./launch-screen";

/**
 * UX-11: marks <html data-scrolled> once the page has scrolled past 8px, which shows the top scroll fade
 * (.v2-top-fade). One passive listener, read in an animation frame, and the attribute changes only when the state
 * flips, so scrolling causes no React re-render.
 */
export default function ScrollState() {
  useEffect(() => {
    launch.done = true; // UX-17: once any app screen is up, later loads use the skeleton, never the launch screen again.
    const root = document.documentElement;
    let frame = 0, scrolled: boolean | null = null;
    const read = () => {
      frame = 0;
      const next = window.scrollY > 8;
      if (next === scrolled) return;
      scrolled = next;
      if (next) root.setAttribute("data-scrolled", ""); else root.removeAttribute("data-scrolled");
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); root.removeAttribute("data-scrolled"); };
  }, []);
  return null;
}
