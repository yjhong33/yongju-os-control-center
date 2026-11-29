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
 const reason=!event.organizerSelf?t("Only events you organize can be changed here.","내가 만든 일정만 여기서 바꿀 수 있어요."):event.recurring?t("Manage recurring events in Google Calendar.","반복 일정은 Google 캘린더에서 바꿔 주세요."):event.otherAttendeeCount>0?t("Manage events with guests in Google Calendar.","참석자가 있는 일정은 Google 캘린더에서 바꿔 주세요."):!permission.canEdit?permission.reason??t("This connection can’t change events.","이 연결로는 일정을 바꿀 수 없어요."):mode==="delete"&&status?.canDelete!==true?t("This connection can’t delete events.","이 연결로는 일정을 삭제할 수 없어요."):null;
 const untitled=t("(No title)","(제목 없음)");
 const finish=()=>{onSaved();notify(t(`Deleted “${event.title||untitled}”${event.calendarId==="local"?"":" from Google Calendar"}.`,`“${event.title||untitled}” 일정을 삭제했어요.`));onClose();};
 const remove=async()=>{
  if(reason||locked)return;setPhase("saving");setMessage("");
  try{await source.remove(event.eventId,{opId,etag:event.etag,calendarId:event.calendarId??"primary"});finish();}
  catch(error){const code=error instanceof CalendarApiError?error.code:"request_failed";setPhase(code==="calendar_unknown"?"unknown":"idle");setMessage(code==="calendar_unknown"?t("The deletion result isn’t known. Check the result before trying anything else.","삭제됐는지 아직 몰라요. 다른 걸 하기 전에 결과를 확인해 주세요."):code==="event_conflict"?t("This event changed elsewhere. Close this window and refresh before deleting.","다른 곳에서 일정이 바뀌었어요. 창을 닫고 새로고침한 뒤 삭제해 주세요."):code==="event_gone"?t("This event no longer exists. Close this window and refresh.","이미 없는 일정이에요. 창을 닫고 새로고침해 주세요."):t(describeCalendarError(code),describeCalendarError(code,false)));if(code==="event_conflict"||code==="event_gone")onSaved();}
 };
 const verify=async()=>{setPhase("verifying");try{const result=await source.verify(opId);if(result.state==="succeeded"){finish();return;}setMessage(t("Deletion is not confirmed. Check again shortly; no deletion was resent.","아직 삭제가 확인되지 않았어요. 잠시 뒤 다시 확인해 주세요. 삭제를 다시 보내지는 않았어요."));}catch{setMessage(t("Couldn’t check the result. No deletion was resent.","결과를 확인하지 못했어요. 삭제를 다시 보내지는 않았어요."));}setPhase("unknown");};
 return <dialog ref={dialog} className="v2-home-event-dialog" aria-label={mode==="edit"?t("Edit event","일정 수정"):t("Delete event","일정 삭제")} onCancel={e=>{e.preventDefault();if(!locked)onClose();}} data-no-swipe>
  {mode==="edit"?<EventEditor editor={{mode:"edit",date:day,event}} source={source} onLockChange={setEditLocked} onSaved={onSaved} onClose={onClose} permission={{canSave:!reason,reason,action:permission.action,canSelectCalendar:status?.canSelectCalendar}}/>:<div className="v2-weekly-form">
   <h2 className="v2-h2">{t("Delete event?","일정을 삭제할까요?")}</h2><p className="v2-plain">{event.title||untitled}</p><p className="v2-meta">{t("This can’t be undone.","되돌릴 수 없어요.")}</p>
   {reason&&<p role="status" className="v2-meta">{reason}</p>}
   {message&&<p role="alert" className="v2-alert v2-alert-danger">{message}</p>}
   <div className="v2-form-actions"><button type="button" className="v2-btn v2-btn-danger" disabled={!!reason||locked} onClick={()=>void remove()}>{phase==="saving"?t("Deleting…","삭제 중…"):t("Delete event","삭제")}</button>
   {(phase==="unknown"||phase==="verifying")&&<button type="button" className="v2-btn" disabled={phase==="verifying"} onClick={()=>void verify()}>{t("Check result","결과 확인")}</button>}
   <button ref={cancel} type="button" className="v2-btn" disabled={locked} onClick={onClose}>{t("Cancel","취소")}</button></div>
  </div>}
 </dialog>;
}
