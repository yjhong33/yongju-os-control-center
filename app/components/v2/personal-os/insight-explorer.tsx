"use client";
import {Children,isValidElement,useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,ChevronRight} from 'lucide-react';
import {Sheet} from './parts';
import {useT} from '../settings/preferences';
import {HOME_ARC_PATH} from '@/lib/ui/gauge-arc.mjs';
type Topic='trend'|'habits'|'recovery'|'notes';
type Data={summary:{rate:number|null;done:number;eligible:number;recordedDays:number};daily:Array<{date:string;rate:number|null;state:string}>;items:Array<{label:string;rate:number|null}>;recovery:{rate:number|null;recovered:number;cases:number}};
const TOPICS:Topic[]=['trend','habits','recovery','notes'];
const readTopic=():Topic|null=>typeof window==='undefined'?null:TOPICS.find(t=>t===new URL(location.href).searchParams.get('insight'))??null;
export const dismissInsight=()=>window.dispatchEvent(new Event('culio-insight-dismiss'));

/** A small swipeable collection, with one focused, native-modal detail chapter at a time. */
export default function InsightExplorer({data,children,local=false,disabled=false,rangeLabel}:{data:Data;children:ReactNode;local?:boolean;disabled?:boolean;rangeLabel?:string}){
 const t=useT(),topics=local?TOPICS.slice(0,3):TOPICS;
 const readAllowed=()=>{const value=readTopic();return local&&value==='notes'?null:value;};
 const [topic,setTopic]=useState<Topic|null>(()=>disabled?null:readAllowed()),[index,setIndex]=useState(0);
 const rail=useRef<HTMLDivElement>(null),pushed=useRef<number|null>(null),initial=useRef(topic);
 const title=(k:Topic)=>k==='trend'?t('Your completion rhythm','달성률의 흐름'):k==='habits'?t('Habits taking root','자라는 습관'):k==='recovery'?t('Finding your way back','다시 돌아오는 힘'):t('A moment to reflect','하루를 돌아보는 순간');
 const replaceClose=()=>{const u=new URL(location.href);u.searchParams.delete('insight');history.replaceState(history.state,'',u);pushed.current=null;setTopic(null);};
 const close=()=>{if(pushed.current!==null&&pushed.current===history.length){pushed.current=null;setTopic(null);history.back();}else replaceClose();};
 useEffect(()=>{
  if(disabled)return;
  const pop=()=>{pushed.current=null;setTopic(readAllowed());};
  window.addEventListener('popstate',pop);window.addEventListener('culio-insight-dismiss',replaceClose);
  return()=>{window.removeEventListener('popstate',pop);window.removeEventListener('culio-insight-dismiss',replaceClose);};
 },[disabled]);
 useEffect(()=>{const i=initial.current?topics.indexOf(initial.current):0;if(i>0&&rail.current){rail.current.scrollLeft=(rail.current.children[i] as HTMLElement).offsetLeft;setIndex(i);}},[]);
 const open=(next:Topic)=>{const u=new URL(location.href);u.searchParams.set('insight',next);history.pushState({...history.state,culioInsight:true},'',u);pushed.current=history.length;setTopic(next);};
 const slide=(next:number)=>{const el=rail.current,card=el?.children[next] as HTMLElement|undefined;if(!el||!card)return;el.scrollTo({left:card.offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduce'?'auto':'smooth'});};
 if(disabled)return <>{children}</>;
 const {summary,daily,items,recovery}=data,ranked=[...items].sort((a,b)=>(b.rate??-1)-(a.rate??-1)),bars=daily.filter(d=>d.state!=='future').slice(-14);
 const panels=Children.toArray(children).filter(child=>isValidElement<{'data-insight'?:string}>(child)&&(child.props['data-insight']===topic||child.props['data-insight']==='controls'));
 return <section className="insight-explorer" aria-label={t('Explore your insights','인사이트 둘러보기')}>
  <div className="insight-explorer-head"><h2>{t('A closer look','리듬 살펴보기')}</h2><span>{rangeLabel}</span><span className="v2-num">{index+1}/{topics.length}</span><button type="button" aria-label={t('Previous insight','이전 인사이트')} disabled={index===0} onClick={()=>slide(index-1)}><ArrowLeft size={18}/></button><button type="button" aria-label={t('Next insight','다음 인사이트')} disabled={index===topics.length-1} onClick={()=>slide(index+1)}><ArrowRight size={18}/></button></div>
  <div ref={rail} className="insight-explorer-rail" data-no-swipe="" role="region" aria-label={t('Insight topics','인사이트 주제')} onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();slide(Math.max(0,Math.min(topics.length-1,index+(e.key==='ArrowRight'?1:-1))));}}} onScroll={e=>{const el=e.currentTarget;const positions=[...el.children].map(c=>Math.abs((c as HTMLElement).offsetLeft-el.scrollLeft));setIndex(positions.indexOf(Math.min(...positions)));}}>
   {topics.map(key=><button type="button" key={key} className="insight-teaser" aria-haspopup="dialog" aria-expanded={topic===key} data-topic={key} onClick={()=>open(key)} aria-label={t(`Open ${title(key)}`,`${title(key)} 자세히 보기`)}>
    <span className="insight-teaser-kicker">{key==='trend'?t('COMPLETION','실천의 흐름'):key==='habits'?t('GROWTH','습관의 성장'):key==='recovery'?t('RETURN','다시 시작하기'):t('REFLECTION','나의 회고')}</span>
    <strong className="insight-teaser-title">{title(key)}</strong>
    {key==='trend'?<><span className="insight-teaser-number v2-num">{summary.rate??'—'}{summary.rate!==null&&<small>%</small>}</span><span className="insight-teaser-copy v2-num">{summary.done}/{summary.eligible} · {summary.recordedDays}{t(' recorded days','일 기록')}</span><span className="insight-teaser-bars" aria-hidden="true">{bars.map(d=><i key={d.date} data-empty={d.rate===null||undefined} style={{height:d.rate===null?'3px':`${Math.max(3,d.rate)}%`}}/>)}</span></>:key==='habits'?<><span className="insight-teaser-copy">{ranked[0]?.label??t('Your first small step','첫 실천을 기다려요')}</span><span className="insight-teaser-meters" aria-hidden="true">{ranked.slice(0,3).map((item,i)=><span key={i}><small>{item.label}</small><i style={{width:`${item.rate??0}%`}}/></span>)}</span></>:key==='recovery'?<><span className="insight-teaser-copy">{t('After a missed day, a fresh start','하루 놓친 다음, 다시 이어가는 힘')}</span><svg className="insight-teaser-arc" viewBox="0 0 320 150" aria-hidden="true"><path d={HOME_ARC_PATH} pathLength="100"/><path d={HOME_ARC_PATH} pathLength="100" style={{strokeDasharray:`${recovery.rate??0} 100`}}/></svg><span className="insight-teaser-return v2-num">{recovery.rate??'—'}{recovery.rate!==null&&<small>%</small>}</span><span className="insight-teaser-copy v2-num">{recovery.cases?t(`${recovery.recovered}/${recovery.cases} returns`,`${recovery.cases}번 중 ${recovery.recovered}번 다시 실천`):t('Your record is still growing','기록이 쌓이면 보여드려요')}</span></>:<><span className="insight-teaser-copy">{t('The thoughts behind your daily steps','실천 뒤에 남겨 둔 생각들')}</span><span className="insight-teaser-tree" aria-hidden="true"/></>}
    <span className="insight-teaser-open">{t('Explore','자세히 보기')}<ChevronRight size={17} aria-hidden="true"/></span>
   </button>)}
  </div>
  <Sheet open={topic!==null} title={topic?title(topic):''} closeLabel={t('Back to insights','인사이트로')} onClose={close}>
   <div className="insight-chapter-detail" data-chapter={topic??undefined}>{panels}</div>
  </Sheet>
 </section>;
}
