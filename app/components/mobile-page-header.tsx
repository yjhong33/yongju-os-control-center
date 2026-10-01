import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ReactNode } from "react";

type Action = { href: string; label: string };

export default function MobilePageHeader({ icon, eyebrow, title, description, action }: { icon: ReactNode; eyebrow: string; title: string; description: string; action: Action }) {
  return (
    <section className="rounded-3xl border border-white/10 bg-[linear-gradient(145deg,rgba(13,28,51,.98),rgba(9,20,38,.98))] p-5 shadow-xl shadow-black/10 sm:p-6" aria-labelledby="mobile-page-title">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-cyan-300/12 text-cyan-200">{icon}</span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-cyan-300/80">{eyebrow}</p>
      <h2 id="mobile-page-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-50">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
        </div>
      </div>
      <Link href={action.href} className="mt-5 flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-cyan-300 px-4 py-3 text-sm font-semibold text-[#07101f] transition hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/80">
        <span>{action.label}</span><ArrowUpRight className="h-4 w-4" />
      </Link>
    </section>
  );
}
