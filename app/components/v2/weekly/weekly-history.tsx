"use client";
import {useT} from '../settings/preferences';
import {usePrivateRead,PrivateReadState} from '../private-read';
import {ChevronDown} from 'lucide-react';
import {addDays} from '@/lib/integrations/calendar.mjs';
import type {WeeklyConcept} from './weekly-view';
/** Read-only concept journal. Editing lives in the same row on Home. Existing details are retained. */
export default function WeeklyHistory({selectedWeek,thisWeek}:{selectedWeek:string;thisWeek:string}){
 const t=useT(),read=usePrivateRead<{items:WeeklyConcept[]}>('/api/weekly-concepts?history=1');
 if(!read.data)return <PrivateReadState read={read}/>;
 const rows=[...read.data.items].filter(r=>r.weekStart<thisWeek).sort((a,b)=>b.weekStart.localeCompare(a.weekStart));
 const date=(iso:string)=>new Intl.DateTimeFormat(t('en-US','ko-KR'),{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
 const groups=new Map<string,WeeklyConcept[]>();for(const row of rows){const key=row.weekStart.slice(0,7);groups.set(key,[...(groups.get(key)??[]),row]);}
 return <div className="weekly-history">
  <header className="weekly-history-head"><h1 className="v2-h1">{t('Past concepts','지난 컨셉')}</h1><span className="v2-meta v2-num">{t(`${rows.length} weeks`,`${rows.length}주의 기록`)}</span></header>
  {rows.length===0?<p className="v2-empty">{t('No concepts yet.','아직 컨셉 기록이 없어요.')}</p>:[...groups].map(([month,records])=><section key={month} className="weekly-history-month" aria-label={month}>
   <h2>{new Intl.DateTimeFormat(t('en-US','ko-KR'),{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'))}</h2>
   <ol>{records.map(row=>{const expandable=Boolean(row.body||row.retrospective),heading=<><span className="weekly-history-date v2-num">{date(row.weekStart)} – {date(addDays(row.weekStart,6))}</span><strong>{row.title}</strong>{expandable&&<ChevronDown size={16} aria-hidden="true"/>}</>;return <li key={row.weekStart} data-week={row.weekStart}>
    {expandable?<details open={selectedWeek!==thisWeek&&row.weekStart===selectedWeek||undefined}><summary>{heading}</summary>{row.body&&<p className="weekly-history-body">{row.body}</p>}{row.retrospective&&<p className="weekly-history-reflection">{row.retrospective}</p>}</details>:<div className="weekly-history-entry">{heading}</div>}
   </li>;})}</ol>
  </section>)}
 </div>;
}
