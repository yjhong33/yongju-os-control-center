"use client";
import {createContext,useContext,useState,type ReactNode,type Dispatch,type SetStateAction} from "react";
import {HOME_ARC,HOME_ARC_PATH,gaugeTicks} from "@/lib/ui/gauge-arc.mjs";
import {useT} from "../settings/preferences";
const TICKS=gaugeTicks(HOME_ARC);
export type HomeMomentumData={done:number;total:number;title:string;href:string};
const Context=createContext<{value:HomeMomentumData|null;set:Dispatch<SetStateAction<HomeMomentumData|null>>}|null>(null);
export function HomeMomentumProvider({children}:{children:ReactNode}) {
 const [value,set]=useState<HomeMomentumData|null>(null);
 return <Context.Provider value={{value,set}}>{children}</Context.Provider>;
}
export const useHomeMomentum=()=>useContext(Context);
/** Uses the same live list as Home; no separate read or invented readiness score. */
export default function HomeMomentum(){
 const t=useT(),state=useHomeMomentum(),data=state?.value;
 const rate=data&&data.total>0?Math.round(data.done/data.total*100):null;
 return <a className="home-momentum" href={data?.href??"/projects"} aria-label={rate===null?t("Today's habits","오늘의 실천"):t(`${data!.title}, ${data!.done} of ${data!.total} complete, ${rate}%`,`${data!.title}, ${data!.total}개 중 ${data!.done}개 완료, ${rate}%`)}>
  <svg viewBox="0 0 320 150" aria-hidden="true"><path className="hm-track" d={HOME_ARC_PATH} pathLength="100"/><path className="hm-fill" d={HOME_ARC_PATH} pathLength="100" style={{strokeDasharray:`${rate??0} 100`}}/>{TICKS.map(tick=><circle key={tick.value} className="hm-tick" data-scale={tick.value} cx={tick.x} cy={tick.y} r="1.8"/>)}<text x="17" y="149">0</text><text x="286" y="149">100</text></svg>
  <span className="hm-value v2-num">{rate===null?"—":rate}<small>{rate===null?"":"%"}</small></span>
  <span className="hm-label">{t("Today's habits","오늘의 실천")}</span>
  <span className="hm-context">{data?.title??t("One step at a time","하나씩, 나의 속도로")}</span>
 </a>;
}
