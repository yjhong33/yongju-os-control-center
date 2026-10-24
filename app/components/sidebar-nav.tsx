import Link from "next/link";
import { Archive, Search } from "lucide-react";
import { NAV_ITEMS, type NavKey } from "./nav-items";

export default function SidebarNav({ active }: { active: NavKey | "search" }) {
  return (
    <nav className="mt-9 space-y-1" aria-label="주요 메뉴">
      {NAV_ITEMS.map(({ key, href, sidebarLabel, icon: Icon }) => {
        const isActive = active === key;
        return (
          <Link
            key={key}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${isActive ? "bg-cyan-400/12 text-cyan-300" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}
          >
            <Icon className="h-[18px] w-[18px]" />
            <span>{sidebarLabel}</span>
          </Link>
        );
      })}
      <Link href="/archive" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-300 hover:bg-white/5"><Archive className="h-[18px] w-[18px]" /><span>메모 보관함</span></Link>
      <Link
        href="/search"
        aria-current={active === "search" ? "page" : undefined}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${active === "search" ? "bg-cyan-400/12 text-cyan-300" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}
      >
        <Search className="h-[18px] w-[18px]" />
        <span>검색</span>
      </Link>
    </nav>
  );
}
