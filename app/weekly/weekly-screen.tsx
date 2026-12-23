"use client";
import {useSearchParams} from "next/navigation";
import {resolveWeek,weekStartOf} from "@/lib/integrations/weekly-concept.mjs";
import AppShell from "@/app/components/v2/app-shell";
import WeeklyLive from "@/app/components/v2/weekly/weekly-live";
import WeeklyHistory from "@/app/components/v2/weekly/weekly-history";
export default function WeeklyScreen(){
 const query=useSearchParams();
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 // Vinext's static-shell navigation can expose a stale/empty hook value on a
 // direct query URL. This screen is client-only, so the browser URL is safe as
 // the fallback while preserving useSearchParams for internal navigation.
 const weekParam=(typeof window!=="undefined"?new URLSearchParams(window.location.search):query).get("week");
 const week=resolveWeek(weekParam,today);
 const edit=(typeof window!=="undefined"?new URLSearchParams(window.location.search):query).get("edit")==="1";
 return <AppShell active="home" maxWidth={900} back={{ label: "Home", href: "/" }}>{edit?<WeeklyLive key={week} weekStart={week} thisWeek={weekStartOf(today)}/>:<WeeklyHistory selectedWeek={week} thisWeek={weekStartOf(today)}/>}</AppShell>;
}
