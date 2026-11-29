"use client";
import { useLayoutEffect, useRef, useState } from "react";

/**
 * One line that scrolls when it doesn't fit (2026-11-29, user: "long names should keep running past, not wrap to a
 * second line"). Fits → plain text. Too long → the text runs right to left on a loop (a second copy follows it so the
 * loop is seamless), pausing a moment at the start; the edges fade. With reduced motion it stops and ends in "…".
 * The copy is aria-hidden, so screen readers read the name once.
 */
const GAP = 28; // px between the end of the text and its copy
export default function MarqueeText({ text, className = "", lang }: { text: string; className?: string; lang?: string }) {
  const box = useRef<HTMLSpanElement>(null), first = useRef<HTMLSpanElement>(null);
  const [run, setRun] = useState<{ shift: number; seconds: number } | null>(null);
  useLayoutEffect(() => {
    const outer = box.current, inner = first.current;
    if (!outer || !inner) return;
    const measure = () => {
      const over = inner.scrollWidth - outer.clientWidth;
      setRun(over > 2 ? { shift: inner.scrollWidth + GAP, seconds: Math.max(5, (inner.scrollWidth + GAP) / 32) } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [text]);
  return <span ref={box} className={`v2-marquee ${className}`} data-run={run ? "" : undefined} lang={lang}
    style={run ? { ["--mq-shift" as string]: `-${run.shift}px`, ["--mq-time" as string]: `${run.seconds}s` } : undefined}>
    <span className="v2-marquee-track"><span ref={first}>{text}</span>{run && <span aria-hidden="true" style={{ paddingLeft: GAP }}>{text}</span>}</span>
  </span>;
}
