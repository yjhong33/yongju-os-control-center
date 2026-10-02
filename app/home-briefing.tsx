"use client";

import Link from "next/link";
import { motion } from "framer-motion";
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
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="overflow-hidden rounded-3xl border border-amber-200/15 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,.10),transparent_45%),linear-gradient(150deg,#15203a,#0a1326)] p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-amber-300/80"><Sparkles className="h-3.5 w-3.5" />오늘 브리핑</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">{todayLabel}</h1>
        </div>
      </div>

      <div className="mt-5 flex gap-1.5 overflow-x-auto pb-1">
        {days.map((day) => (
          <div
            key={day.date}
            className={`flex min-w-11 flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs ${day.isToday ? "bg-amber-300 text-[#07101f] font-semibold" : "bg-white/[.04] text-slate-400"}`}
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
  return (
    <div className="rounded-2xl border border-white/8 bg-black/15 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-200">{icon}{label}</p>
      <div className="mt-3 space-y-2">
        {items.length === 0 && <p className="text-sm text-slate-500">{empty}</p>}
        {items.map((item, index) => (
          <motion.div key={item.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, delay: index * 0.04 }}>
            <Link href={item.href} className="block rounded-xl bg-white/[.03] px-3 py-2 transition hover:bg-white/[.06]">
              <p className="text-sm text-slate-200">{item.title}</p>
              <p className={`mt-0.5 text-xs ${typeAccent[item.type] ?? "text-slate-500"}`}>{item.detail}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
