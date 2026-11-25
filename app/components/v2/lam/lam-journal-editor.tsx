"use client";
import {useEffect,useMemo,useState} from 'react';
import {LamJournalForm,type EditableLamEntry} from '@/app/lam-journal/lam-journal-form';
import {createLamJournalSource} from '@/lib/integrations/lam-journal.mjs';
/** Fetch a real owner-scoped revision only when the user opens the existing journal editor. */
export default function LamJournalEditor({id,projectId}:{id:string;projectId?:string|null}){
 const source=useMemo(()=>createLamJournalSource(),[]),[open,setOpen]=useState(false),[attempt,setAttempt]=useState(0);
 const [read,setRead]=useState<{entry:EditableLamEntry|null;error:boolean}>({entry:null,error:false});
 useEffect(()=>{if(!open)return;let alive=true;source.get(id,projectId).then((data:{entry:EditableLamEntry})=>{if(alive)setRead({entry:data.entry,error:false});},()=>{if(alive)setRead({entry:null,error:true});});return()=>{alive=false;};},[source,id,projectId,open,attempt]);
 return <div className="v2-section" data-lam-editor={id}>
  <button type="button" className="v2-btn" aria-expanded={open} onClick={()=>{setRead({entry:null,error:false});setOpen(v=>!v);}}>{open?'Close record editor':'Edit study record'}</button>
  {open&&(read.entry?<LamJournalForm key={read.entry.version} entry={read.entry} projectId={projectId} defaultDate={read.entry.studyDate} onSaved={()=>setOpen(false)} onReload={()=>{setRead({entry:null,error:false});setAttempt(n=>n+1);}}/>:read.error?<p role="alert" className="v2-meta">Couldn’t load this study record. <button type="button" className="v2-link-btn" onClick={()=>{setRead({entry:null,error:false});setAttempt(n=>n+1);}}>Try again</button></p>:<p role="status" className="v2-meta">Loading study record…</p>)}
 </div>;
}
