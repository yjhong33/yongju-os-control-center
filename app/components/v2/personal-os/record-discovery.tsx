"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { recordDiscovery } from "@/lib/personal-os/record-discovery.mjs";
import { itemInsightsHref } from "./item-actions";
import { rememberReturn, warmChallenge } from "./item-insights-data";
import { useT, usePrefs } from "../settings/preferences";
type Row={itemId:string;label:string;byDate:Record<string,string>};
type Summary={rate:number|null;done:number;eligible:number;recordedDays:number};
const md=(date:string)=>`${Number(date.slice(5,7))}.${Number(date.slice(8))}`;
/** One lead observation; all comparison labels include their actual observation counts. */
export default function RecordDiscovery({items,today,startDate,endDate,projectId,itemId,activeItemIds,summary,local=false}:{items:Row[];today:string;startDate:string;endDate:string;projectId?:string;itemId?:string;activeItemIds?:string[];summary?:Summary;local?:boolean}) {
 const t=useT(),en=usePrefs().english,d=recordDiscovery({items,today,startDate,endDate,itemId,activeItemIds});
 if(!d&&!summary)return null;
 const weekday=d?.kind==='weekday'?t(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][d.weekday],['월','화','수','목','금','토','일'][d.weekday]):'';
 const title=d?.kind==='change'?t(d.label,d.label):d?.kind==='weekday'?t(`${weekday} needs a little care`,`${weekday}요일을 조금 더 챙겨봐요`):summary!.eligible?t(`${summary!.done} small wins, already`,`${summary!.done}번의 실천이 쌓였어요`):t('Your first page is waiting','첫 기록을 기다리고 있어요');
 const rails=d?.kind==='change'?[{label:t('Previous 7 days','그전 7일'),...d.before},{label:t('Recent 7 days','최근 7일'),...d.after}]:d?.kind==='weekday'?[{label:t(`${weekday} completion`,`${weekday}요일 달성률`),done:d.done,total:d.total,rate:d.rate},{label:t('Other weekdays','다른 요일'),done:d.otherDone,total:d.otherTotal,rate:d.otherRate}]:[];
 return <section className="record-discovery insight-bleed" data-tone={d?.kind==='change'&&d.delta<0?'clay':'mint'} aria-label={t('A discovery in your records','기록에서 발견한 변화')}>
  <span className="discovery-kicker">{d?.kind==='change'?t('HABIT · WEEKLY CHANGE','습관 · 지난주와 비교'):t('IN YOUR RECORDS','기록이 들려주는 이야기')}</span>
  <h2 className="discovery-title" lang={en?"en":"ko"}>{title}</h2>
  {d?.kind==='change'&&<p className="discovery-change"><span className="v2-num">{d.delta>0?'+':'−'}{Math.abs(d.delta)}<small>%p</small></span>{t(`Completion ${d.delta>0?'increased':'decreased'}`,`달성률이 ${d.delta>0?'높아졌어요':'낮아졌어요'}`)}</p>}
  {d?.kind==='change'&&<p className="discovery-period v2-num">{md(d.before.from)}–{md(d.before.to)} → {md(d.after.from)}–{md(d.after.to)}</p>}
  {d?.kind==='weekday'&&<p className="discovery-period v2-num">{md(d.from)}–{md(d.to)} · {t('closed days','마감된 날 기준')}</p>}

  {rails.length>0?<div className="discovery-comparison">{rails.map((r,i)=><div className="discovery-rail" key={r.label} data-current={i===1||undefined}><span>{r.label}</span><strong className="v2-num">{r.rate}%<small>{r.done}/{r.total}</small></strong><i aria-hidden="true"><b style={{width:`${r.rate??0}%`}}/></i></div>)}</div>:summary&&<div className="discovery-completion"><strong className="v2-num">{summary.rate??'–'}<small>{summary.rate===null?'':'%'}</small></strong><span>{t('Completed / scheduled','완료 / 예정')} <b className="v2-num">{summary.done}/{summary.eligible}</b><br/>{t(`${summary.recordedDays} recorded days`,`${summary.recordedDays}일의 기록`)}</span></div>}
  {rails.length>0&&<p className="discovery-evidence">{t('Completion · completed / recorded occasions','달성률 · 완료 / 기록 횟수')}</p>}
  {d?.kind==='change'&&projectId&&!itemId&&!local&&<Link className="discovery-open" href={itemInsightsHref(projectId,d.itemId)} onPointerDown={()=>warmChallenge(projectId)} onClick={()=>rememberReturn()}>{t('Explore this habit','이 습관 살펴보기')}<ArrowUpRight size={17} aria-hidden="true"/></Link>}
 </section>;
}
