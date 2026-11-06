import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ReactNode } from "react";

type Action = { href: string; label: string };

export default function MobilePageHeader({ icon, eyebrow, title, description, action }: { icon: ReactNode; eyebrow: string; title: string; description: string; action: Action }) {
  return (
    <section className="motion-page motion-aurora relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(125deg,#0d1c33,#0f2744_35%,#0a1730_60%,#132542)] p-5 shadow-xl shadow-black/10 sm:p-6" aria-labelledby="mobile-page-title">
      <span aria-hidden="true" className="motion-drift pointer-events-none absolute -right-10 -top-12 -z-10 h-40 w-40 rounded-full bg-cyan-400/15 blur-3xl" />
      <span aria-hidden="true" className="motion-drift-slow pointer-events-none absolute -bottom-16 -left-8 -z-10 h-36 w-36 rounded-full bg-amber-300/10 blur-3xl" />
      <div className="flex items-start gap-3">
        <span className="motion-float grid shrink-0 place-items-center">
          <span className="motion-halo grid h-11 w-11 place-items-center rounded-2xl bg-cyan-300/12 text-cyan-200">{icon}</span>
        </span>
        <div className="motion-stagger min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-cyan-300/80">{eyebrow}</p>
          <h2 id="mobile-page-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-50">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
        </div>
      </div>
      <Link href={action.href} className="tap motion-sheen group mt-5 flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-cyan-300 px-4 py-3 text-sm font-semibold text-[#07101f] shadow-[0_10px_30px_-12px_rgba(34,211,238,.7)] hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200/80">
        <span>{action.label}</span><ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-active:-translate-y-0.5 group-active:translate-x-0.5" />
      </Link>
    </section>
  );
}
