"use client";
import {useEffect,useState} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';

/** A presentation visit, independent of scroll. Cached route returns are new visits too. */
export default function useMotionVisit(){
 const path=usePathname(),search=useSearchParams();
 const params=new URLSearchParams(search?.toString());params.delete('insight');
 const route=path+'?'+params.toString();
 const [visit,setVisit]=useState(0);
 useEffect(()=>{
  const replay=()=>setVisit(n=>n+1),show=(e:PageTransitionEvent)=>{if(e.persisted)replay();};
  window.addEventListener('culio-motion-replay',replay);window.addEventListener('pageshow',show);
  return()=>{window.removeEventListener('culio-motion-replay',replay);window.removeEventListener('pageshow',show);};
 },[]);
 return route+'#'+visit;
}
