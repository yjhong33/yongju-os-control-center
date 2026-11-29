"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { prepareNavigation } from "./navigation-intent";

// Responsiveness (2026-11-16). A native app keeps its tabs in memory, so a tap shows the screen at once. Here every tab
// was three round trips in a row (page payload → screen code → data). Once per visit, when the first screen has
// settled and the browser is idle, fetch the other dock screens' page payload and code (no private data, no provider
// calls; the one exception is the mailbox's first page from D1), so a tap only waits for that screen's own data. Skipped on Save-Data / 2G.
let done = false;
const SCREENS: Record<string, () => Promise<unknown>> = {
  "/": () => import("@/app/home-screen"),
  "/calendar": () => import("./calendar/calendar-live"),
  "/attention": () => import("./attention/attention-screen"),
  "/projects": () => import("@/app/projects/projects-screen"),
  "/settings": () => import("@/app/settings/settings-screen"),
  "/profile": () => import("@/app/profile/profile-screen"),
};

export default function DockWarmup({ hrefs }: { hrefs: string[] }) {
  const router = useRouter();
  useEffect(() => {
    if (done) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "")) return;
    const idle = (fn: () => void) => { if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 4000 }); else globalThis.setTimeout(fn, 300); };
    // The flag is set only when the warm-up really starts: Home's first shell is a loading frame that unmounts at once.
    const timer = window.setTimeout(() => idle(() => {
      if (done) return;
      done = true;
      const here = window.location.pathname;
      hrefs.filter(href => new URL(href, window.location.origin).pathname !== here).forEach((href, index) => {
        window.setTimeout(() => {
          try { router.prefetch(href); } catch { /* prefetch is best effort */ }
          const path = new URL(href, window.location.origin).pathname;
          // The mailbox's first page is this app's own D1 rows (no Gmail call); it is the slowest first open otherwise.
          if (path === "/attention") prepareNavigation(href);
          // My page's own records too (2026-11-29, user: "load ahead so badges don't appear late"): no provider calls.
          if (path === "/profile") void import("@/app/profile/profile-data").then(data => data.warmProfile()).catch(() => undefined);
          const load = SCREENS[path];
          if (load) void load().catch(() => undefined);
        }, index * 250);
      });
    }), 1500);
    return () => window.clearTimeout(timer);
  }, [hrefs, router]);
  return null;
}
