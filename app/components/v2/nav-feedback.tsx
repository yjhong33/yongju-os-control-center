"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const clear = () => {
  document.querySelectorAll("[data-nav-pending-target]").forEach(el => el.removeAttribute("data-nav-pending-target"));
  delete document.documentElement.dataset.navPending;
};

/**
 * Instant feedback for tab and menu navigation (user report 2026-11-12: screens answered "one beat late").
 * A client navigation keeps the old screen until the next one's payload arrives (250–650 ms on a phone network), so
 * nothing moved after a tap. On click the tapped tab/menu row is shown as current at once and a thin progress line
 * starts at the top; both clear when the route changes (or after 8 s if the navigation never lands).
 */
export default function NavFeedback() {
  const pathname = usePathname();
  useEffect(() => { clear(); }, [pathname]);
  useEffect(() => {
    let timer = 0;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a.v2-tab, a.v2-nav");
      const href = link?.getAttribute("href");
      if (!link || !href || !href.startsWith("/") || link.getAttribute("aria-current") === "page") return;
      clear();
      document.querySelectorAll(`a.v2-tab[href="${CSS.escape(href)}"], a.v2-nav[href="${CSS.escape(href)}"]`).forEach(el => el.setAttribute("data-nav-pending-target", ""));
      document.documentElement.dataset.navPending = "1";
      window.clearTimeout(timer); timer = window.setTimeout(clear, 8000);
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("pageshow", clear);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("pageshow", clear); window.clearTimeout(timer); };
  }, []);
  return <div className="v2-nav-progress" aria-hidden="true" />;
}
