"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { prepareNavigation } from "./navigation-intent";
import { primaryNeighbor } from "./primary-neighbor";

let navigationSerial=0;

/** Unclaimed screen space shares the dock's primary-tab order; local gestures always own their surfaces. */
export default function SurfaceNavigation({hrefs,index,enabled=true,local=false}:{hrefs:string[];index:number;enabled?:boolean;local?:boolean}) {
 const marker=useRef<HTMLSpanElement>(null),router=useRouter(),key=hrefs.join("\n");
 useEffect(()=>{
  const root=marker.current?.closest<HTMLElement>('.v2-root');if(!root||!enabled||index<0)return;
  const links=key.split("\n");
  let gesture:{x:number;y:number;t:number;lock:'x'|'y'|null;prepared?:string}|null=null;
  const reserved=(target:Element)=>{
   if(document.documentElement.dataset.keyboard==='open')return true;
   if(target.closest('a,button,input,textarea,select,label,summary,[contenteditable=true],[role=button],[role=slider],[role=switch],[role=tab],[draggable=true],[data-no-swipe],[data-swipe],[data-drag-id],.v2-tabs,.v2-cal-month,.v2-cal-week,.v2-cal-day,.v2-30d-calendar-grid'))return true;
   for(let el:Element|null=target;el&&el!==root;el=el.parentElement){const c=getComputedStyle(el);if(/auto|scroll/.test(c.overflowX)&&el.scrollWidth>el.clientWidth+1)return true;}
   return Boolean(document.querySelector('dialog[open],[role=dialog][aria-modal=true],[role=menu]'))||Boolean(window.getSelection()?.toString());
  };
  const start=(event:TouchEvent)=>{
   gesture=null;if(event.touches.length!==1||!(event.target instanceof Element)||reserved(event.target))return;
   const p=event.touches[0];if(p.clientX<24||p.clientX>innerWidth-24)return;
   gesture={x:p.clientX,y:p.clientY,t:Date.now(),lock:null};
  };
  const move=(event:TouchEvent)=>{
   if(!gesture||event.touches.length!==1){gesture=null;return;}
   const p=event.touches[0],dx=p.clientX-gesture.x,dy=p.clientY-gesture.y;
   if(!gesture.lock&&(Math.abs(dx)>12||Math.abs(dy)>12))gesture.lock=Math.abs(dx)>1.6*Math.abs(dy)?'x':'y';
   if(gesture.lock!=='x')return;const next=primaryNeighbor(links,index,dx<0?1:-1,root);if(!next)return;
   if(event.cancelable)event.preventDefault();
   if(gesture.prepared!==next){gesture.prepared=next;router.prefetch(next);if(!local)prepareNavigation(next);}
  };
  const end=(event:TouchEvent)=>{
   const g=gesture;gesture=null;if(!g||g.lock!=='x'||event.changedTouches.length!==1||window.getSelection()?.toString())return;
   const p=event.changedTouches[0],dx=p.clientX-g.x,dy=p.clientY-g.y,dt=Math.max(1,Date.now()-g.t),next=primaryNeighbor(links,index,dx<0?1:-1,root),dir=dx<0?1:-1;
   if(!next||dt>900||Math.abs(dx)<2*Math.abs(dy)||!(Math.abs(dx)>=56||(Math.abs(dx)>=28&&Math.abs(dx)/dt>.45)))return;
   if(event.cancelable)event.preventDefault();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.motion!=='reduce'){document.documentElement.dataset.culioDirection=dir>0?'next':'prev';const serial=++navigationSerial;setTimeout(()=>{if(serial===navigationSerial)delete document.documentElement.dataset.culioDirection;},450);}
   if(local)window.location.assign(next);else router.push(next);
  };
  const cancel=()=>{gesture=null;};
  root.addEventListener('touchstart',start,{passive:true});root.addEventListener('touchmove',move,{passive:false});root.addEventListener('touchend',end,{passive:false});root.addEventListener('touchcancel',cancel,{passive:true});
  return()=>{root.removeEventListener('touchstart',start);root.removeEventListener('touchmove',move);root.removeEventListener('touchend',end);root.removeEventListener('touchcancel',cancel);};
 },[key,index,enabled,local,router]);
 return <span hidden aria-hidden="true" ref={marker}/>;
}
