"use client";
import LifeView from "./life-view";
import AppShell from "@/app/components/v2/app-shell";
import {usePrivateRead,PrivateReadState} from "@/app/components/v2/private-read";
export type LifeData={domains:Array<{id:string;name:string;archivedAt:string|null}>;goals:Array<{id:string;domainId:string|null;title:string;description:string|null;targetDate:string|null;status:string;updatedAt:string;archivedAt:string|null;provenance:string}>;projects:Array<{id:string;goalId:string|null;title:string;description:string|null;status:string;targetDate:string|null;updatedAt:string;archivedAt:string|null;provenance:string}>;journal:Array<{id:string;occurredAt:string;title:string;body:string;goalId:string|null;projectId:string|null;sourceType:string;createdAt:string;provenance:string}>};
type Data={life:LifeData;lamEntries:Array<{id:string;studyDate:string;topic:string;answer:string;keyMistake:string|null;hardestPart:string|null;createdAt:string;provenance:string}>};
export default function LifeScreen(){
 const read=usePrivateRead<Data>("/api/life?view=life");
 if(!read.data)return <AppShell active="projects"><PrivateReadState read={read}/></AppShell>;
 return <><PrivateReadState read={read}/><LifeView data={read.data.life} lamEntries={read.data.lamEntries}/></>;
}
