"use client";
import Link from "next/link";
import {useT} from '../settings/preferences';
import {usePrivateRead,PrivateReadState} from '../private-read';
import {ChevronDown} from 'lucide-react';
import {addDays} from '@/lib/integrations/calendar.mjs';
import type {WeeklyConcept} from './weekly-view';
/** Past concepts stay read-only; current week has an explicit create/edit entry. */
export default function WeeklyHistory({selectedWeek,thisWeek}:{selectedWeek:string;thisWeek:string}){
 const t=useT(),read=usePrivateRead<{items:WeeklyConcept[]}>('/api/weekly-concepts?history=1');
 if(!read.data)return <PrivateReadState read={read}/>;
 const current=read.data.items.find(r=>r.weekStart===thisWeek);
 const rows=[...read.data.items].filter(r=>r.weekStart<thisWeek).sort((a,b)=>b.weekStart.localeCompare(a.weekStart));
 const date=(iso:string)=>new Intl.DateTimeFormat(t('en-US','ko-KR'),{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
 const groups=new Map<string,WeeklyConcept[]>();for(const row of rows){const key=row.weekStart.slice(0,7);groups.set(key,[...(groups.get(key)??[]),row]);}
 return <div className="weekly-history">
  <section className="weekly-current v2-panel"><div><span className="v2-meta">{t("This week’s theme","이번 주 테마")}</span><p>{current?.title??t("Choose this week’s focus","이번 주의 방향을 정해보세요")}</p><span className="v2-meta v2-num">{date(thisWeek)} – {date(addDays(thisWeek,6))}</span></div><Link className="v2-btn v2-btn-soft" href={`/weekly?week=${thisWeek}&edit=1`}>{current?t("Edit","수정"):t("Add","추가")}</Link></section>
  <header className="weekly-history-head"><h1 className="v2-h1">{t('Past concepts','지난 컨셉')}</h1><span className="v2-meta v2-num">{t(`${rows.length} weeks`,`${rows.length}주의 기록`)}</span></header>
  {rows.length===0?<p className="v2-empty">{t('No concepts yet.','아직 컨셉 기록이 없어요.')}</p>:[...groups].map(([month,records])=><section key={month} className="weekly-history-month" aria-label={month}>
   <h2>{new Intl.DateTimeFormat(t('en-US','ko-KR'),{year:'numeric',month:'long',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'))}</h2>
   <ol>{records.map(row=>{const expandable=Boolean(row.body||row.retrospective),heading=<><span className="weekly-history-date v2-num">{date(row.weekStart)} – {date(addDays(row.weekStart,6))}</span><strong>{row.title}</strong>{expandable&&<ChevronDown size={16} aria-hidden="true"/>}</>;return <li key={row.weekStart} data-week={row.weekStart}>
    {expandable?<details open={selectedWeek!==thisWeek&&row.weekStart===selectedWeek||undefined}><summary>{heading}</summary>{row.body&&<p className="weekly-history-body">{row.body}</p>}{row.retrospective&&<p className="weekly-history-reflection">{row.retrospective}</p>}</details>:<div className="weekly-history-entry">{heading}</div>}
   </li>;})}</ol>
  </section>)}
 </div>;
}
