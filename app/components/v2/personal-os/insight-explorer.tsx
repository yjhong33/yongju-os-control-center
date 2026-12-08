"use client";
import {Children,isValidElement,useEffect,useRef,useState,type ReactNode} from 'react';
import {ChevronRight} from 'lucide-react';
import {Sheet} from './parts';
import RecordWave from './record-wave';
import HabitRibbons from './habit-ribbons';
import RecoveryGauge from './recovery-gauge';
import StreakContinuationChart,{type StreakPoint} from './streak-continuation-chart';
import {useT} from '../settings/preferences';
type Topic='trend'|'habits'|'recovery'|'type'|'notes';
type Data={summary:{rate:number|null;done:number;eligible:number;recordedDays:number};daily:Array<{date:string;rate:number|null;state:string}>;items:Array<{label:string;rate:number|null}>;recovery:{rate:number|null;recovered:number;cases:number};type?:{ready:boolean;name:string|null;recordedDays:number;need:number;axes:number[]};hardday?:{risk:{day:number;tries:number;breaks:number}|null;points:StreakPoint[];today:string[]}};
const TOPICS:Topic[]=['trend','habits','recovery','type','notes'];
const readTopic=():Topic|null=>{if(typeof window==='undefined')return null;const key=new URL(location.href).searchParams.get('insight');return key==='hardday'?'recovery':TOPICS.find(t=>t===key)??null;};
export const dismissInsight=()=>window.dispatchEvent(new Event('culio-insight-dismiss'));

/** A vertical scenic collection, with one focused, native-modal detail chapter at a time. */
export default function InsightExplorer({data,children,startDate,endDate,today,local=false,disabled=false,rangeLabel,previewTopic}:{data:Data;startDate:string;endDate:string;today:string;children:ReactNode;local?:boolean;disabled?:boolean;rangeLabel?:string;previewTopic?:'trend'|'recovery'}){
 const t=useT(),topics=local?TOPICS.filter(k=>k!=='notes'):TOPICS;
 const readAllowed=()=>{const value=readTopic();return local&&value==='notes'?null:value;};
 const [topic,setTopic]=useState<Topic|null>(()=>disabled?null:readAllowed());
 const pushed=useRef<number|null>(null);
 const returnSpot=useRef<{x:number;y:number;href:string}|null>(null);
 // Native history may restore its own older scroll after the dialog has closed.
 // Restore this collection only after that traversal, never after a day/habit navigation.
 const restoreCollection=()=>{const spot=returnSpot.current;if(!spot)return;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(location.pathname+location.search===spot.href){window.scrollTo({left:spot.x,top:spot.y,behavior:'instant'});window.dispatchEvent(new Event('culio-motion-replay'));}}));};
 const title=(k:Topic)=>k==='trend'?t('Pattern rhythm','패턴 리듬'):k==='habits'?t('Habits taking root','자리잡는 습관'):k==='recovery'?t('Finding your way back','다시 돌아오는 힘'):k==='type'?t('Habit type','습관 유형'):t('A moment to reflect','하루를 돌아보는 순간');
 const replaceClose=()=>{const u=new URL(location.href);u.searchParams.delete('insight');history.replaceState(history.state,'',u);pushed.current=null;setTopic(null);restoreCollection();};
 const close=()=>{if(pushed.current!==null&&pushed.current===history.length){pushed.current=null;setTopic(null);history.back();}else replaceClose();};
 useEffect(()=>{
  if(disabled)return;
  const pop=()=>{pushed.current=null;const next=readAllowed();setTopic(next);if(!next)restoreCollection();};
  window.addEventListener('popstate',pop);window.addEventListener('culio-insight-dismiss',replaceClose);
  return()=>{window.removeEventListener('popstate',pop);window.removeEventListener('culio-insight-dismiss',replaceClose);};
 },[disabled]);
 const open=(next:Topic)=>{returnSpot.current={x:scrollX,y:scrollY,href:location.pathname+location.search};const u=new URL(location.href);u.searchParams.set('insight',next);history.pushState({...history.state,culioInsight:true},'',u);pushed.current=history.length;setTopic(next);};
 if(disabled)return <>{previewTopic?Children.toArray(children).filter(child=>isValidElement<{'data-insight'?:string}>(child)&&child.props['data-insight']===previewTopic):children}</>;
 const {summary,items,recovery}=data,ranked=[...items].sort((a,b)=>(b.rate??-1)-(a.rate??-1));
 const panels=Children.toArray(children).filter(child=>isValidElement<{'data-insight'?:string}>(child)&&(child.props['data-insight']===topic||(child.props['data-insight']==='controls'&&topic!=='notes'&&topic!=='type')));
 return <section className="insight-explorer" aria-label={`${t('Explore your insights','인사이트 둘러보기')}${rangeLabel?` · ${rangeLabel}`:''}`}>
  <div className="insight-explorer-rail" role="region" aria-label={t('Insight topics','인사이트 주제')}>
   {topics.map(key=><button type="button" key={key} className="insight-teaser" aria-haspopup="dialog" aria-expanded={topic===key} data-topic={key} onClick={()=>open(key)} aria-label={t(`Open ${title(key)}`,`${title(key)} 자세히 보기`)}>
    <span className="insight-teaser-scene" aria-hidden="true"/>
    <span className="insight-teaser-kicker">{key==='trend'?t('COMPLETION','실천의 흐름'):key==='habits'?t('GROWTH','습관의 성장'):key==='recovery'?t('RETURN','다시 시작하기'):key==='type'?t('YOUR TYPE','나의 유형'):t('REFLECTION','나의 회고')}</span>
    <strong className="insight-teaser-title">{title(key)}</strong>
    {key==='trend'?<><span className="insight-teaser-metric"><small className="insight-teaser-metric-label">{t('Completion rate','달성률')}</small><span className="insight-teaser-number v2-num">{summary.rate??'—'}{summary.rate!==null&&<small>%</small>}</span></span><span className="insight-teaser-copy v2-num">{summary.done}/{summary.eligible} · {summary.recordedDays}{t(' recorded days','일 기록')}</span><RecordWave startDate={startDate} endDate={endDate} today={today} compact immersive/></>:key==='habits'?<HabitRibbons items={ranked}/>:key==='recovery'?<><span className="insight-teaser-copy">{t('After a missed day, a fresh start','하루 놓친 다음, 다시 이어가는 힘')}</span><span className="insight-recovery-label">{t('Return after a miss','놓친 뒤 다시 실천')}</span><RecoveryGauge rate={recovery.rate}/><span className="insight-teaser-copy v2-num">{recovery.cases?t(`${recovery.recovered}/${recovery.cases} returns`,`${recovery.cases}번 중 ${recovery.recovered}번 다시 실천`):t('Your record is still growing','기록이 쌓이면 보여드려요')}</span><HardDayTeaser hard={data.hardday}/><span className="insight-recovery-period v2-num">{t('Project period','프로젝트 기간')} · {startDate.replaceAll('-','.')}–{endDate.replaceAll('-','.')}</span></>:key==='type'?<TypeTeaser type={data.type}/>:<><span className="insight-teaser-copy">{t('The thoughts behind your daily steps','실천 뒤에 남겨 둔 생각들')}</span><span className="insight-teaser-number v2-num">{summary.recordedDays}<small>{t(' days recorded','일 기록')}</small></span></>}
    <span className="insight-teaser-open">{t('Explore','자세히 보기')}<ChevronRight size={17} aria-hidden="true"/></span>
   </button>)}
  </div>
  <Sheet open={topic!==null} title={topic?title(topic):''} closeLabel={t('Close details','상세 닫기')} dragToDismiss background={<span className="insight-detail-scene" data-topic={topic??undefined}>{topic==='trend'&&<RecordWave startDate={startDate} endDate={endDate} today={today} compact immersive/>}</span>} onClose={close}>
   <div className="insight-chapter-detail" data-chapter={topic??undefined}>{panels}</div>
  </Sheet>
 </section>;
}

/** 습관 유형 card: the type's name over a faint five-score shape, or the days still to record. */
function TypeTeaser({type}:{type?:Data['type']}){
 const t=useT();
 if(!type)return null;
 if(!type.ready||!type.name)return <><span className="insight-teaser-copy">{t('Five scores from your own record','나의 기록으로 읽는 다섯 가지 점수')}</span><span className="insight-teaser-copy v2-num">{Math.min(type.recordedDays,type.need)} / {type.need}{t(' days',' 일')}</span></>;
 // Five scores on one web (2026-12-08 owner: "그래프를 더 멋있게, 축도 추가"): rings at 25/50/75/100, spokes, each axis
 // named with its score, the strongest axis in mint. Axis order is habitType's: steady, flow, bounce, weekend, recent.
 const names=[t('Steady','꾸준함'),t('Flow','이어가기'),t('Bounce','회복력'),t('Weekend','주말'),t('Last 7d','최근 7일')];
 const cx=150,cy=108,R=66,P=(k:number,r:number)=>{const a=(-90+k*72)*Math.PI/180;return [cx+r*Math.cos(a),cy+r*Math.sin(a)];},pts=(f:(k:number)=>number)=>[0,1,2,3,4].map(k=>P(k,f(k)).map(n=>n.toFixed(1)).join(',')).join(' ');
 const top=type.axes.indexOf(Math.max(...type.axes));
 return <><span className="insight-teaser-type" lang="ko">{type.name}</span>
  <svg className="insight-teaser-radar" viewBox="0 0 300 212" aria-hidden="true">
   <defs><radialGradient id="itr-fill" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="var(--v2-primary)" stopOpacity=".55"/><stop offset="1" stopColor="var(--v2-primary)" stopOpacity=".16"/></radialGradient></defs>
   {[.25,.5,.75,1].map(f=><polygon key={f} points={pts(()=>R*f)} className="insight-teaser-radar-web" data-outer={f===1||undefined}/>)}
   {[0,1,2,3,4].map(k=>{const [x,y]=P(k,R);return <line key={k} x1={cx} y1={cy} x2={x} y2={y} className="insight-teaser-radar-spoke"/>;})}
   <g className="insight-teaser-radar-body"><polygon points={pts(k=>R*type.axes[k]/100)} className="insight-teaser-radar-shape" fill="url(#itr-fill)"/>
    {type.axes.map((v,k)=>{const [x,y]=P(k,R*v/100);return <circle key={k} cx={x} cy={y} r={k===top?4.5:3} className="insight-teaser-radar-dot" data-top={k===top||undefined}/>;})}</g>
   {names.map((name,k)=>{const [x,y]=P(k,R+(k===0?20:26)),anchor=k===1||k===2?'start':k===3||k===4?'end':'middle',dx=k===1||k===2?-8:k===3||k===4?8:0;return <text key={k} x={x+dx} y={k===0?y-8:y} textAnchor={anchor} className="insight-teaser-radar-label" data-top={k===top||undefined}><tspan>{name}</tspan><tspan className="insight-teaser-radar-value" dx="5">{type.axes[k]}</tspan></text>;})}
  </svg></>;
}

/** 고비 예측 card: the streak day runs break on most, the curve with that day marked, and who meets it today. */
function HardDayTeaser({hard}:{hard?:Data['hardday']}){
 const t=useT();if(!hard)return null;
 return <>
  <span className="insight-recovery-label">{t('Streak continuation','연속 실천 유지율')}</span>
  {hard.risk&&<span className="insight-teaser-hard"><b className="v2-num">{t(`Day ${hard.risk.day}`,`${hard.risk.day}일째`)}</b><small className="v2-num">{t(`${hard.risk.breaks} of ${hard.risk.tries} runs broke`,`${hard.risk.tries}번 중 ${hard.risk.breaks}번 끊겼어요`)}</small></span>}
  {hard.points.length>=2?<StreakContinuationChart points={hard.points} riskDay={hard.risk?.day}/>:<span className="insight-teaser-copy">{t('Shows once streaks add up','이어진 기록이 쌓이면 보여드려요')}</span>}
  {!hard.risk&&hard.points.length>=2&&<span className="insight-teaser-copy">{t('No day stands out yet','아직 유난히 끊기는 날은 없어요')}</span>}
  {hard.today.length>0&&<span className="insight-teaser-today" lang="ko">{t('Today','오늘')} · {hard.today[0]}{hard.today.length>1?t(` +${hard.today.length-1}`,` 외 ${hard.today.length-1}`):''}</span>}
 </>;
}
