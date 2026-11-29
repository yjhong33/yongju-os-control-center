"use client";
import {useEffect,useId,useRef,type ReactNode} from "react";
import {X} from "lucide-react";
import {useT} from "../settings/preferences";
export default function GuestDialog({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),close=useRef(onClose),id=useId(),t=useT();
 useEffect(()=>{close.current=onClose;},[onClose]);
 useEffect(()=>{const d=ref.current;d?.showModal();const href=location.href;history.pushState({...history.state,culioDialog:true},"",href);const pop=(event:PopStateEvent)=>{if(location.href===href)event.stopImmediatePropagation();close.current();};window.addEventListener('popstate',pop,true);return()=>{window.removeEventListener('popstate',pop,true);d?.close();};},[]);
 const dismiss=()=>{if(history.state?.culioDialog)history.back();else onClose();};
 return <dialog className="culio-dialog v2-root" ref={ref} aria-labelledby={id} onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget)dismiss();}}><header><h2 id={id}>{title}</h2><button type="button" className="culio-icon" aria-label={t('Close','닫기')} onClick={dismiss}><X size={20}/></button></header><div className="culio-dialog-body">{children}</div></dialog>;
}
