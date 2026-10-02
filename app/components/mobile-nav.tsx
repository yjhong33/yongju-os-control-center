import Link from "next/link";
import { Bot, Gauge, Layers3, NotebookPen } from "lucide-react";

const items = [
  { href: "/", label: "홈", icon: Gauge, key: "home" },
  { href: "/workroom", label: "작업실", icon: Bot, key: "workroom" },
  { href: "/life", label: "나의 삶", icon: Layers3, key: "life" },
  { href: "/lam-journal", label: "학습일지", icon: NotebookPen, key: "lam" },
] as const;

export default function MobileNav({ active }: { active: (typeof items)[number]["key"] }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#091426]/95 px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-12px_35px_rgba(0,0,0,.25)] backdrop-blur-lg lg:hidden" aria-label="모바일 주요 메뉴">
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {items.map(({ href, label, icon: Icon, key }) => {
          const isActive = active === key;
          return <Link key={key} href={href} aria-current={isActive ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition ${isActive ? "bg-cyan-300/12 text-cyan-200" : "text-slate-500 hover:bg-white/5 hover:text-slate-200"}`}><Icon className="h-5 w-5" />{label}</Link>;
        })}
      </div>
    </nav>
  );
}
