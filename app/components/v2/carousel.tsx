"use client";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontally swipeable card set (UX-10; WAI-ARIA carousel without auto-rotation).
 * - Native scroll with snap points, so touch, trackpad, momentum and keyboard focus all work; nothing auto-advances.
 * - The next card peeks in at the edge so it is clear there is more.
 * - Page indicator: the current page is a long capsule, others are small dots. It follows the real scroll position, and
 *   each dot is a button (44×44px target, neighbours overlapping) that moves to that page. Screen readers hear "Page 2 of 5".
 * - One card → no indicator and the card takes the full width.
 * - Respects prefers-reduced-motion (jumps instead of smooth scrolling).
 */
export default function Carousel({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const slides = Children.toArray(children);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const n = slides.length;
  const measure = useCallback(() => {
    const el = track.current; if (!el) return;
    const items = [...el.children] as HTMLElement[]; if (!items.length) return;
    const max = el.scrollWidth - el.clientWidth;
    let best = 0, dist = Infinity;
    if (el.scrollLeft >= max - 2) best = items.length - 1;
    else items.forEach((item, i) => { const d = Math.abs(item.offsetLeft - items[0].offsetLeft - el.scrollLeft); if (d < dist) { dist = d; best = i; } });
    setIndex(best);
  }, []);
  useEffect(() => {
    const el = track.current; if (!el) return;
    let frame = 0;
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    el.addEventListener("scroll", onScroll, { passive: true }); window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(frame); el.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [measure]);
  const go = (i: number) => {
    const el = track.current; if (!el) return;
    const items = [...el.children] as HTMLElement[];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: items[i].offsetLeft - items[0].offsetLeft, behavior: reduce ? "auto" : "smooth" });
    setIndex(i);
  };
  return <section className={`v2-carousel${className ? ` ${className}` : ""}`} aria-roledescription="carousel" aria-label={label} data-single={n < 2 || undefined}>
    <div ref={track} className="v2-carousel-track">
      {slides.map((slide, i) => <div key={i} className="v2-carousel-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`}>{slide}</div>)}
    </div>
    {n > 1 && <div className="v2-dots" role="group" aria-label={`${label} pages`}>
      {slides.map((_, i) => <button key={i} type="button" className="v2-dot-btn" aria-label={`Page ${i + 1} of ${n}`} aria-current={i === index ? "true" : undefined} onClick={() => go(i)}><span className="v2-dot-mark" aria-hidden="true" /></button>)}
    </div>}
    <span className="v2-sr-only" aria-live="polite">{n > 1 ? `Page ${index + 1} of ${n}` : ""}</span>
  </section>;
}
