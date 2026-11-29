"use client";
import {useState} from "react";
import {CircleHelp} from "lucide-react";
import GuestDialog from "./dialog";
import {useT} from "../settings/preferences";
export default function ContextHelp({active}:{active:string}){
 const [open,setOpen]=useState(false),t=useT();
 const copy=active==='projects'?t('Break a goal into small steps. See how progress becomes visible.','큰 목표를 작은 단계로 나눠 보세요. 기록이 쌓인 모습을 미리 볼 수 있어요.'):active==='calendar'?t('See actions together with your day.','오늘의 일정과 실천할 일을 함께 확인해 보세요.'):t('Small actions leave a pattern. Preview a month of habit and project records.','작은 행동이 쌓이면 패턴이 보여요. 습관과 프로젝트의 한 달 기록을 미리 만나 보세요.');
 const preview=()=>{const back=location.pathname+location.search;return `/guest?demo=1&tab=projects&section=insights&returnTo=${encodeURIComponent(back)}`;};
 return <><button type="button" className="v2-icon-link culio-help" aria-label={t('Help and examples','도움말과 예시')} onClick={()=>setOpen(true)}><CircleHelp size={20}/></button>{open&&<GuestDialog title={t('Discover your records','기록이 쌓이면')} onClose={()=>setOpen(false)}><p>{copy}</p><a className="v2-btn v2-btn-primary culio-wide" href={preview()}>{t('Preview a month','30일 기록 미리보기')}</a><a className="v2-btn v2-btn-ghost culio-wide" href="/projects?new=1">{t('Create a project','프로젝트 만들기')}</a></GuestDialog>}</>;
}
