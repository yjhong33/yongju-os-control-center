"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export type MenuItem = {
  key: string; label: string; icon?: LucideIcon; onSelect?: () => void; href?: string;
  danger?: boolean; disabled?: boolean; checked?: boolean; separatorBefore?: boolean; dot?: boolean;
};

const MARGIN = 12;

/**
 * Secondary-action menu shown as a rounded popover next to its trigger (UX-10; WAI-ARIA menu button pattern).
 * - Trigger: <button aria-haspopup="menu" aria-expanded>. Enter/Space/ArrowDown open on the first item, ArrowUp on the last.
 * - In the menu: ArrowUp/Down, Home/End move; Enter/Space activate; Escape or Tab close. Escape and choosing an item return
 *   focus to the trigger. A tap outside closes without moving focus.
 * - Placed below the trigger (above when there is more room there), kept inside the screen with a 12px margin, and scrolls
 *   inside when taller than the space. Re-placed on resize/rotation and scroll.
 * - Rendered into the nearest .v2-root (where the design tokens live), so card overflow never clips it.
 * `dot` marks an item with something genuinely new; callers pass it only from real data.
 */
export default function PopoverMenu({ label, items, children, triggerClassName = "v2-icon-btn", align = "end", title }: {
  label: string; items: MenuItem[]; children: ReactNode; triggerClassName?: string; align?: "start" | "end"; title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number; above: boolean } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<Element | null>(null);
  const menuId = useId();
  const enabled = () => [...(menu.current?.querySelectorAll<HTMLElement>("[role^='menuitem']:not([aria-disabled='true'])") ?? [])];

  const place = useCallback(() => {
    const t = trigger.current, m = menu.current; if (!t || !m) return;
    const r = t.getBoundingClientRect(), vw = window.visualViewport?.width ?? window.innerWidth, vh = window.visualViewport?.height ?? window.innerHeight;
    const w = Math.min(m.offsetWidth, vw - MARGIN * 2), natural = m.scrollHeight;
    const below = vh - r.bottom - MARGIN - 6, aboveSpace = r.top - MARGIN - 6;
    const above = natural > below && aboveSpace > below;
    const maxHeight = Math.max(120, above ? aboveSpace : below);
    const left = Math.min(Math.max(MARGIN, align === "end" ? r.right - w : r.left), vw - MARGIN - w);
    const top = above ? Math.max(MARGIN, r.top - 6 - Math.min(natural, maxHeight)) : r.bottom + 6;
    setPos({ top, left, maxHeight, above });
  }, [align]);

  const close = useCallback((focusTrigger: boolean) => { setOpen(false); setPos(null); if (focusTrigger) trigger.current?.focus(); }, []);
  const openMenu = (focus: "first" | "last") => {
    setHost(trigger.current?.closest(".v2-root") ?? document.body);
    setOpen(true);
    requestAnimationFrame(() => { place(); const list = enabled(); (focus === "first" ? list[0] : list[list.length - 1])?.focus(); });
  };

  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { const n = e.target as Node; if (!menu.current?.contains(n) && !trigger.current?.contains(n)) close(false); };
    const relayout = () => place();
    // Escape closes even before focus has moved into the menu (it moves one frame after opening).
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !menu.current?.contains(document.activeElement)) { e.preventDefault(); close(true); } };
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", relayout); window.addEventListener("scroll", relayout, true); window.visualViewport?.addEventListener("resize", relayout);
    return () => { document.removeEventListener("keydown", escape); document.removeEventListener("pointerdown", outside, true); window.removeEventListener("resize", relayout); window.removeEventListener("scroll", relayout, true); window.visualViewport?.removeEventListener("resize", relayout); };
  }, [open, close, place]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const list = enabled(), i = list.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => { e.preventDefault(); list[(n + list.length) % list.length]?.focus(); };
    if (e.key === "ArrowDown") go(i + 1); else if (e.key === "ArrowUp") go(i - 1); else if (e.key === "Home") go(0); else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Escape") { e.preventDefault(); close(true); } else if (e.key === "Tab") close(false);
  };
  const choose = (item: MenuItem) => { if (item.disabled) return; close(true); item.onSelect?.(); };

  return <>
    <button ref={trigger} type="button" className={triggerClassName} aria-label={label} title={title ?? label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
      onClick={() => (open ? close(false) : openMenu("first"))}
      onKeyDown={e => { if (e.key === "ArrowDown") { e.preventDefault(); openMenu("first"); } else if (e.key === "ArrowUp") { e.preventDefault(); openMenu("last"); } }}>
      {children}
    </button>
    {open && host && createPortal(
      <div ref={menu} id={menuId} role="menu" aria-label={label} className="v2-pop" data-above={pos?.above || undefined} onKeyDown={onMenuKey}
        style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, maxHeight: pos?.maxHeight }}>
        {items.map(item => {
          const Icon = item.icon;
          const body = <>{Icon && <span className="v2-pop-tile" aria-hidden="true"><Icon size={16} strokeWidth={2} className="v2-pop-icon" /></span>}<span className="v2-pop-label">{item.label}</span>{item.dot && <span className="v2-pop-dot"><span className="v2-sr-only">(new)</span></span>}</>;
          const common = { role: item.checked === undefined ? "menuitem" : "menuitemcheckbox", "aria-checked": item.checked, "aria-disabled": item.disabled || undefined, tabIndex: -1, className: "v2-pop-item", "data-danger": item.danger || undefined } as const;
          return <div key={item.key} role="none">
            {item.separatorBefore && <div role="separator" className="v2-pop-sep" />}
            {item.href ? <Link href={item.href} {...common} onClick={() => close(false)}>{body}</Link>
              : <button type="button" {...common} onClick={() => choose(item)}>{body}</button>}
          </div>;
        })}
      </div>, host)}
  </>;
}
