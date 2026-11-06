"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type State = "idle" | "loading" | "done";

// 내부 링크를 누른 순간부터 다음 화면이 그려질 때까지 상단에 진행 막대를 보여준다.
export default function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<State>("idle");
  const [seenPath, setSeenPath] = useState(pathname);

  if (seenPath !== pathname) {
    setSeenPath(pathname);
    if (state === "loading") setState("done");
  }

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setState("loading");
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState(state === "done" ? "idle" : "done"), state === "done" ? 600 : 10000);
    return () => clearTimeout(timer);
  }, [state]);

  return <div className="nav-progress" data-state={state} aria-hidden="true"><span /></div>;
}
