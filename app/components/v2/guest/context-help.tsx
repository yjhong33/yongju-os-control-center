"use client";
import {useState} from "react";
import {CircleHelp} from "lucide-react";
import GuestDialog from "./dialog";
import {useT} from "../settings/preferences";
export default function ContextHelp({active}:{active:string}){
 const [open,setOpen]=useState(false),t=useT();
 const copy=active==='projects'?t('Break a goal into small steps, or add a daily habit.','큰 목표를 작은 단계로 나누거나 매일의 습관을 추가해 보세요.'):active==='calendar'?t('See actions together with your day.','오늘의 일정과 실천할 일을 함께 확인해 보세요.'):t('Record one small action today.','오늘의 작은 행동 하나를 남겨 보세요.');
 return <><button type="button" className="v2-icon-link culio-help" aria-label={t('Help','도움말')} onClick={()=>setOpen(true)}><CircleHelp size={20}/></button>{open&&<GuestDialog title={t('Help','도움말')} onClose={()=>setOpen(false)}><p>{copy}</p><a className="v2-btn v2-btn-primary culio-wide" href="/projects?new=1">{t('Create a project','프로젝트 만들기')}</a></GuestDialog>}</>;
}
