"use client";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type TouchEvent } from "react";
import { prepareNavigation } from "./navigation-intent";

/** Bottom tabs: swipe left to open the next tab, right for the previous one. Mostly-vertical drags are ignored.
 * UX-27: a marker (.v2-tab-ink) sits under the current tab and slides to a tapped tab at once, before the next screen
 * is drawn; the bar carries data-pending-tab (the tapped tab's position) meanwhile. Without JS the static aria-current capsule shows instead. */
export default function TabBarSwipe({ hrefs, index, children }: { hrefs: string[]; index: number; children: ReactNode }) {
  const router = useRouter();
  const bar = useRef<HTMLElement>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [seenIndex, setSeenIndex] = useState(index);
  if (seenIndex !== index) { setSeenIndex(index); setPending(null); }
  const target = pending ?? index;

  // Place the marker over the target tab, measured from the real layout (paddings differ by theme and width).
  useLayoutEffect(() => {
    const nav = bar.current, ink = nav?.querySelector<HTMLElement>(".v2-tab-ink");
    if (!nav || !ink) return;
    let frame = 0;
    const place = () => {
      const tab = nav.querySelectorAll<HTMLElement>(".v2-tab")[target];
      if (!tab || target < 0) { delete nav.dataset.ink; return; }
      ink.style.translate = `${tab.offsetLeft}px ${tab.offsetTop}px`;
      ink.style.width = `${tab.offsetWidth}px`;
      ink.style.height = `${tab.offsetHeight}px`;
      nav.dataset.ink = "";
      // Slide only after the first placement, so the marker never sweeps in from the left edge on load.
      if (!frame && !("inkReady" in nav.dataset)) frame = requestAnimationFrame(() => { nav.dataset.inkReady = ""; });
    };
    place();
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("resize", place); cancelAnimationFrame(frame); };
  }, [target]);

  const onClick = (event: MouseEvent<HTMLElement>) => {
    // No defaultPrevented check: Link itself cancels the click to navigate in-app.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const tab = (event.target as Element).closest?.("a.v2-tab");
    if (!tab || tab.getAttribute("aria-current") === "page") return;
    const tabs = Array.from(bar.current?.querySelectorAll(".v2-tab") ?? []);
    const at = tabs.indexOf(tab);
    if (at >= 0) setPending(at);
  };
  const start = useRef<{ x: number; y: number; prepared: boolean } | null>(null);
  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    start.current = touch ? { x: touch.clientX, y: touch.clientY, prepared: false } : null;
  };
  const onTouchMove = (event: TouchEvent<HTMLElement>) => {
    const from = start.current, touch = event.touches[0];
    if (!from || !touch || from.prepared) return;
    const dx = touch.clientX - from.x, dy = touch.clientY - from.y;
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.5 || index < 0) return;
    const next = hrefs[index + (dx < 0 ? 1 : -1)];
    if (!next) return;
    from.prepared = true;
    router.prefetch(next);
    prepareNavigation(next);
  };
  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const from = start.current, touch = event.changedTouches[0];
    start.current = null;
    if (!from || !touch || index < 0) return;
    const dx = touch.clientX - from.x, dy = touch.clientY - from.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = hrefs[index + (dx < 0 ? 1 : -1)];
    if (next) { setPending(index + (dx < 0 ? 1 : -1)); router.push(next); }
  };
  return <nav ref={bar} className="v2-tabs" aria-label="Main" data-pending-tab={pending ?? undefined} onClick={onClick} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={() => { start.current = null; }}>
    {children}<span className="v2-tab-ink" aria-hidden="true" />
  </nav>;
}
