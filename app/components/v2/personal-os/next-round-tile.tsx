"use client";
import {useEffect,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import NextRoundPlan,{readRoundDraft} from './next-round-plan';
import CalendarSheet from '../calendar/calendar-sheet';
import type {ThirtyDayView} from './thirty-days-data';
import type {RoundRate} from './thirty-days-insight-panels';
import {useT} from '../settings/preferences';

/** 다음 라운드 보관함 as the last insight tile (owner 2026-12-08): shown once something is saved, opening the same plan sheet. */
export default function NextRoundTile({projectId,view,name,today,rates}:{projectId:string;view:ThirtyDayView;name:string;today:string;rates?:RoundRate[]}){
 const t=useT(),[labels,setLabels]=useState<string[]>([]),[moved,setMoved]=useState(false),[open,setOpen]=useState(false);
 useEffect(()=>{
  const read=()=>{const d=readRoundDraft(projectId);setLabels(d?.items.map(item=>item.label)??[]);setMoved(Boolean(d?.createdId));};
  read();window.addEventListener('curlio-next-round',read);window.addEventListener('storage',read);
  return()=>{window.removeEventListener('curlio-next-round',read);window.removeEventListener('storage',read);};
 },[projectId]);
 if(!labels.length&&!open)return null;
 const shown=labels.slice(0,3),more=labels.length-shown.length;
 const candidates=(view.listItems??view.items).map(i=>({id:i.id,label:i.label,...(i.weekdays===undefined?{}:{weekdays:i.weekdays})}));
 return <>
  <button type="button" className="insight-teaser round-draft-tile" data-topic="next-round" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)} aria-label={moved?t(`Open next round basket, ${labels.length} moved into the new round`,`다음 라운드 보관함 열기, ${labels.length}개 새 라운드로 옮김`):t(`Open next round basket, ${labels.length} saved`,`다음 라운드 보관함 열기, ${labels.length}개 담음`)}>
   <span className="insight-teaser-scene" aria-hidden="true"/>
   <strong className="insight-teaser-title">{t('Next round basket','다음 라운드 보관함')}</strong>
   <span className="insight-teaser-metric"><small className="insight-teaser-metric-label insight-teaser-sub">{moved?t('Moved to new round','새 라운드로 옮김'):t('Saved habits','담아둔 습관')}</small><span className="insight-teaser-number v2-num">{labels.length}<small>{t('','개')}</small></span></span>
   <ul className="round-draft-tile-list">{shown.map((label,i)=><li key={i}>{label}</li>)}{more>0&&<li className="v2-num">+{more}</li>}</ul>
   <span className="insight-teaser-open" aria-hidden="true"><ChevronRight size={16}/></span>
  </button>
  {open&&<CalendarSheet label={t('Next round','다음 라운드')} onClose={()=>setOpen(false)}><NextRoundPlan projectId={projectId} name={name} today={today} endDate={view.experiment.endDate} items={candidates} rates={rates} onClose={()=>setOpen(false)}/></CalendarSheet>}
 </>;
}
