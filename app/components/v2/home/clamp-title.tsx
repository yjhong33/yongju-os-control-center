"use client";
import { useLayoutEffect, useRef, useState } from "react";

/**
 * UX-06: a long title shows two lines, and only when it really overflows a small "전체 보기" toggle reveals the rest
 * in place — never an ellipsis with no way to read the whole text.
 */
export default function ClampTitle({ text, className }: { text: string; className: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const measure = () => setOverflow(el.scrollHeight - el.clientHeight > 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, open]);
  return <div className="v2-clamp">
    <p ref={ref} className={className} data-clamp={open ? undefined : "2"}>{text}</p>
    {(overflow || open) && <button type="button" className="v2-link-btn v2-clamp-toggle" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? "Show less" : "Show all"}</button>}
  </div>;
}
