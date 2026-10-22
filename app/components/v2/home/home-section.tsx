"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * UX-17: Home section heading that folds its section (Today, Next Actions, Needs Attention). Open by default. The heading
 * keeps its h2 (screen-reader heading navigation) and holds one 44px button with aria-expanded/aria-controls, so Enter,
 * Space and a tap all toggle. A folded section stays folded in this browser only (per-viewer convenience); without storage
 * every section simply opens.
 */
const KEY = (id: string) => `yh-home-fold-${id}`;
export function useHomeFold(id: string) {
  // Home renders only in the browser (no server HTML), so the saved choice can be read on the first render.
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(KEY(id)) !== "closed"; } catch { return true; } });
  const toggle = () => setOpen(v => { const next = !v; try { if (next) localStorage.removeItem(KEY(id)); else localStorage.setItem(KEY(id), "closed"); } catch { /* ignore */ } return next; });
  return { open, toggle };
}

export function HomeSectionTitle({ id, bodyId, icon, open, onToggle, children }: { id: string; bodyId: string; icon: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <h2 id={id} className="v2-section-label v2-sec-title v2-sec-fold">
    <button type="button" className="v2-sec-fold-btn" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
      {icon}<span className="v2-sec-fold-label">{children}</span><ChevronDown size={16} aria-hidden="true" className="v2-sec-chevron" />
    </button>
  </h2>;
}
