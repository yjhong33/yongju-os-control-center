"use client";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "../ui";
import { usePrivateRead } from "../private-read";
import { gmailErrorText } from "./gmail-errors";
import { dateLocale } from "../../../../lib/ui-locale.mjs";

type Project={id:string;title:string;status:string;archivedAt?:string|null};
type Label={id:string;name:string;messagesTotal:number};
type Binding={labelId:string;labelName:string;projectId:string;category:string;active:boolean;version:number;historyState?:'unstarted'|'more_available'|'complete';scheduledSync?:{lastAttemptAt?:number|null;lastSuccessAt?:number|null;imported?:number;duplicates?:number;skipped?:number;failureCode?:string|null;warningCode?:string|null;pending?:boolean}|null};
type State={state:string;configured:boolean;scope:string;failure:string|null;lastReadAt:number|null;lastAttemptAt?:number|null;lastSuccessAt?:number|null;syncFailure?:string|null;syncInProgress?:boolean;source:string};
type LabelsRead={state:string;labels:Label[];source:string};
type BindingsRead={bindings:Binding[];state:string};
const CATEGORIES=[['lam_onboarding','LAM Onboarding'],['lam_study','LAM Research'],['patent','Patent commercialization'],['general_requests','Requests']];
const categoryName=(id:string)=>CATEGORIES.find(x=>x[0]===id)?.[1]??id;

export default function GmailSettings({projects}:{projects:Project[]}){
 const statusRead=usePrivateRead<State>('/api/gmail/status');
 const bindingsRead=usePrivateRead<BindingsRead>('/api/gmail/bindings');
 // Refetch labels when the server-side connection moves from disconnected to authorized.
 const labelsRead=usePrivateRead<LabelsRead>('/api/gmail/labels',statusRead.data?.state==='not_connected'?0:1);
 const state=statusRead.data,labels=labelsRead.data?.labels??[],bindings=bindingsRead.data?.bindings??[];
 const [labelId,setLabelId]=useState(''),[projectId,setProjectId]=useState(''),[category,setCategory]=useState('lam_onboarding'),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[message,setMessage]=useState<string|null>(null);
 const selectedLabel=labels.find(x=>x.id===labelId),existing=bindings.find(x=>x.labelId===labelId);
 const reconnectError=[state?.failure,state?.syncFailure].find(code=>['gmail_auth_expired','gmail_scope_insufficient','gmail_permission_error','gmail_account_mismatch','gmail_token_unreadable'].includes(code??''));
 const refresh=()=>window.dispatchEvent(new Event('yongju-private-refresh'));
 const save=async()=>{if(!selectedLabel||!projectId)return;setBusy(true);setError(null);setMessage(null);try{const r=await fetch(`/api/gmail/bindings/${encodeURIComponent(selectedLabel.id)}`,{method:'PUT',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,category,expectedVersion:existing?.version??null})});const b=await r.json() as {ok?:boolean;code?:string};if(!r.ok||!b.ok)throw Error(b.code??'gmail_unavailable');setMessage('Saved the Gmail label and project to your account. Automatic import hasn’t started.');refresh();}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};
 const syncRecent=async(learningOnly=false)=>{setBusy(true);setError(null);setMessage(null);try{const r=await fetch('/api/gmail/sync-recent',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(learningOnly?{learningOnly:true}:{})});const b=await r.json() as {ok?:boolean;code?:string;state?:string;imported?:number;duplicates?:number;skipped?:Array<unknown>;checkedLabels?:string[];attachmentErrors?:number;attachmentWarningCodes?:string[]};if(!r.ok||!b.ok)throw Error(b.code??'gmail_unavailable');const warning=b.attachmentWarningCodes?.length?` · attachment review: ${b.attachmentWarningCodes.map(gmailErrorText).join(', ')}`:'';setMessage(b.state==='throttled'?'Checked recently; waiting for the 5-minute interval.':b.state==='in_progress'?'Another tab is checking for new mail.':`This page: ${b.imported??0} new, ${b.duplicates??0} duplicates, ${b.skipped?.length??0} skipped. Checked ${b.checkedLabels?.length??0} labels.${warning}`);refresh();}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};
 const sync=async(binding:Binding)=>{setBusy(true);setError(null);setMessage(null);try{const r=await fetch('/api/gmail/sync-label',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({labelId:binding.labelId})});const b=await r.json() as {ok?:boolean;code?:string;state?:string;imported?:number;duplicates?:number;skipped?:Array<unknown>;moreAvailable?:boolean};if(!r.ok||!b.ok)throw Error(b.code??'gmail_unavailable');setMessage(b.state==='history_complete'?'All older pages of this label are checked.':`Older page: ${b.imported??0} new, ${b.duplicates??0} duplicates, ${b.skipped?.length??0} skipped${b.moreAvailable?' · more pages left':''}. This is separate from checking new mail.`);refresh();}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};
 const badge=state?.state==='connected'?['done','Read recently'] as const:state?.state==='cached'?['unverified','Earlier read'] as const:state?.state==='authorized_read_pending'?['unverified','Authorized'] as const:state?.state==='error'?['danger','Error'] as const:['neutral','Not connected'] as const;
 return <section className="v2-panel" aria-labelledby="gmail-projects-h"><div className="v2-settings-card-head"><h3 id="gmail-projects-h" className="v2-h2">Gmail · project mail</h3><StatusBadge tone={badge[0]}>{badge[1]}</StatusBadge></div>
  
  {state?.lastSuccessAt&&<p className="v2-meta" style={{margin:0}}>Last success {new Intl.DateTimeFormat(dateLocale(),{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(state.lastSuccessAt))}{state.syncInProgress?' · checking':''}{state.syncFailure?` · ${gmailErrorText(state.syncFailure)}`:''}</p>}
  {state?.configured&&['gmail.readonly','gmail.modify'].includes(state.scope)&&['connected','cached','authorized_read_pending'].includes(state.state)&&bindings.some(b=>b.active)&&<div className="v2-quick-row"><button type="button" className="v2-btn" disabled={busy} onClick={()=>void syncRecent()}>{busy?'Checking…':'Check new mail'}</button>{bindings.some(b=>b.active&&['Daily','Study'].includes(b.labelName))&&<button type="button" className="v2-btn" disabled={busy} onClick={()=>void syncRecent(true)}>{busy?'Checking…':'Check Daily/Study learning'}</button>}</div>}
  {(statusRead.error||bindingsRead.error||labelsRead.error)&&<p className="v2-meta" role="alert">Couldn’t read Gmail status or labels{labelsRead.error?` (HTTP ${labelsRead.error})`:''}. Saved connections are unchanged. <button type="button" className="v2-link-btn" onClick={refresh}>Check again</button></p>}
  {!state&&statusRead.loading&&<p role="status" className="v2-meta">Checking the Gmail connection…</p>}
  {!state?.configured&&<p className="v2-meta" style={{margin:0}}>Not available yet.</p>}
  {state?.configured&&state.state==='not_connected'&&<form action="/api/gmail/connect" method="get"><button type="submit" className="v2-btn v2-btn-primary">Connect Gmail (read-only)</button></form>}
  {/* Opt-in Gmail edit access (2026-11-12): only used to move a mail to Gmail's Trash from Attention (and undo it). */}
  {state?.configured&&['configured','connected','cached','authorized_read_pending'].includes(state.state)&&<div className="v2-set-row" data-on={state.scope==='gmail.modify'||undefined}>
    <span className="v2-set-row-icon" aria-hidden="true"><Trash2 size={20} /></span>
    <span className="v2-set-row-text"><span className="v2-set-row-title">Delete from Attention <span className="v2-set-pill">{state.scope==='gmail.modify'?'On':'Off'}</span></span>
      <span className="v2-set-row-detail">{state.scope==='gmail.modify'?'Delete moves a mail to Gmail’s Trash (undo right away, or restore in Gmail for 30 days). Nothing else in Gmail changes.':'Off: the app only reads Gmail. Turn on to move mail you delete in Attention to Gmail’s Trash.'}</span></span>
    <form action="/api/gmail/connect" method="get">{state.scope!=='gmail.modify'&&<><input type="hidden" name="access" value="modify" /><input type="hidden" name="returnTo" value="/settings" /></>}{state.scope==='gmail.modify'&&<input type="hidden" name="returnTo" value="/settings" />}
      <button type="submit" className={state.scope==='gmail.modify'?'v2-btn v2-btn-ghost':'v2-btn v2-btn-primary'}>{state.scope==='gmail.modify'?'Turn off':'Turn on'}</button></form>
  </div>}
  {state?.configured&&reconnectError&&<div role="alert" className="v2-alert v2-alert-danger"><p>{gmailErrorText(reconnectError)}</p><form action="/api/gmail/connect" method="get"><button type="submit" className="v2-btn v2-btn-primary">Reconnect Gmail (read-only)</button></form></div>}
  {labels.length>0&&<div className="v2-section"><label className="v2-field"><span>Gmail label</span><select value={labelId} onChange={e=>setLabelId(e.target.value)}><option value="">Choose a label</option>{labels.map(l=><option key={l.id} value={l.id}>{l.name} · {l.messagesTotal} {l.messagesTotal===1?"mail":"mails"}</option>)}</select></label>
   <label className="v2-field"><span>Project</span><select value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Choose a project</option>{projects.filter(p=>p.status==='active'&&!p.archivedAt).map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
   <label className="v2-field"><span>Category</span><select value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
   
   <button type="button" className="v2-btn" disabled={busy||!selectedLabel||!projectId} onClick={()=>void save()}>{busy?'Working…':existing?'Update link':'Save link'}</button>
  </div>}
  {!labelsRead.loading&&state?.state!=='not_connected'&&!labels.length&&!labelsRead.error&&<p className="v2-empty">No Gmail labels to choose.</p>}
  {bindings.filter(b=>b.active).length>0&&<div className="v2-list" aria-label="Saved Gmail links">{bindings.filter(b=>b.active).map(b=><div className="v2-row v2-row-stack" key={b.labelId}><span className="v2-row-main"><span className="v2-row-title">{b.labelName} → {projects.find(p=>p.id===b.projectId)?.title??'Project'}</span><span className="v2-meta">{categoryName(b.category)} · older mail {b.historyState==='complete'?'done':b.historyState==='more_available'?'more available':'not started'}</span>{b.scheduledSync&&<span className="v2-meta">Daily sync {b.scheduledSync.lastSuccessAt?new Intl.DateTimeFormat(dateLocale(),{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(b.scheduledSync.lastSuccessAt)):'not completed'} · {b.scheduledSync.imported??0} new{b.scheduledSync.pending?' · more queued':''}{b.scheduledSync.failureCode?` · ${gmailErrorText(b.scheduledSync.failureCode)}`:''}{b.scheduledSync.warningCode?` · attachment review: ${gmailErrorText(b.scheduledSync.warningCode)}`:''}</span>}</span><button type="button" className="v2-btn" disabled={busy||b.historyState==='complete'} onClick={()=>void sync(b)}>{b.historyState==='complete'?'Older mail done':'Fill in older mail'}</button></div>)}</div>}
  {message&&<p role="status" className="v2-meta">{message}</p>}{error&&<p className="v2-meta" role="alert" data-code={error}>{gmailErrorText(error)} What you typed and saved links are kept.</p>}
 </section>;
}
