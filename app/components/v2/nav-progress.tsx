"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type State = "idle" | "loading" | "done";

/** UX-27: a thin bar at the top from the tap on an in-app link until the next screen is drawn, so a slow network
 * never reads as an ignored tap. Lives in the root layout, outside each page's shell, so it survives the navigation. */
export default function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<State>("idle");
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    if (state === "loading") setState("done");
  }

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setState("loading");
    };
    // Capture phase: Link cancels the click (preventDefault) to navigate in-app, so it is read before that.
    // A click that ends up not navigating is cleared by the 10-second timeout below.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState(state === "done" ? "idle" : "done"), state === "done" ? 500 : 10000);
    return () => clearTimeout(timer);
  }, [state]);

  return <div className="v2-nav-progress" data-state={state} aria-hidden="true"><span /></div>;
}
