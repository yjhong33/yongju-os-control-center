"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/**
 * One-level expandable section (UX-09). The header is a real <button aria-expanded> inside a heading, so it works with the
 * keyboard and screen readers; links and buttons in the panel are outside it, so using them never folds the section.
 * The header shows what is inside (title · count · state) while closed. Closing while scrolled past the header brings the
 * header back into view instead of leaving the page at an unrelated spot.
 */
export default function Disclosure({ title, meta, badge, defaultOpen = false, level = 3, className, children }: {
  title: ReactNode; meta?: ReactNode; badge?: ReactNode; defaultOpen?: boolean; level?: 2 | 3 | 4; className?: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const head = useRef<HTMLButtonElement>(null);
  const panel = useId();
  const Heading = `h${level}` as "h2" | "h3" | "h4";
  const toggle = () => {
    const closing = open;
    setOpen(v => !v);
    if (closing) requestAnimationFrame(() => {
      const el = head.current; if (!el) return;
      if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: "auto" });
    });
  };
  return <section className={`v2-disc${className ? ` ${className}` : ""}`} data-open={open || undefined}>
    <Heading className="v2-disc-h">
      <button ref={head} type="button" className="v2-disc-btn" aria-expanded={open} aria-controls={panel} onClick={toggle}>
        <ChevronRight size={16} aria-hidden="true" className="v2-disc-chev" />
        <span className="v2-disc-title">{title}</span>
        {(meta || badge) && <span className="v2-disc-meta">{badge}{meta && <span className="v2-meta v2-num">{meta}</span>}</span>}
      </button>
    </Heading>
    <div id={panel} className="v2-disc-panel" hidden={!open}>{children}</div>
  </section>;
}
