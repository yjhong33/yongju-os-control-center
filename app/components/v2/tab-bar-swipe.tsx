"use client";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode, type TouchEvent } from "react";

/** Bottom tabs: swipe left to open the next tab, right for the previous one. Mostly-vertical drags are ignored. */
export default function TabBarSwipe({ hrefs, index, children }: { hrefs: string[]; index: number; children: ReactNode }) {
  const router = useRouter();
  const start = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const from = start.current, touch = event.changedTouches[0];
    start.current = null;
    if (!from || !touch || index < 0) return;
    const dx = touch.clientX - from.x, dy = touch.clientY - from.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = hrefs[index + (dx < 0 ? 1 : -1)];
    if (next) router.push(next);
  };
  return <nav className="v2-tabs" aria-label="Main" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>{children}</nav>;
}
