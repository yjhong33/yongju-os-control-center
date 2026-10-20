import CalendarAutoSync from "./calendar/calendar-auto-sync";
import type { ReactNode } from "react";
import Link from "next/link";
import { Archive, CalendarDays, Folder, Home, LogOut, Search, Settings, type LucideIcon } from "lucide-react";
import { V2_PRIMARY_NAV, V2_SETTINGS_NAV, resolveNavHref } from "./nav-config.mjs";

type NavKey = "home" | "calendar" | "projects" | "archive" | "settings" | "none";
type NavItem = { key: string; label: string; href: string; available: boolean; interimHref?: string; pendingReason?: string };

const ICONS: Record<string, LucideIcon> = { home: Home, calendar: CalendarDays, projects: Folder, archive: Archive, settings: Settings };

/** v2 app shell: 220px left menu at ≥1024px, bottom four tabs below (D-2). Settings lives at the menu bottom / a top icon on mobile.
 * The mobile top bar is the one fixed place for brand · search · settings · logout on every page. */
export default function AppShell({ active, children, maxWidth = 1100 }: { active: NavKey; children: ReactNode; maxWidth?: number }) {
  const primary = V2_PRIMARY_NAV as readonly NavItem[];
  const settings = V2_SETTINGS_NAV as NavItem;
  return (
    <div className="v2-root">
      <CalendarAutoSync />
      <div className="v2-shell">
        <nav className="v2-sidebar" aria-label="주요 메뉴">
          <Link href="/" className="v2-brand"><span className="v2-brand-mark" aria-hidden="true">Y</span>YONGJU OS</Link>
          {primary.map(item => <SideLink key={item.key} item={item} active={active} />)}
          <div className="v2-sidebar-spacer" />
          <SideLink item={settings} active={active} />
          <form action="/auth/logout" method="post"><button type="submit" className="v2-nav v2-nav-button"><LogOut size={20} aria-hidden="true" />로그아웃</button></form>
        </nav>
        <main className="v2-main">
          <div className="v2-mobile-top">
            <Link href="/" className="v2-brand v2-brand-compact"><span className="v2-brand-mark" aria-hidden="true">Y</span>YONGJU OS</Link>
            <Link href="/search" className="v2-icon-link" aria-label="검색"><Search size={20} aria-hidden="true" /></Link>
            <SettingsIcon item={settings} />
            <form action="/auth/logout" method="post"><button type="submit" className="v2-icon-link v2-icon-plain" aria-label="로그아웃" title="로그아웃"><LogOut size={20} aria-hidden="true" /></button></form>
          </div>
          <div className="v2-content" style={{ maxWidth }}>{children}</div>
        </main>
        <nav className="v2-tabs" aria-label="주요 메뉴">
          {primary.map(item => <TabLink key={item.key} item={item} active={active} />)}
        </nav>
      </div>
    </div>
  );
}

function SideLink({ item, active }: { item: NavItem; active: NavKey }) {
  const Icon = ICONS[item.key];
  const href = resolveNavHref(item);
  const current = active === item.key ? "page" : undefined;
  if (!href) return <span className="v2-nav" aria-disabled="true" title={item.pendingReason}><Icon size={20} aria-hidden="true" />{item.label}<span className="v2-soon">준비 중</span></span>;
  return <Link className="v2-nav" href={href} aria-current={current} title={item.pendingReason}><Icon size={20} aria-hidden="true" />{item.label}</Link>;
}

function TabLink({ item, active }: { item: NavItem; active: NavKey }) {
  const Icon = ICONS[item.key];
  const href = resolveNavHref(item);
  const current = active === item.key ? "page" : undefined;
  if (!href) return <span className="v2-tab" aria-disabled="true" title={item.pendingReason}><Icon size={22} aria-hidden="true" />{item.label}<span className="v2-sr-only"> (준비 중)</span></span>;
  return <Link className="v2-tab" href={href} aria-current={current}><Icon size={22} aria-hidden="true" />{item.label}</Link>;
}

function SettingsIcon({ item }: { item: NavItem }) {
  const href = resolveNavHref(item);
  if (!href) return <span className="v2-icon-link" role="img" aria-label="설정 · 연결 (준비 중)" title={item.pendingReason} style={{ opacity: .55 }}><Settings size={20} aria-hidden="true" /></span>;
  return <Link href={href} className="v2-icon-link" aria-label="설정 · 연결"><Settings size={20} aria-hidden="true" /></Link>;
}
