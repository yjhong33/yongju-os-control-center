"use client";
import {useEffect,useRef,useState} from "react";
import {useT} from "../settings/preferences";
import {CalendarApiError,describeCalendarError,createCalendarHttpSource} from "@/lib/integrations/calendar.mjs";
import type {GoogleEvent} from "./calendar-view";
import {createPermission,type CalendarStatus} from "./create-permission";
import EventEditor from "./event-editor";
import {notify} from "../notice";

type Source=ReturnType<typeof createCalendarHttpSource>;
export default function HomeEventActions({event,mode,day,source,onSaved,onClose}:{event:GoogleEvent;mode:"edit"|"delete";day:string;source:Source;onSaved:()=>void;onClose:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null);
 const [status,setStatus]=useState<CalendarStatus|null>(null);
 const [phase,setPhase]=useState<"idle"|"saving"|"unknown"|"verifying">("idle");
 const [message,setMessage]=useState("");
 const [opId]=useState(()=>crypto.randomUUID());
 const [editLocked,setEditLocked]=useState(false);
 const locked=phase!=="idle"||editLocked;
 const cancel=useRef<HTMLButtonElement>(null);
 // Delete opens with Cancel focused (calendar contract §5-4), so Enter never deletes by accident.
 useEffect(()=>{const node=dialog.current;node?.showModal();if(mode==="delete")cancel.current?.focus();return()=>node?.close();},[mode]);
 useEffect(()=>{let alive=true;source.status().then((s:CalendarStatus)=>{if(alive)setStatus(s);},()=>{if(alive)setStatus({state:"error"});});return()=>{alive=false;};},[source]);
 const t=useT();
 const permission=createPermission(status,t);
 const reason=!event.organizerSelf?"Only events you organize can be changed here.":event.recurring?"Manage recurring events in Google Calendar.":event.otherAttendeeCount>0?"Manage events with guests in Google Calendar.":!permission.canEdit?permission.reason??"This connection can’t change events.":mode==="delete"&&status?.canDelete!==true?"This connection can’t delete events.":null;
 const finish=()=>{onSaved();notify(`Deleted “${event.title||"(No title)"}”${event.calendarId==="local"?"":" from Google Calendar"}.`);onClose();};
 const remove=async()=>{
  if(reason||locked)return;setPhase("saving");setMessage("");
  try{await source.remove(event.eventId,{opId,etag:event.etag,calendarId:event.calendarId??"primary"});finish();}
  catch(error){const code=error instanceof CalendarApiError?error.code:"request_failed";setPhase(code==="calendar_unknown"?"unknown":"idle");setMessage(code==="calendar_unknown"?"The deletion result isn’t known. Check the result before trying anything else.":code==="event_conflict"?"This event changed elsewhere. Close this window and refresh before deleting.":code==="event_gone"?"This event no longer exists. Close this window and refresh.":describeCalendarError(code));if(code==="event_conflict"||code==="event_gone")onSaved();}
 };
 const verify=async()=>{setPhase("verifying");try{const result=await source.verify(opId);if(result.state==="succeeded"){finish();return;}setMessage("Deletion is not confirmed. Check again shortly; no deletion was resent.");}catch{setMessage("Couldn’t check the result. No deletion was resent.");}setPhase("unknown");};
 return <dialog ref={dialog} className="v2-home-event-dialog" aria-label={mode==="edit"?"Edit event":"Delete event"} onCancel={e=>{e.preventDefault();if(!locked)onClose();}} data-no-swipe>
  {mode==="edit"?<EventEditor editor={{mode:"edit",date:day,event}} source={source} onLockChange={setEditLocked} onSaved={onSaved} onClose={onClose} permission={{canSave:!reason,reason,action:permission.action,canSelectCalendar:status?.canSelectCalendar}}/>:<div className="v2-weekly-form">
   <h2 className="v2-h2">Delete event?</h2><p className="v2-plain">{event.title||"(No title)"}</p><p className="v2-meta">This can’t be undone.</p>
   {reason&&<p role="status" className="v2-meta">{reason}</p>}
   {message&&<p role="alert" className="v2-alert v2-alert-danger">{message}</p>}
   <div className="v2-form-actions"><button type="button" className="v2-btn v2-btn-danger" disabled={!!reason||locked} onClick={()=>void remove()}>{phase==="saving"?"Deleting…":"Delete event"}</button>
   {(phase==="unknown"||phase==="verifying")&&<button type="button" className="v2-btn" disabled={phase==="verifying"} onClick={()=>void verify()}>Check result</button>}
   <button ref={cancel} type="button" className="v2-btn" disabled={locked} onClick={onClose}>Cancel</button></div>
  </div>}
 </dialog>;
}
