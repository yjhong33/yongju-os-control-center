import CalendarAutoSync from "./calendar/calendar-auto-sync";
import GmailAutoSync from "./gmail-auto-sync";
import DockWarmup from "./dock-warmup";
import SaveFeedback from "./save-feedback";
import SessionGuard from "./session-guard";
import VisibleNavigation from "./visible-navigation";
import NavFeedback from "./nav-feedback";
import GmailReturnNotice from "./attention/gmail-return-notice";
import KeyboardAwareTabs from "./keyboard-tabs";
import TabBarSwipe from "./tab-bar-swipe";
import ScrollState from "./scroll-state";
import Notice from "./notice";
import { StartMarkInner as StartMark } from "./settings/start-redirect";
import type { ReactNode } from "react";
import Link from "next/link";
import IntentLink from "./intent-link";
import { LogOut, Search } from "lucide-react";
import { CalendarDots, House, Kanban, Tray, UserCircle } from "@phosphor-icons/react/ssr";
import AttentionTabBadge from "./attention/attention-tab-badge";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import HeaderMenu from "./header-menu";
import { TopBarLead, type BackTarget } from "./top-back";
import BrandHome from "./brand-home";
import NavLabel from "./nav-label";
import { V2_NAV_PARENT, V2_PRIMARY_NAV, resolveNavHref } from "./nav-config.mjs";

type NavKey = "home" | "calendar" | "attention" | "projects" | "archive" | "settings" | "none";
type NavItem = { key: string; label: string; href: string; available: boolean; interimHref?: string; pendingReason?: string };

const ICONS: Record<string, PhosphorIcon> = { home: House, calendar: CalendarDots, attention: Tray, projects: Kanban, settings: UserCircle };

/** v2 app shell (UX-02): 220px left menu at ≥1024px, bottom five tabs (Home · Calendar · Attention · Projects · Settings) below.
 * Search is a fixed icon in the mobile top bar and a menu row on desktop; Sign out sits beside it (⋯ on phones).
 * UX-11: the tabs stay pinned while scrolling, and a top fade appears once the page has scrolled.
 * UX-15: the brand slot is the YH manager lockup (Y icon + serif wordmark), and the same shell is the loading frame. */
export default function AppShell({ active, children, maxWidth = 1100, skeleton = false, back }: { active: NavKey; children: ReactNode; maxWidth?: number; skeleton?: boolean; /** A screen below a tab: top-left back (top-back.tsx). */ back?: BackTarget; /** Kept for callers; the top bar "+" now offers Task on every screen. */ newTask?: boolean }) {
  const primary = V2_PRIMARY_NAV as readonly NavItem[];
  const current = (V2_NAV_PARENT as Record<string, NavKey>)[active] ?? active;
  // Tabs that have a page, in bar order, so a swipe moves to the neighbouring tab.
  const tabs = primary.flatMap(item => { const href = resolveNavHref(item); return href ? [{ key: item.key, href }] : []; });
  return (
    <div className="v2-root" data-home={current === "home" || undefined}>
      {/* UX-15: the loading frame (skeleton) is the same shell, without starting background syncs a second time. */}
      {!skeleton && <><StartMark /><CalendarAutoSync /><GmailAutoSync /><DockWarmup hrefs={tabs.map(tab => tab.href)} /><SaveFeedback /><SessionGuard /></>}
      <KeyboardAwareTabs />
      <NavFeedback />
      {!skeleton && <GmailReturnNotice />}
      <VisibleNavigation />
      <ScrollState />
      <div className="v2-top-fade" aria-hidden="true" />
      <div className="v2-bottom-fade" aria-hidden="true" />
      <div className="v2-shell">
        <nav className="v2-sidebar" aria-label="Main">
          <BrandHome className="v2-brand" />
          <Link href="/search" className="v2-nav v2-nav-search"><Search size={20} aria-hidden="true" /><NavLabel k="search" en="Search" /></Link>
          {primary.map(item => <SideLink key={item.key} item={item} active={current} />)}
          <div className="v2-sidebar-spacer" />
          <form action="/auth/logout" method="post"><button type="submit" className="v2-nav v2-nav-button"><LogOut size={20} aria-hidden="true" /><NavLabel k="signout" en="Sign out" /></button></form>
        </nav>
        <main className="v2-main">
          <div className="v2-mobile-top">
            <TopBarLead back={back}><BrandHome className="v2-brand v2-brand-compact" /></TopBarLead>
            <Link href="/search" className="v2-icon-link" aria-label="Search"><Search size={20} aria-hidden="true" /></Link>
            {/* "+" (header-menu.tsx): Task · Event · Daily reflection · This week’s theme. The loading frame has none. */}
            {/* Calendar has its own "+" for a new event beside Today, so the top bar's is left out there (2026-11-25, user). */}
            {current === "calendar" ? null : skeleton ? <span className="v2-icon-link" aria-hidden="true" /> : <HeaderMenu />}
          </div>
          <div className="v2-content" style={{ maxWidth }}><TopBarLead back={back} desktop />{children}</div>
        </main>
        <Notice />
        <TabBarSwipe hrefs={tabs.map(tab => tab.href)} index={tabs.findIndex(tab => tab.key === current)}>
          {primary.map(item => <TabLink key={item.key} item={item} active={current} />)}
        </TabBarSwipe>
      </div>
    </div>
  );
}

function SideLink({ item, active }: { item: NavItem; active: NavKey }) {
  const Icon = ICONS[item.key];
  const href = resolveNavHref(item);
  const current = active === item.key ? "page" : undefined;
  if (!href) return <span className="v2-nav" aria-disabled="true" title={item.pendingReason}><Icon size={20} aria-hidden="true" /><NavLabel k={item.key} en={item.label} /><span className="v2-soon">Soon</span></span>;
  return <IntentLink className="v2-nav" href={href} aria-current={current} title={item.pendingReason}><Icon size={20} weight={current ? "duotone" : "regular"} aria-hidden="true" /><NavLabel k={item.key} en={item.label} />{item.key === "attention" && <AttentionTabBadge variant="side" />}</IntentLink>;
}

function TabLink({ item, active }: { item: NavItem; active: NavKey }) {
  const Icon = ICONS[item.key];
  const href = resolveNavHref(item);
  const current = active === item.key ? "page" : undefined;
  if (!href) return <span className="v2-tab" aria-disabled="true" title={item.pendingReason}><Icon size={20} aria-hidden="true" /><NavLabel k={item.key} en={item.label} /><span className="v2-sr-only"> (coming soon)</span></span>;
  if (item.key === "attention") return <IntentLink className="v2-tab" href={href} aria-current={current}><span className="v2-tab-icon-wrap"><Icon size={22} weight={current ? "duotone" : "regular"} aria-hidden="true" /><AttentionTabBadge variant="tab" /></span><NavLabel k={item.key} en={item.label} /></IntentLink>;
  return <IntentLink className="v2-tab" href={href} aria-current={current}><Icon size={22} weight={current ? "duotone" : "regular"} aria-hidden="true" /><NavLabel k={item.key} en={item.label} /></IntentLink>;
}
