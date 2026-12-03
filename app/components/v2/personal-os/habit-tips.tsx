"use client";
import {useRef,useState} from 'react';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {Info} from '@phosphor-icons/react/ssr';
import {useT} from '../settings/preferences';
type Tip={id:string;title:string;body:string;evidence:string};
const categories:Record<string,[string,string]>={weekday:['Weekly rhythm','요일 리듬'],never2:['Recovery','다시 이어가기'],domino:['Connected habits','습관의 연결'],morning:['Daily rhythm','하루의 리듬'],rain:['A different setting','환경에 맞추기'],setup:['Make starting easier','시작 환경'],level:['The next step','다음 단계'],finish:['This period','이번 기간']};
export default function HabitTips({plans}:{plans:Tip[]}){
 const t=useT(),rail=useRef<HTMLDivElement>(null),[index,setIndex]=useState(0);
 const go=(next:number)=>{const el=rail.current,slide=el?.children[Math.max(0,Math.min(plans.length-1,next))] as HTMLElement|undefined;if(!el||!slide)return;el.scrollTo({left:slide.offsetLeft,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduce'?'instant':'smooth'});};
 return <>
  <div className="ii-tips-head"><h2 id="ii-plan-h" className="ii-h" lang="en">Tips</h2>{plans.length>1&&<div className="ii-tips-pager" role="group" aria-label={t('Browse tips','팁 넘기기')}><span className="v2-num" aria-live="polite">{index+1}/{plans.length}</span><button type="button" aria-label={t('Previous tip','이전 팁')} disabled={index===0} onClick={()=>go(index-1)}><ChevronLeft size={18}/></button><button type="button" aria-label={t('Next tip','다음 팁')} disabled={index===plans.length-1} onClick={()=>go(index+1)}><ChevronRight size={18}/></button></div>}</div>
  {plans.length?<div ref={rail} className="ii-tips-rail" data-no-swipe="" role="region" aria-label={t('Habit tips','습관 팁')} aria-roledescription={t('carousel','캐러셀')} tabIndex={0} onKeyDown={e=>{if(e.target!==e.currentTarget)return;const next=e.key==='ArrowRight'?index+1:e.key==='ArrowLeft'?index-1:e.key==='Home'?0:e.key==='End'?plans.length-1:null;if(next!==null){e.preventDefault();e.stopPropagation();go(next);}}} onScroll={e=>{const el=e.currentTarget,first=el.firstElementChild as HTMLElement|null;if(first)setIndex(Math.max(0,Math.min(plans.length-1,Math.round(el.scrollLeft/(first.offsetWidth+12)))));}}>
   {plans.map((tip,i)=>{const category=categories[tip.id]??['A small change','작은 변화'];return <article key={tip.id} className="ii-tip" role="group" aria-label={t(`Tip ${i+1} of ${plans.length}`,`${plans.length}개 중 ${i+1}번째 팁`)}>
    <span className="ii-tip-kicker">{t(category[0],category[1])}</span><h3 className="ii-tip-title" lang="ko">{tip.title}</h3><p className="ii-tip-body" lang="ko">{tip.body}</p>
    <details className="ii-tip-evidence"><summary aria-label={t('Supporting records','기록 근거')}><Info size={18} weight="light" aria-hidden="true"/></summary><p lang="ko">{tip.evidence}</p></details>
   </article>;})}
  </div>:<p className="ii-tip-empty">{t('More records will bring new tips.','기록이 쌓이면 팁을 전해드려요.')}</p>}
 </>;
}
