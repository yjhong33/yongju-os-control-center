"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { keepDots } from "../text";

/** Project detail heading (UX-09): wraps up to 3 lines; only when it really overflows, "전체 이름" shows the rest in place. */
export default function ProjectTitle({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [overflow, setOverflow] = useState(false), [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current; if (!el || open) return;
    const measure = () => setOverflow(el.scrollHeight - el.clientHeight > 2);
    measure(); const o = new ResizeObserver(measure); o.observe(el); return () => o.disconnect();
  }, [title, open]);
  return <div className="v2-project-title">
    <h1 ref={ref} className="v2-h1" data-clamp={open ? undefined : ""} title={title} aria-label={title}>{keepDots(title)}</h1>
    {(overflow || open) && <button type="button" className="v2-link-btn" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? "Show less" : "Full name"}</button>}
  </div>;
}
