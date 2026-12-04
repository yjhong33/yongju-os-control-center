"use client";
import {useState} from "react";
import Link from "next/link";
import {ArrowUpRight,ChevronDown} from "lucide-react";
import {recordDiscovery,recordComparison} from "@/lib/personal-os/record-discovery.mjs";
import {itemInsightsHref} from "./item-actions";
import {rememberReturn,warmChallenge} from "./item-insights-data";
import {useT,usePrefs} from "../settings/preferences";
type Row={itemId:string;label:string;byDate:Record<string,string>};
type Summary={rate:number|null;done:number;eligible:number;recordedDays:number};
const md=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8))}`;
/** The selected identity owns the comparison, evidence and drill-in together. */
export default function RecordDiscovery({items,today,startDate,endDate,projectId,itemId,activeItemIds,summary,local=false}:{items:Row[];today:string;startDate:string;endDate:string;projectId?:string;itemId?:string;activeItemIds?:string[];summary?:Summary;local?:boolean}){
 const t=useT(),en=usePrefs().english,[picked,setPicked]=useState<string|null>(()=>projectId&&!itemId&&!local&&typeof window!=='undefined'?new URL(location.href).searchParams.get('compare'):null);
 const choose=(id:string)=>{setPicked(id);if(projectId&&!itemId&&!local){const url=new URL(location.href);url.searchParams.set('compare',id);history.replaceState(history.state,'',url);}};
 const rows=items.filter(row=>(!itemId||row.itemId===itemId)&&(!activeItemIds||activeItemIds.includes(row.itemId)));
 const chosen=rows.find(row=>row.itemId===picked);
 const d=chosen?recordComparison({items,today,startDate,endDate,itemId:chosen.itemId,activeItemIds}):recordDiscovery({items,today,startDate,endDate,itemId,activeItemIds});
 const target=chosen??(d?.kind==='change'?rows.find(row=>row.itemId===d.itemId):undefined);
 if(!d&&!summary&&!target)return null;
 const weekday=d?.kind==='weekday'?t(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][d.weekday],['월','화','수','목','금','토','일'][d.weekday]):'';
 const title=target?.label??(d?.kind==='weekday'?t(`${weekday} needs a little care`,`${weekday}요일을 조금 더 챙겨봐요`):summary?.eligible?t(`${summary.done} small wins, already`,`${summary.done}번의 실천이 쌓였어요`):t('Your first page is waiting','첫 기록을 기다리고 있어요'));
 const rails=d?.kind==='change'?[{label:t('Previous 7 days','그전 7일'),...d.before},{label:t('Recent 7 days','최근 7일'),...d.after}]:d?.kind==='weekday'?[{label:t(`${weekday} completion`,`${weekday}요일 달성률`),done:d.done,total:d.total,rate:d.rate},{label:t('Other weekdays','다른 요일'),done:d.otherDone,total:d.otherTotal,rate:d.otherRate}]:[];
 return <section className="record-discovery" data-tone={d?.kind==='change'&&d.delta<0?'clay':'mint'} data-selected-habit={target?.itemId} aria-label={t('A discovery in your records','기록에서 발견한 변화')}>
  <header className="discovery-card-head"><span className="discovery-kicker">{target?t('HABIT · WEEKLY CHANGE','습관 · 지난주와 비교'):t('IN YOUR RECORDS','기록이 들려주는 이야기')}</span>
   {!itemId&&rows.length>1&&<label className="discovery-picker"><span>{target?.label??t('Choose a habit','습관 선택')}</span><ChevronDown size={16} aria-hidden="true"/><select aria-label={t('Choose a habit to compare','비교할 습관 선택')} value={target?.itemId??''} onChange={event=>choose(event.target.value)}>
    {!target&&<option value="" disabled>{t('Choose a habit','습관 선택')}</option>}
    {rows.map(row=><option key={row.itemId} value={row.itemId}>{row.label}</option>)}
   </select></label>}
  </header>
  <div className="discovery-title-row"><h2 className={`discovery-title${target?' v2-sr-only':''}`} lang={en?'en':'ko'}>{title}</h2></div>
  {d?.kind==='change'&&<p className="discovery-change" aria-live="polite"><span className="v2-num">{d.delta>0?'+':d.delta<0?'−':''}{Math.abs(d.delta)}<small>%p</small></span>{d.delta===0?t('Completion stayed the same','달성률이 같아요'):t(`Completion ${d.delta>0?'increased':'decreased'}`,`달성률이 ${d.delta>0?'높아졌어요':'낮아졌어요'}`)}</p>}
  {d?.kind==='change'&&<p className="discovery-period v2-num">{md(d.before.from)}–{md(d.before.to)} → {md(d.after.from)}–{md(d.after.to)}</p>}
  {d?.kind==='weekday'&&<p className="discovery-period v2-num">{md(d.from)}–{md(d.to)} · {t('closed days','마감된 날 기준')}</p>}
  {rails.length>0?<div key={target?.itemId??'summary'} className="discovery-comparison">{rails.map((r,i)=><div className="discovery-rail" key={r.label} data-current={i===1||undefined}><span>{r.label}</span><strong className="v2-num">{r.rate}%<small>{r.done}/{r.total}</small></strong><i className="discovery-axis" aria-hidden="true"><span className="discovery-progress" style={{width:`${r.rate??0}%`}}/><b data-rate={r.rate} style={{left:`clamp(4px, ${r.rate??0}%, calc(100% - 4px))`}}/></i></div>)}</div>:target?<p className="discovery-empty" role="status">{t('More records are needed to compare both weeks','두 기간을 비교할 기록이 더 필요해요')}</p>:summary&&<div className="discovery-completion"><strong className="v2-num">{summary.rate??'–'}<small>{summary.rate===null?'':'%'}</small></strong><span>{t('Completed / scheduled','완료 / 예정')} <b className="v2-num">{summary.done}/{summary.eligible}</b><br/>{t(`${summary.recordedDays} recorded days`,`${summary.recordedDays}일의 기록`)}</span></div>}
  {rails.length>0&&<div className="discovery-progress-ends" aria-hidden="true"><span>0%</span><span>100% →</span></div>}
  {rails.length>0&&<p className="discovery-evidence">{t('0–100% · completed / recorded occasions','0–100% · 완료 / 기록 횟수')}</p>}
  {target&&projectId&&!itemId&&!local&&<Link className="discovery-open" href={itemInsightsHref(projectId,target.itemId)} onPointerDown={()=>warmChallenge(projectId)} onClick={()=>rememberReturn()}>{t('Explore this habit','이 습관 살펴보기')}<ArrowUpRight size={17} aria-hidden="true"/></Link>}
 </section>;
}
