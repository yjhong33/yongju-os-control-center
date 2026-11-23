"use client";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

export type BackTarget = { label: string; href?: string; onBack?: () => void };

const PAGES = "yj-pages";
/** Counts app screens opened in this tab session (AppShell, settings/start-redirect.tsx). */
export function countPage() { try { sessionStorage.setItem(PAGES, String(Number(sessionStorage.getItem(PAGES) ?? "0") + 1)); } catch { /* ignore */ } }
const openedInApp = () => { try { return Number(sessionStorage.getItem(PAGES) ?? "0") > 1; } catch { return false; } };

/**
 * Top-left back (2026-11-23, user: "a back button at the top left on some screens"): on screens below a tab it takes
 * the brand's place in the top bar (and sits above the content on desktop). It goes back in history when this screen
 * was opened from another app screen, otherwise to its parent (`href`); a screen with its own levels passes `onBack`.
 */
export default function TopBack({ label, href = "/", onBack, className = "" }: BackTarget & { className?: string }) {
  const router = useRouter();
  const go = () => { if (onBack) onBack(); else if (openedInApp() && window.history.length > 1) router.back(); else router.push(href); };
  return <button type="button" className={`v2-icon-link v2-icon-plain v2-top-back ${className}`} aria-label={`Back to ${label}`} onClick={go}>
    <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" /><span aria-hidden="true">{label}</span>
  </button>;
}
