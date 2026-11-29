"use client";
import {useT} from "../settings/preferences";
import { Lightbulb } from "lucide-react";
export type InsightSummaryData = {rate:number|null;done:number;eligible:number;recordedDays:number;lowest:{date:string;rate:number;missed:string[]}|null};
/** Shared by account, device-local and read-only example insights; one renderer and denominator. */
export default function InsightSummary({summary}:{summary:InsightSummaryData}) {
 const t=useT();
 return <><div className="v2-30d-stats">
  <div><span>{t('Average completion','평균 달성률')}</span><strong className="v2-num" data-tone="teal">{summary.rate??"–"}<small>{summary.rate===null?"":"%"}</small></strong></div>
  <div><span>{t('Done / Scheduled','완료 / 전체')}</span><strong className="v2-num">{summary.done}<small>/{summary.eligible}</small></strong></div>
  <div><span>{t('Recorded days','기록한 날')}</span><strong className="v2-num">{summary.recordedDays}<small>{t(' days','일')}</small></strong></div>
 </div>{summary.lowest?<p className="v2-30d-callout"><Lightbulb size={16} aria-hidden="true"/><span>{t('Lowest day: ','가장 낮았던 날은 ')}<b>{Number(summary.lowest.date.slice(5,7))}.{Number(summary.lowest.date.slice(8,10))}</b> ({summary.lowest.rate}%){summary.lowest.missed.length>0&&<> · {t('Missed:','놓친 항목:')} <span lang="ko">{summary.lowest.missed.join(", ")}</span></>}</span></p>:<p className="v2-30d-hint">{t('No closed days yet.','아직 집계된 날이 없어요.')}</p>}</>;
}
