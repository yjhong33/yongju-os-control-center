import { LockKeyhole, Sparkles } from "lucide-react";
import { getAppConfig } from "@/lib/app/config";

/** Sidebar logo + edition-aware subtitle. */
export function BrandBlock({ subtitle }: { subtitle?: string }) {
  const config = getAppConfig();
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-400 text-[#07101f] shadow-[0_0_30px_rgba(34,211,238,.24)]"><Sparkles className="h-5 w-5" /></div>
      <div><p className="font-semibold tracking-tight">{config.appName}</p><p className="text-xs text-slate-500">{subtitle ?? config.tagline}</p></div>
    </div>
  );
}

/** Sidebar footer that says who can see the records. */
export function AccessCard({ name }: { name?: string }) {
  const config = getAppConfig();
  return (
    <div className="mt-auto rounded-2xl border border-white/8 bg-white/[.03] p-4">
      <div className="flex items-center gap-2 text-sm text-slate-300"><LockKeyhole className="h-4 w-4 text-emerald-400" />{config.accessBadge}</div>
      <p className="mt-2 text-xs leading-5 text-slate-500">{config.edition === "service" && name ? `${name} 님으로 로그인됨. ` : ""}{config.accessNote}</p>
    </div>
  );
}
