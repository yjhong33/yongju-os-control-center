"use client";
import {useEffect,useState} from 'react';
import {Check,Pencil} from 'lucide-react';
import HomeHeroView from '../home/home-hero-view';
import HomeMomentum from '../home/home-momentum';
import HomeHabitChecklist from '../home/home-habit-checklist';
import {useT} from '../settings/preferences';
import {greetingFor} from '@/lib/home/greetings.mjs';
type Habit={id:string;label:string;done:boolean;missed:boolean};
type Props={today:string;name:string;weekTitle:string;habits:Habit[];locked:boolean;query:string;onCheck:(id:string,done:boolean)=>void;onMiss:(id:string,missed:boolean)=>void;onEdit:(id:string)=>void;onArchive:(id:string)=>void;onAdd:()=>void;onOpenHabits:()=>void;onSaveWeek:(title:string)=>Promise<boolean>};
const hourNow=()=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
/** The actual home presentation with device-backed actions, without mounting private account readers. */
export default function GuestHome({today,name,weekTitle,habits,locked,query,onCheck,onMiss,onEdit,onArchive,onAdd,onOpenHabits,onSaveWeek}:Props){
 const t=useT(),[hour,setHour]=useState<number|null>(null),[editing,setEditing]=useState(false),[draft,setDraft]=useState('');
 useEffect(()=>{setHour(hourNow());const timer=setInterval(()=>setHour(hourNow()),60000);return()=>clearInterval(timer);},[]);
 const done=habits.filter(h=>h.done).length,period=hour===null?'day':hour<5?'night':hour<7?'dawn':hour<11?'morning':hour<17?'day':hour<20?'evening':'night';
 const dateLabel=new Intl.DateTimeFormat(t('en-US','ko-KR'),{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}).format(new Date(today+'T12:00:00+09:00'));

 return <>
  <HomeHeroView period={period} kind="none" dateLabel={dateLabel} weather={null} profile={null}
   momentum={<HomeMomentum value={{done,total:habits.length,title:t('Today’s habits','오늘의 실천'),href:'/guest?tab=projects&section=habits'+query}}/>}
   greeting={<h1 id="home-hero-greeting" className="home-hero-greeting">{name&&<span className="hh-name">{t(`${name},`,`${name}님,`)}</span>}<span className="hh-line" lang={t('en','ko')}>{hour===null?'\u00a0':t(...greetingFor(hour,today,'none'))}</span></h1>}
   mentor={<p className="hh-mentor">{t('One small step, at your own pace.','오늘도 나의 속도로, 작은 실천 하나.')}</p>}
   weekLabel={t("This week's theme",'이번 주 테마')} week={<><span className="hh-week-label">{t('This week','이번 주')}</span>{editing?<form className="hh-week-form" onSubmit={e=>{e.preventDefault();void onSaveWeek(draft.trim()).then(ok=>{if(ok)setEditing(false);});}}><label className="v2-sr-only" htmlFor="guest-week-title">{t("This week's concept",'이번 주 컨셉')}</label><input id="guest-week-title" autoFocus maxLength={40} value={draft} onChange={e=>setDraft(e.target.value)} readOnly={locked} onKeyDown={e=>{if(e.key==='Escape'&&!locked)setEditing(false);}}/><button type="submit" aria-label={t('Save concept','컨셉 저장')} disabled={locked||!draft.trim()}><Check size={16}/></button></form>:<><button type="button" className="hh-week-title" disabled={locked} onClick={()=>{setDraft(weekTitle);setEditing(true);}}><span>{weekTitle||t('What matters this week?','이번 주의 한 가지')}</span></button><button type="button" className="hh-week-edit" aria-label={t("Edit this week's concept",'이번 주 컨셉 수정')} disabled={locked} onClick={()=>{setDraft(weekTitle);setEditing(true);}}><Pencil size={15}/></button></>}</>}/>
  <HomeHabitChecklist habits={habits} locked={locked} onCheck={onCheck} onMiss={onMiss} onEdit={onEdit} onArchive={onArchive} onAdd={onAdd} onOpenHabits={onOpenHabits}/>
 </>;
}
