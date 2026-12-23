"use client";
import useMotionVisit from "./use-motion-visit";
import {useEffect,useRef} from 'react';
const surfaces='.pf-round-card,.pf-card,.ii-tip,.insight-teaser,.v2-project-card,.v2-pj-card,.v2-home-todo-card,.v2-today-card,.v2-panel,.v2-30d-panel,.ii-continuity,.ii-card,.record-discovery';
const charts='.streak-continuation-chart,.insight-pause-bars,.insight-teaser-radar,.pattern-record-plot,.pf-round-meter,.ii-curve-draw,.insight-wave-arrival,.ii-ring-fill,.discovery-wave-draw,.habit-ribbon,.hm-fill,.v2-30d-bars,.discovery-progress,.insight-teaser-arc path + path,.v2-30d-home-progress,.v2-goal-cells,.ii-finish-bar';
/** Cross the lower arrival line once, then let time carry the animation to its settled state. */
export default function SurfaceMotion({enabled=true}:{enabled?:boolean}){
 const visit=useMotionVisit();
 const marker=useRef<HTMLSpanElement>(null);
 useEffect(()=>{
  const root=marker.current?.closest('.v2-root');if(!root||!enabled||!('IntersectionObserver' in window))return;
  const media=matchMedia('(prefers-reduced-motion: reduce)'),reduced=()=>media.matches||document.documentElement.dataset.motion==='reduce';
  let disposed=false;
  const seen=new WeakSet<Element>(),seenCharts=new WeakSet<Element>(),started=new WeakSet<Element>(),graphs=new Set<Element>(),playing=new Set<Animation>();
  // Card arrivals (id 'surface') are never a chart's to pause or restart (2026-12-04: a 30 Days card froze half-faded on Projects).
  const finite=(el:Element)=>el.getAnimations({subtree:true}).filter(a=>a.id!=='surface'&&a.effect?.getComputedTiming().iterations!==Infinity);
  const startChart=(el:Element)=>{if(started.has(el))return;started.add(el);const animations=finite(el);el.setAttribute('data-motion-state',reduced()?'done':'playing');
   const now=document.timeline.currentTime;
   for(const a of animations){if(reduced())a.finish();else{a.currentTime=0;a.play();if(now!==null)a.startTime=now;}}
   el.dispatchEvent(new Event('culio-chart-start',{bubbles:true}));
   Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(!disposed&&el.isConnected)el.setAttribute('data-motion-state','done');});
  };
  const chartObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){chartObserver.unobserve(e.target);startChart(e.target);}},{rootMargin:`0px 0px -${Math.round(innerHeight*.16)}px 0px`,threshold:0});
  const surfaceObserver=new IntersectionObserver(entries=>{let order=0;for(const e of entries){if(!e.isIntersecting)continue;surfaceObserver.unobserve(e.target);if(reduced())continue;
   const a=e.target.animate([{opacity:.65,translate:'0 14px'},{opacity:1,translate:'0 0'}],{duration:760,delay:Math.min(order++*65,195),easing:'cubic-bezier(.22,.7,.3,1)'});a.id='surface';playing.add(a);a.onfinish=a.oncancel=()=>playing.delete(a);
  }},{rootMargin:`0px 0px -${Math.round(innerHeight*.12)}px 0px`,threshold:0});
  const watchChart=(el:Element)=>{if(el.closest('.pattern-record-plot')&&!el.matches('.pattern-record-plot'))return;if(el.closest('.insight-chapter-detail')||(el.matches('.discovery-wave-draw')&&el.closest('.insight-wave-immersive')))return;
   const target=el.matches('.pattern-record-plot')?el:el.matches('.insight-wave-arrival')?el.closest('.insight-wave-immersive')??el:el.matches('.habit-ribbon')?el.closest('.habit-ribbons-plot')??el:el.matches('.v2-30d-bars,.insight-wave-arrival,.ii-finish-bar,.pf-round-meter')?el:el.closest('svg')??(el.parentElement?.matches(surfaces)?el:el.parentElement)??el;
   if(seenCharts.has(target))return;seenCharts.add(target);graphs.add(target);target.setAttribute('data-scroll-reveal','chart');target.setAttribute('data-motion-state','waiting');
   if(reduced()){startChart(target);return;}for(const a of finite(target)){a.pause();a.currentTime=0;}chartObserver.observe(target);
  };
  const watch=(el:Element)=>{for(const node of [el,...el.querySelectorAll(surfaces)]){if(!node.matches(surfaces)||seen.has(node)||node.closest("[data-motion-skip]"))continue;seen.add(node);if(!node.parentElement?.closest(surfaces))surfaceObserver.observe(node);}
   if(el.matches(charts))watchChart(el);for(const node of el.querySelectorAll(charts))watchChart(node);
  };
  const reduce=()=>{if(!reduced())return;for(const a of playing)a.cancel();for(const el of graphs){chartObserver.unobserve(el);started.add(el);for(const a of finite(el))a.finish();el.setAttribute('data-motion-state','done');}};
  const content=new MutationObserver(records=>{for(const r of records){for(const node of r.addedNodes)if(node instanceof Element)watch(node);for(const node of r.removedNodes)if(node instanceof Element){surfaceObserver.unobserve(node);for(const child of node.querySelectorAll(surfaces))surfaceObserver.unobserve(child);}}for(const graph of graphs)if(!graph.isConnected){chartObserver.unobserve(graph);graphs.delete(graph);}});
  const settings=new MutationObserver(reduce);watch(root);content.observe(root,{subtree:true,childList:true});settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});media.addEventListener('change',reduce);
  return()=>{disposed=true;content.disconnect();settings.disconnect();surfaceObserver.disconnect();chartObserver.disconnect();media.removeEventListener('change',reduce);for(const a of playing)a.cancel();for(const el of graphs)for(const a of finite(el))a.finish();};
 },[enabled,visit]);
 return <span ref={marker} hidden aria-hidden="true"/>;
}
