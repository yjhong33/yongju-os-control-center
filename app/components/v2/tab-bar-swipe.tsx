"use client";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode, type TouchEvent } from "react";
import { prepareNavigation } from "./navigation-intent";
import { primaryNeighbor } from "./primary-neighbor";

/** Bottom tabs: swipe left to open the next tab, right for the previous one. Mostly-vertical drags are ignored. */
export default function TabBarSwipe({ hrefs, index, children }: { hrefs: string[]; index: number; children: ReactNode }) {
  const router = useRouter();
  const nav = useRef<HTMLElement>(null);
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
    const next = primaryNeighbor(hrefs,index,dx<0?1:-1,nav.current?.closest('.v2-root')??document);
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
    const next = primaryNeighbor(hrefs,index,dx<0?1:-1,nav.current?.closest('.v2-root')??document);
    if (next) router.push(next);
  };
  return <nav ref={nav} className="v2-tabs" aria-label="Main" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={() => { start.current = null; }}>{children}</nav>;
}
