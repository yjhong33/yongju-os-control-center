"use client";
import {useEffect,useState} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';

/** A presentation visit, independent of scroll. Cached route returns are new visits too. */
export default function useMotionVisit(){
 const path=usePathname(),search=useSearchParams();
 // These parameters persist local card/popup state; they do not start a new presentation visit.
 // Data-free shells can initially expose empty router params; the browser address is already authoritative.
 const params=new URLSearchParams(typeof window==='undefined'?search?.toString():window.location.search);params.delete('insight');params.delete('compare');
 const route=(typeof window==='undefined'?path:window.location.pathname)+'?'+params.toString();
 const [visit,setVisit]=useState(0);
 useEffect(()=>{
  const replay=()=>setVisit(n=>n+1),show=(e:PageTransitionEvent)=>{if(e.persisted)replay();};
  window.addEventListener('culio-motion-replay',replay);window.addEventListener('pageshow',show);
  return()=>{window.removeEventListener('culio-motion-replay',replay);window.removeEventListener('pageshow',show);};
 },[]);
 return route+'#'+visit;
}
