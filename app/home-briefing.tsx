"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, Sparkles, Sun } from "lucide-react";

type BriefingItem = { type: string; id: string; title: string; detail: string; href: string };
type DayStripItem = { date: string; isToday: boolean; hasItems: boolean; itemCount: number };

const typeAccent: Record<string, string> = {
  goal: "text-sky-300",
  journal: "text-amber-300",
  lam: "text-indigo-300",
  lam_review: "text-rose-300",
};

export default function HomeBriefing({ todayLabel, today, tomorrow, days }: { todayLabel: string; today: BriefingItem[]; tomorrow: BriefingItem[]; days: DayStripItem[] }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduceMotion ? { duration: 0.2 } : { type: "spring", stiffness: 260, damping: 26, delay: 0.08 }}
      className="relative isolate overflow-hidden rounded-3xl border border-amber-200/15 bg-[linear-gradient(150deg,#15203a,#0a1326)] p-5 sm:p-7"
    >
      <span aria-hidden="true" className="motion-drift pointer-events-none absolute -left-16 -top-20 -z-10 h-56 w-56 rounded-full bg-amber-300/12 blur-3xl" />
      <span aria-hidden="true" className="motion-drift-slow pointer-events-none absolute -bottom-24 right-0 -z-10 h-48 w-48 rounded-full bg-cyan-400/8 blur-3xl" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-amber-300/80"><Sparkles className="motion-float h-3.5 w-3.5" />오늘 브리핑</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">{todayLabel}</h1>
        </div>
      </div>

      <div className="motion-list mt-5 flex gap-1.5 overflow-x-auto pb-2 pt-1">
        {days.map((day) => (
          <div
            key={day.date}
            className={`flex min-w-10 flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs ${day.isToday ? "motion-halo-amber bg-amber-300 text-[#07101f] font-semibold" : "bg-white/[.04] text-slate-400"}`}
          >
            <span>{Number(day.date.slice(8, 10))}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${day.hasItems ? (day.isToday ? "bg-[#07101f]" : "bg-amber-300") : "bg-transparent"}`} />
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <BriefingColumn icon={<Sun className="h-4 w-4" />} label="오늘" items={today} empty="오늘로 기록된 목표·메모·학습이 없습니다." />
        <BriefingColumn icon={<ArrowRight className="h-4 w-4" />} label="내일" items={tomorrow} empty="내일로 예정된 항목이 없습니다." />
      </div>

      <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />직접 남긴 메모와 목표 날짜만 표시됩니다. Google Calendar 실시간 연동 전까지는 캘린더 자동 동기화가 아닙니다.</p>
    </motion.section>
  );
}

function BriefingColumn({ icon, label, items, empty }: { icon: React.ReactNode; label: string; items: BriefingItem[]; empty: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="rounded-2xl border border-white/8 bg-black/15 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-200">{icon}{label}</p>
      <div className="mt-3 space-y-2">
        {items.length === 0 && <p className="text-sm text-slate-500">{empty}</p>}
        {items.map((item, index) => (
          <motion.div key={item.id} initial={{ opacity: 0, x: reduceMotion ? 0 : -10 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 320, damping: 28, delay: 0.25 + index * 0.06 }}>
            <Link href={item.href} className="tap block rounded-xl bg-white/[.03] px-3 py-2 hover:bg-white/[.06]">
              <p className="text-sm text-slate-200">{item.title}</p>
              <p className={`mt-0.5 text-xs ${typeAccent[item.type] ?? "text-slate-500"}`}>{item.detail}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
