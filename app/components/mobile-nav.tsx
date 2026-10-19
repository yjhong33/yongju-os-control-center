import Link from "next/link";
import { NAV_ITEMS, type NavKey } from "./nav-items";

export default function MobileNav({ active, freshNavigation = false }: { active: NavKey; freshNavigation?: boolean }) {
  const NavLink = freshNavigation ? "a" : Link;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#091426]/95 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-12px_35px_rgba(0,0,0,.25)] backdrop-blur-lg lg:hidden" aria-label="모바일 주요 메뉴">
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {NAV_ITEMS.map(({ key, href, mobileLabel, icon: Icon }) => {
          const isActive = active === key;
          return <NavLink key={key} href={href} aria-current={isActive ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition ${isActive ? "bg-cyan-300/12 text-cyan-200" : "text-slate-500 hover:bg-white/5 hover:text-slate-200"}`}><Icon className="h-5 w-5" />{mobileLabel}</NavLink>;
        })}
      </div>
    </nav>
  );
}
