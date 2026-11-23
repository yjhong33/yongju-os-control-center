"use client";
import {useSearchParams} from "next/navigation";
import {resolveWeek,weekStartOf} from "@/lib/integrations/weekly-concept.mjs";
import AppShell from "@/app/components/v2/app-shell";
import WeeklyLive from "@/app/components/v2/weekly/weekly-live";
import {usePrivateRead,PrivateReadState} from "@/app/components/v2/private-read";
export default function WeeklyScreen(){
 const query=useSearchParams();
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 // Vinext's static-shell navigation can expose a stale/empty hook value on a
 // direct query URL. This screen is client-only, so the browser URL is safe as
 // the fallback while preserving useSearchParams for internal navigation.
 const weekParam=query.get("week")??(typeof window!=="undefined"?new URLSearchParams(window.location.search).get("week"):null);
 const week=resolveWeek(weekParam,today);
 const read=usePrivateRead<{items:Array<{id:string;title:string;status:string}>}>("/api/projects");
 return <AppShell active="home" maxWidth={900} back={{ label: "Home", href: "/" }}>{read.data?
  <WeeklyLive key={week} weekStart={week} thisWeek={weekStartOf(today)} projects={read.data.items.filter(p=>p.status!=="completed")}/>:
  <PrivateReadState read={read}/>}</AppShell>;
}
