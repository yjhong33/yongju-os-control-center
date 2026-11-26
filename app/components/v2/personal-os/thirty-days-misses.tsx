"use client";
import { useEffect, useState } from "react";
import { Clock } from "@phosphor-icons/react/ssr";
import { thirtyDaysApi, type MissCause } from "./thirty-days-data";

/**
 * 체크 시각 (A2, 2026-11-26): each item's usual check time from the insights read. The 놓친 이유 input and its Top 3 were
 * removed on 2026-11-26 (user); CAUSES stays only to label any stored reasons if they are shown again.
 */
export const CAUSES: Array<[MissCause, string]> = [["tired", "피곤"], ["overtime", "야근"], ["plans", "약속"], ["forgot", "잊음"], ["environment", "환경"], ["other", "기타"]];

/** Insights (C4): top reasons (after 3 picks) and the usual check time per item. Hidden on an older server. */
export function ObservationsPanel({ projectId, refreshKey }: { projectId: string; refreshKey?: number }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof thirtyDaysApi.observations>> | null>(null);
  useEffect(() => { let alive = true; thirtyDaysApi.observations(projectId).then(d => { if (alive) setData(d); }, () => { if (alive) setData(null); }); return () => { alive = false; }; }, [projectId, refreshKey]);
  if (!data) return null;
  const times = (data.items ?? []).filter(i => i.medianCheckTime && (i.checkTimeSamples ?? 0) >= 3);
  if (!times.length) return null;
  return <section className="v2-panel v2-30d-panel" aria-labelledby="ins-observe">
    <div className="v2-30d-section-head"><h2 id="ins-observe" className="v2-30d-h2"><span className="v2-30d-ico" data-tone="amber" aria-hidden="true"><Clock size={15} weight="duotone" /></span>체크 시각</h2></div>
    {times.length > 0 && <ul className="v2-30d-times">{times.map(i => <li key={i.itemId ?? i.id}><span lang="ko">{i.label}</span><b className="v2-num">{i.medianCheckTime}</b></li>)}</ul>}
  </section>;
}
