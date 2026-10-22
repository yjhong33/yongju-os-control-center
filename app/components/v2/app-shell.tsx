import CalendarAutoSync from "./calendar/calendar-auto-sync";
import GmailAutoSync from "./gmail-auto-sync";
import VisibleNavigation from "./visible-navigation";
import KeyboardAwareTabs from "./keyboard-tabs";
import ScrollState from "./scroll-state";
import Notice from "./notice";
import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, FolderKanban, Home, LogOut, MoreHorizontal, Search, Settings, type LucideIcon } from "lucide-react";
import HeaderMenu from "./header-menu";
import BrandLockup from "./brand";
import SidebarTaskButton from "./tasks/sidebar-task-button";
import { V2_NAV_PARENT, V2_PRIMARY_NAV, resolveNavHref } from "./nav-config.mjs";

type NavKey = "home" | "calendar" | "projects" | "archive" | "settings" | "none";
type NavItem = { key: string; label: string; href: string; available: boolean; interimHref?: string; pendingReason?: string };

const ICONS: Record<string, LucideIcon> = { home: Home, calendar: CalendarDays, projects: FolderKanban, settings: Settings };

/** v2 app shell (UX-02): 220px left menu at ≥1024px, bottom four tabs (Home · Calendar · Projects · Settings) below.
 * Search is a fixed icon in the mobile top bar and a menu row on desktop; Sign out sits beside it (⋯ on phones).
 * UX-11: the tabs stay pinned while scrolling, and a top fade appears once the page has scrolled.
 * UX-15: the brand slot is the YH manager lockup (Y icon + serif wordmark), and the same shell is the loading frame. */
export default function AppShell({ active, children, maxWidth = 1100, skeleton = false }: { active: NavKey; children: ReactNode; maxWidth?: number; skeleton?: boolean }) {
  const primary = V2_PRIMARY_NAV as readonly NavItem[];
  const current = (V2_NAV_PARENT as Record<string, NavKey>)[active] ?? active;
  return (
    <div className="v2-root">
      {/* UX-15: the loading frame (skeleton) is the same shell, without starting background syncs a second time. */}
      {!skeleton && <><CalendarAutoSync /><GmailAutoSync /></>}
      <KeyboardAwareTabs />
      <VisibleNavigation />
      <ScrollState />
      <div className="v2-top-fade" aria-hidden="true" />
      <div className="v2-shell">
        <nav className="v2-sidebar" aria-label="Main">
          <Link href="/" className="v2-brand" aria-label="YH manager, Home"><BrandLockup /></Link>
          <Link href="/search" className="v2-nav v2-nav-search"><Search size={20} aria-hidden="true" />Search</Link>
          <SidebarTaskButton />
          {primary.map(item => <SideLink key={item.key} item={item} active={current} />)}
          <div className="v2-sidebar-spacer" />
          <form action="/auth/logout" method="post"><button type="submit" className="v2-nav v2-nav-button"><LogOut size={20} aria-hidden="true" />Sign out</button></form>
        </nav>
        <main className="v2-main">
          <div className="v2-mobile-top">
            <Link href="/" className="v2-brand v2-brand-compact" aria-label="YH manager, Home"><BrandLockup /></Link>
            <Link href="/search" className="v2-icon-link" aria-label="Search"><Search size={20} aria-hidden="true" /></Link>
            {/* UX-17: while loading, a same-size placeholder — a tap on a menu that is about to be replaced would be lost. */}
            {skeleton ? <span className="v2-icon-link v2-icon-plain" aria-hidden="true"><MoreHorizontal size={20} /></span> : <HeaderMenu />}
          </div>
          <div className="v2-content" style={{ maxWidth }}>{children}</div>
        </main>
        <Notice />
        <nav className="v2-tabs" aria-label="Main">
          {primary.map(item => <TabLink key={item.key} item={item} active={current} />)}
        </nav>
      </div>
    </div>
  );
}

function SideLink({ item, active }: { item: NavItem; active: NavKey }) {
  const Icon = ICONS[item.key];
  const href = resolveNavHref(item);
  const current = active === item.key ? "page" : undefined;
  if (!href) return <span className="v2-nav" aria-disabled="true" title={item.pendingReason}><Icon size={20} aria-hidden="true" />{item.label}<span className="v2-soon">Soon</span></span>;
  return <Link className="v2-nav" href={href} aria-current={current} title={item.pendingReason}><Icon size={20} aria-hidden="true" />{item.label}</Link>;
}

function TabLink({ item, active }: { item: NavItem; active: NavKey }) {
  const Icon = ICONS[item.key];
  const href = resolveNavHref(item);
  const current = active === item.key ? "page" : undefined;
  if (!href) return <span className="v2-tab" aria-disabled="true" title={item.pendingReason}><Icon size={20} aria-hidden="true" />{item.label}<span className="v2-sr-only"> (coming soon)</span></span>;
  return <Link className="v2-tab" href={href} aria-current={current}><Icon size={20} aria-hidden="true" />{item.label}</Link>;
}
