"use client";
import { useT } from "../settings/preferences";

/** Work completion, never elapsed calendar time. Zero scheduled tasks has no percentage. */
export default function ProjectCardProgress({ progress, daily = false }: { progress?: { done:number; total:number } | null; daily?:boolean }) {
 const t=useT(),rate=progress&&progress.total>0?Math.round(progress.done/progress.total*100):null;
 const label=daily?t("Today’s habits","오늘 실천"):t("Tasks complete","할 일 완료");
 return <span className="v2-project-percent" data-rate={rate??undefined} aria-label={progress&&progress.total>0?t(`${label}: ${progress.done} of ${progress.total}, ${rate}%`,`${label} ${progress.total}개 중 ${progress.done}개, ${rate}%`):t(`${label}: no scheduled tasks`,`${label}, 집계할 할 일 없음`)}>
  <small>{label}</small><strong className="v2-num">{rate??'—'}{rate!==null&&<i>%</i>}</strong>
 </span>;
}
