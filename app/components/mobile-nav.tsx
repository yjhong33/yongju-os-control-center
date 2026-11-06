"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NAV_ITEMS, type NavKey } from "./nav-items";

export default function MobileNav({ active }: { active: NavKey }) {
  // 누르는 즉시 표시를 옮겨 화면 전환을 기다리는 동안에도 반응이 보이게 한다.
  const [current, setCurrent] = useState<NavKey>(active);
  const [seenActive, setSeenActive] = useState<NavKey>(active);
  const [hidden, setHidden] = useState(false);
  if (seenActive !== active) {
    setSeenActive(active);
    setCurrent(active);
  }
  const index = Math.max(0, NAV_ITEMS.findIndex((item) => item.key === current));

  // 아래로 스크롤하면 숨기고, 위로 올리거나 맨 위·맨 아래에 닿으면 다시 보인다.
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    function onScroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const delta = y - last;
        const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 96;
        if (y < 80 || nearBottom || delta < -8) setHidden(false);
        else if (delta > 10) setHidden(true);
        if (Math.abs(delta) > 8) last = y;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, []);

  return (
    <nav
      onFocus={() => setHidden(false)}
      className={`fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#091426]/90 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-12px_35px_rgba(0,0,0,.25)] backdrop-blur-xl transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none lg:hidden ${hidden ? "translate-y-[calc(100%+4px)]" : "translate-y-0"}`}
      aria-label="모바일 주요 메뉴"
    >
      <div className="relative mx-auto grid max-w-md grid-cols-4 gap-1">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[calc((100%-.75rem)/4)] rounded-xl bg-cyan-300/12 shadow-[inset_0_1px_0_rgba(165,243,252,.18),0_0_22px_rgba(34,211,238,.12)] transition-transform duration-500 ease-[cubic-bezier(.34,1.56,.64,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(calc(${index} * (100% + .25rem)))` }}
        >
          <span className="absolute left-1/2 top-0 h-[2px] w-6 -translate-x-1/2 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,.9)]" />
        </span>
        {NAV_ITEMS.map(({ key, href, mobileLabel, icon: Icon }) => {
          const isActive = current === key;
          return (
            <Link
              key={key}
              href={href}
              onClick={() => setCurrent(key)}
              aria-current={active === key ? "page" : undefined}
              className={`tap relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium ${isActive ? "text-cyan-200" : "text-slate-500 hover:text-slate-200"}`}
            >
              <span key={`${key}-${isActive}`} className={isActive ? "motion-bounce" : undefined}><Icon className="h-5 w-5" /></span>
              {mobileLabel}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
