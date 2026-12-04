"use client";
import { useEffect, useRef } from "react";
const surfaces='.ii-tip,.insight-teaser,.v2-project-card,.v2-pj-card,.v2-home-todo-card,.v2-today-card,.v2-panel,.v2-30d-panel,.ii-continuity,.ii-card,.record-discovery';
const charts='.ii-curve-draw,.insight-wave-arrival,.ii-ring-fill,.ii-curve-ahead,.discovery-wave-draw,.habit-ribbon,.ii-curve-line,.ii-curve-area,.hm-fill,.v2-30d-bars,.discovery-progress,.insight-teaser-arc path + path,.v2-30d-home-progress,.v2-goal-cells';
/** Immediate arrivals above the fold; once-only reveal progress for content discovered by scrolling. */
export default function SurfaceMotion({enabled=true}:{enabled?:boolean}){
 const marker=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const root=marker.current?.closest('.v2-root');if(!root||!enabled||!('IntersectionObserver' in window))return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)'),reduced=()=>preference.matches||document.documentElement.dataset.motion==='reduce';
  const seen=new WeakSet<Element>(),seenCharts=new WeakSet<Element>(),playing=new Set<Animation>();
  const cards=new Map<HTMLElement,Animation|null>(),graphs=new Set<Element>(),initialGraphs=new Set<Element>(),positions=new WeakMap<Element,number>(),targets=new WeakMap<Element,number>();let frame=0,lastTime=0,scrolling=false;
  const frames=[{opacity:.5,translate:'0 18px',scale:'.99'},{opacity:1,translate:'0 0',scale:'1'}];
  // Card arrivals are SurfaceMotion's own (id 'surface'); a graph scrub must never pause one mid-way (2026-12-04 dim Projects card).
  const finite=(el:Element)=>el.getAnimations({subtree:true}).filter(a=>a.id!=='surface'&&a.effect?.getComputedTiming().iterations!==Infinity);
  const below=(el:Element)=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=innerHeight;};
  const atEnd=()=>{const s=document.scrollingElement;return !s||s.scrollTop+innerHeight>=s.scrollHeight-2;};
  const progress=(el:Element)=>{const r=el.getBoundingClientRect();if(r.top<innerHeight&&atEnd())return 1;const start=innerHeight*.92,finish=innerHeight*(el.matches('.habit-ribbons-plot')?.6:.5)-Math.min(r.height,innerHeight)*.5;return Math.max(0,Math.min(1,(start-r.top)/Math.max(1,start-finish)));};
  const tick=(time:number)=>{
   frame=0;const off=reduced();let settling=false;
   const dt=Math.min(64,lastTime?time-lastTime:16);lastTime=time;
   // Frame-rate independent follow-through: approach the scroll target without overshoot.
   const follow=(el:Element,target:number)=>{target=Math.max(target,targets.get(el)??0);targets.set(el,target);const old=positions.get(el)??target;const next=off?target:old+(target-old)*(1-Math.exp(-dt/90));const value=Math.abs(next-target)<.001?target:next;if(value!==target)settling=true;positions.set(el,value);return value;};
   for(const [el,old] of cards){if(!el.isConnected){old?.cancel();cards.delete(el);continue;}
    const p=follow(el,off?1:progress(el));el.dataset.scrollProgress=p.toFixed(3);
    // A completed card must release its transform-containing block for fixed menus.
    if(p>=1){old?.cancel();cards.set(el,null);continue;}
    const animation=old??el.animate(frames,{duration:560,fill:'both',easing:'cubic-bezier(.2,.8,.2,1)'});animation.id='surface';animation.pause();animation.currentTime=p*560;cards.set(el,animation);
   }
   for(const el of graphs){if(!el.isConnected){graphs.delete(el);continue;}if(initialGraphs.has(el)&&!scrolling&&!off)continue;
    const animations=finite(el),end=Math.max(0,...animations.map(a=>Number(a.effect?.getComputedTiming().endTime??0)));
    // Preserve progress already played on entry before scroll control takes over.
    const arrived=initialGraphs.has(el)&&end>0?Math.min(1,Math.max(0,...animations.map(a=>Number(a.currentTime??0)))/end):0;
    const p=follow(el,off?1:Math.max(progress(el),arrived));el.setAttribute('data-scroll-progress',p.toFixed(3));
    for(const animation of animations){if(off){animation.finish();continue;}animation.pause();animation.currentTime=p*end;}
   }
   if(settling)frame=requestAnimationFrame(tick);else lastTime=0;
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(tick);};
  const arrive=(el:Element,order:number)=>{if(reduced()||el.parentElement?.closest(surfaces))return;
   const animation=el.animate(frames,{duration:560,delay:Math.min(order*70,210),easing:'cubic-bezier(.2,.8,.2,1)'});animation.id='surface';playing.add(animation);animation.onfinish=animation.oncancel=()=>playing.delete(animation);
  };
  const observer=new IntersectionObserver(entries=>{let order=0;for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);arrive(entry.target,order++);}},{threshold:.08});
  const chartObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;chartObserver.unobserve(entry.target);graphs.add(entry.target);initialGraphs.add(entry.target);entry.target.setAttribute('data-scroll-reveal','chart');if(scrolling)schedule();for(const animation of finite(entry.target)){if(reduced())animation.finish();else{animation.currentTime=0;animation.play();}}}},{threshold:.12});
  const watchChart=(el:Element)=>{
   // Popup charts play on entry/tab change; scrolling the page must not finish them.
   if(el.closest('.insight-chapter-detail')||(el.matches('.discovery-wave-draw')&&el.closest('.insight-wave-immersive')))return;
   const target=el.matches('.habit-ribbon')?el.closest('.habit-ribbons-plot')??el:el.matches('.v2-30d-bars,.insight-wave-arrival')?el:el.closest('svg')??(el.parentElement?.matches(surfaces)?el:el.parentElement)??el;
   if(seenCharts.has(target))return;seenCharts.add(target);
   if(below(target)){graphs.add(target);target.setAttribute('data-scroll-reveal','chart');schedule();}
   else {const r=target.getBoundingClientRect();if(r.width&&r.height&&r.bottom>0){graphs.add(target);initialGraphs.add(target);target.setAttribute('data-scroll-reveal','chart');return;}for(const a of finite(target))if(!reduced())a.pause();chartObserver.observe(target);}
  };
  const watch=(el:Element)=>{
   const list=el.matches(surfaces)?[el,...el.querySelectorAll(surfaces)]:[...el.querySelectorAll(surfaces)];
   for(const node of list){if(seen.has(node))continue;seen.add(node);if(node.parentElement?.closest(surfaces))continue;
    if(below(node)){cards.set(node as HTMLElement,null);node.setAttribute('data-scroll-reveal','card');schedule();}else observer.observe(node);
   }
   if(el.matches(charts))watchChart(el);for(const chart of el.querySelectorAll(charts))watchChart(chart);
  };
  const cancelIfReduced=()=>{if(reduced())for(const a of playing)a.cancel();schedule();};
  const content=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node instanceof Element)watch(node);schedule();});
  const layout=new ResizeObserver(schedule);layout.observe(root);
  const settings=new MutationObserver(cancelIfReduced);watch(root);content.observe(root,{childList:true,subtree:true});settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  const onScroll=()=>{scrolling=true;schedule();};
  window.addEventListener('scroll',onScroll,true);window.addEventListener('resize',schedule);preference.addEventListener('change',cancelIfReduced);
  return()=>{cancelAnimationFrame(frame);layout.disconnect();content.disconnect();settings.disconnect();observer.disconnect();chartObserver.disconnect();window.removeEventListener('scroll',onScroll,true);window.removeEventListener('resize',schedule);preference.removeEventListener('change',cancelIfReduced);for(const a of playing)a.cancel();for(const a of cards.values())a?.cancel();for(const el of graphs)for(const a of finite(el))a.finish();};
 },[enabled]);
 return <span ref={marker} hidden aria-hidden="true"/>;
}
