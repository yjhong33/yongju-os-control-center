"use client";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/** Gap between the end of the text and its repeat, and the scroll speed (px per second). */
const GAP = 40, SPEED = 28;

/**
 * Next Actions (user request 2026-10-24): a task title stays on one line so every card keeps the same height. When it
 * does not fit, it slowly slides in from the right in a seamless loop (a second copy follows at a fixed gap and is hidden
 * from assistive tech); the full title is also the element's title. Reduced motion shows one line with an ellipsis.
 */
export default function MarqueeTitle({ text, className }: { text: string; className: string }) {
  const box = useRef<HTMLParagraphElement>(null);
  const first = useRef<HTMLSpanElement>(null);
  const [distance, setDistance] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current, inner = first.current;
    if (!el || !inner) return;
    const measure = () => {
      const width = inner.offsetWidth;
      setDistance(width > el.clientWidth + 1 ? width + GAP : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);
  const style = distance ? { "--mq-distance": `${distance}px`, "--mq-duration": `${(distance / SPEED + 1.5).toFixed(1)}s`, "--mq-gap": `${GAP}px` } as CSSProperties : undefined;
  return <p ref={box} className={`${className} v2-marquee`} title={text} data-run={distance ? "" : undefined} style={style}>
    <span className="v2-marquee-track"><span ref={first} className="v2-marquee-text">{text}</span>{distance && <span className="v2-marquee-text v2-marquee-copy" aria-hidden="true">{text}</span>}</span>
  </p>;
}
