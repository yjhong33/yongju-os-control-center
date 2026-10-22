"use client";
import LaunchScreen from "./components/v2/launch-screen";
import HomeView from "./home-view";
import AppShell from "./components/v2/app-shell";
import { usePrivateRead, PrivateReadState } from "./components/v2/private-read";
export type HomeData = {
 life: { executionAvailable?: boolean; domains:Array<{id:string;name:string;archivedAt:string|null}>; goals:Array<{id:string;title:string;targetDate:string|null;status:string;provenance:string}>; projects:Array<{id:string;title:string;goalId:string|null;status:string;archivedAt:string|null;provenance:string;nextAction?:string|null;plannedOn?:string|null;execution?:{openCount:number;doneCount:number;blockedCount:number;overdueCount:number;nextStepTitle:string|null;nextStepDueOn:string|null;lastActivityAt:string|null}}>; journal:Array<{id:string;occurredAt:string;title:string;body:string;provenance:string;createdAt?:string}> };
 lamEntries:Array<{id:string;topic:string;studyDate:string;dayNumber:number|null;reviewDate:string|null;createdAt:string;provenance:string}>;
};
export type LibraryItem = {id:string;kind:string;title:string;receivedOn:string;arrivalAt?:number|string|null;readAt:string|null;provenance:string;sourceService?:string|null;sourceRef?:string|null;snippet?:string|null};
type LibraryData = {items:LibraryItem[]};
export default function HomeScreen({refreshKey}:{refreshKey:number}) {
 const life = usePrivateRead<HomeData>("/api/life?view=home", refreshKey);
 const library = usePrivateRead<LibraryData>("/api/library", refreshKey);
 if ((!life.data && life.loading) || (!library.data && library.loading)) return <LaunchScreen />;
 if (!life.data || !library.data) return <AppShell active="home"><PrivateReadState read={life} /><PrivateReadState read={library} /></AppShell>;
 return <><PrivateReadState read={life} /><PrivateReadState read={library} /><HomeView life={life.data.life} lamEntries={life.data.lamEntries} library={library.data.items} /></>;
}
