"use client";
import {useId,useState} from 'react';
import {ChevronDown,Plus,Sparkles} from 'lucide-react';
import {FOCUS} from './habit-ideas';
import {AutomaticItemIcon} from './item-icon';
import {useT} from '../settings/preferences';
/** Starter ideas are explicit drafts; the existing add sheet owns all persistence and validation. */
export default function HabitQuickStart({labels,disabled,onAdd}:{labels:string[];disabled:boolean;onAdd:(label:string)=>void}){
 const t=useT(),id=useId(),[open,setOpen]=useState(labels.length===0),[focus,setFocus]=useState(FOCUS[0].key),group=FOCUS.find(g=>g.key===focus)??FOCUS[0];
 const ideas=group.habits.map((ko,i)=>t(group.en.habits[i],ko)).filter(label=>!labels.some(existing=>existing.trim().toLocaleLowerCase()===label.trim().toLocaleLowerCase())).slice(0,4);
 return <section className="v2-panel v2-30d-panel habit-quick-start" aria-labelledby={id+'-title'}>
  <div className="habit-quick-head"><h2 id={id+'-title'}>{labels.length?t('Your habits','나의 습관'):t('Start with one small habit','작은 습관부터 시작해요')}<small className="v2-num">{labels.length}/12</small></h2><button type="button" className="v2-btn v2-btn-soft" disabled={disabled} onClick={()=>onAdd('')}><Plus size={14}/>{t('Add habit','습관 추가')}</button></div>
  <div className="habit-quick-recommend"><button type="button" aria-expanded={open} aria-controls={id+'-ideas'} onClick={()=>setOpen(v=>!v)}><Sparkles size={14}/>{t('Habit ideas','추천 습관')}<ChevronDown size={13}/></button>{labels.length>=12&&<span>{t('12 habits maximum','최대 12개')}</span>}</div>
  {open&&<div id={id+'-ideas'} className="habit-quick-ideas"><div className="habit-quick-categories" role="group" aria-label={t('Habit categories','습관 분야')}>{FOCUS.map(g=><button key={g.key} type="button" aria-pressed={g.key===focus} onClick={()=>setFocus(g.key)}>{t(g.en.label,g.label)}</button>)}</div><div className="habit-quick-picks">{ideas.map(label=><button key={label} type="button" disabled={disabled} aria-label={t(`Choose ${label}`,`${label} 고르기`)} onClick={()=>onAdd(label)}><AutomaticItemIcon label={label} size={16}/><span>{label}</span><Plus size={13}/></button>)}</div>{!ideas.length&&<p className="v2-meta">{t('These habits are already in your round.','이 분야 습관은 이미 담겨 있어요.')}</p>}</div>}
 </section>;
}
