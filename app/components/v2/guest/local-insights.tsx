"use client";
import {useMemo} from "react";
import {guestInsightInput} from "@/lib/guest/model.mjs";
import ThirtyDaysInsightPanels from "../personal-os/thirty-days-insight-panels";
import type {ThirtyDayView} from "../personal-os/thirty-days-data";
import type {ExampleFocus} from "../personal-os/thirty-days-insight-panels";

/** Same charts as the account app; only the input is local. Never mount account/API loaders here. */
export default function LocalInsights({state,days,today,example=false,focus,previewTopic}:{state:Parameters<typeof guestInsightInput>[0];days:number;today:string;example?:boolean;focus?:ExampleFocus;previewTopic?:'trend'|'recovery'}) {
 const input=useMemo(()=>guestInsightInput(state,{days,today}),[state,days,today]);
 const view=useMemo<ThirtyDayView>(()=>({
  experiment:{id:"device-insights",title:"",startDate:input.experiment.startDate,endDate:input.experiment.endDate,dayNumber:days,totalDays:days},
  date:today,items:input.record.items.map((i:{itemId:string;label:string},sortOrder:number)=>({id:i.itemId,label:i.label,sortOrder,done:false})),
  summary:{cumulativeRate:0,longestStreak:0},weekly:{weekStart:today,kept:null},calendar:[],history:[],reflection:{body:"",updatedAt:null},
 }),[input,days,today]);
 return <ThirtyDaysInsightPanels key={days} view={view} today={today} record={input.record} local observedDays={input.observedDates.length} example={example} focus={focus} previewTopic={previewTopic}/>;
}
