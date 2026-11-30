"use client";
import {mostMissedItems} from "@/lib/personal-os/focused-insights.mjs";
import {useState} from "react";
import {useT} from "../settings/preferences";
export type InsightSummaryData = {rate:number|null;done:number;eligible:number;recordedDays:number;lowest:{date:string;rate:number;missed:string[]}|null};
type Item = {itemId:string;label:string;done:number;eligible:number};
/** Each question reveals one result; counts use only the selected period's closed, scheduled days. */
export default function InsightSummary({summary,items=[],onOpenDay}:{summary:InsightSummaryData;items?:Item[];onOpenDay?:(date:string)=>void}) {
 const t=useT(),[focus,setFocus]=useState<'day'|'item'>('day');
 const most=mostMissedItems(items) as Array<Item & {count:number}>;
 return <><div className="v2-30d-stats">
  <div><span>{t('Average completion','평균 달성률')}</span><strong className="v2-num" data-tone="teal">{summary.rate??"–"}<small>{summary.rate===null?"":"%"}</small></strong></div>
  <div><span>{t('Done / Scheduled','완료 / 전체')}</span><strong className="v2-num">{summary.done}<small>/{summary.eligible}</small></strong></div>
  <div><span>{t('Recorded days','기록한 날')}</span><strong className="v2-num">{summary.recordedDays}<small>{t(' days','일')}</small></strong></div>
 </div>
 <div className="v2-30d-focus-questions" role="group" aria-label={t('Explore your records','기록 살펴보기')}>
  <button type="button" className="v2-30d-chip" aria-pressed={focus==='day'} onClick={()=>setFocus('day')}>{t('Lowest day?','가장 낮았던 날은?')}</button>
  <button type="button" className="v2-30d-chip" aria-pressed={focus==='item'} onClick={()=>setFocus('item')}>{t('Most missed habit?','가장 많이 놓친 항목은?')}</button>
 </div>
 <div className="v2-30d-focus-result" aria-live="polite">
 {focus==='day' ? summary.lowest ? <>
  <span><b className="v2-num">{Number(summary.lowest.date.slice(5,7))}.{Number(summary.lowest.date.slice(8,10))}</b> · {summary.lowest.rate}%</span>
  <span className="v2-30d-sub">{t(`${summary.lowest.missed.length} missed`,`${summary.lowest.missed.length}개 미완료`)}</span>
  {onOpenDay && <button type="button" className="v2-link-btn" onClick={()=>onOpenDay(summary.lowest!.date)}>{t('View this day','이날 기록 보기')}</button>}
 </> : <p className="v2-30d-hint">{t('No closed days yet.','아직 집계된 날이 없어요.')}</p>
 : most.length ? <ul>{most.map(item=><li key={item.itemId}><b lang="ko">{item.label}</b><span className="v2-num">{t(`${item.count} missed / ${item.eligible}`,`${item.eligible}번 중 ${item.count}번 미완료`)}</span></li>)}</ul>
 : <p className="v2-30d-hint">{t('No missed habits in this period.','이 기간에는 놓친 항목이 없어요.')}</p>}
 </div></>;
}
