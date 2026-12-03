"use client";
import IntentLink from "../intent-link";
import { useT } from "../settings/preferences";
import {elapsedPeriod} from "@/lib/projects/elapsed-period.mjs";

export type CardPeriod={startDate?:string|null;endDate?:string|null};
/** One shared meaning across habit and goal cards: elapsed calendar days, never completed work. */
export default function ProjectCardProgress({period,href,compact=false,projectName}:{period?:CardPeriod|null;href?:string;compact?:boolean;projectName?:string}) {
 const t=useT(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
 const elapsed=elapsedPeriod({startDate:period?.startDate,endDate:period?.endDate,today});
 const label=t('Period elapsed','기간 경과');
 const body=<>
  <strong className="v2-num">{elapsed?.rate??'—'}{elapsed&&<i>%</i>}</strong>
  {!compact&&<span className="v2-project-period-days v2-num">{elapsed?t(`${elapsed.day}/${elapsed.totalDays} days`,`${elapsed.day}/${elapsed.totalDays}일`):t('Period not set','기간 미설정')}</span>}
 </>;
 const purpose=elapsed?t(`${label}: day ${elapsed.day} of ${elapsed.totalDays}, ${elapsed.rate}%`,`${label} ${elapsed.totalDays}일 중 ${elapsed.day}일, ${elapsed.rate}%`):t('Period not set','기간 미설정');
 const attrs={className:"v2-project-percent","data-rate":elapsed?.rate??undefined,"aria-label":projectName?`${projectName} · ${purpose}`:purpose};
 return href?<IntentLink {...attrs} href={href}>{body}</IntentLink>:<span {...attrs}>{body}</span>;
}

/** Compact Home badge carries the actual elapsed day/total, including the original long periods. */
export function ProjectCardDays({period}:{period?:CardPeriod|null}) {
 const t=useT(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date());
 const elapsed=elapsedPeriod({startDate:period?.startDate,endDate:period?.endDate,today});
 return elapsed?<span className="v2-period-badge v2-project-days-badge v2-num" aria-label={t(`Day ${elapsed.day} of ${elapsed.totalDays}`,`${elapsed.totalDays}일 중 ${elapsed.day}일`)}>{elapsed.day}/{elapsed.totalDays}</span>:null;
}
