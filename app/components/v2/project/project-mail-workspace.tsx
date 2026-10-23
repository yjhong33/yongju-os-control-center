"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Paperclip, Search } from "lucide-react";
import { usePrivateRead } from "../private-read";
import { gmailErrorText } from "../settings/gmail-errors";
import Disclosure from "../disclosure";
import { keepDots } from "../text";
import ProjectMailLabels from "./project-mail-labels";
import MailThread, { CATEGORY_LABEL, Direction, person, shortWhen, type Mail, type Thread } from "./mail-thread";

type Action={id:string;messageId:string;actionKey:string;createdBy?:string;receivedAt?:number;relatedActionId?:string|null;title:string;evidenceExcerpt:string;dueOn:string|null;dueState:string;dueEvidence:string|null;state:string;projectStepId:string|null;version:number;subject:string;originalUrl:string};
type Step={id:string;status:string;archivedAt:string|null;version:string};
const MAIL_PARAM="mail";
const scrollKey=(projectId:string)=>`yj-mail-list-scroll:${projectId}`;
const readMailParam=()=>typeof window==="undefined"?null:new URL(window.location.href).searchParams.get(MAIL_PARAM);

/** Conversations from stored messages: grouped by Gmail threadId (never by subject), newest conversation first. */
function toThreads(items:Mail[]):Thread[]{
 const map=new Map<string,Mail[]>();
 for(const m of items)map.set(m.threadId,[...(map.get(m.threadId)??[]),m]);
 return [...map.entries()].map(([id,list])=>{const messages=[...list].sort((a,b)=>a.receivedAt-b.receivedAt||a.messageId.localeCompare(b.messageId));const last=messages[messages.length-1];
  return {id,subject:last.subject,latestAt:last.receivedAt,messages,hasAttachment:messages.some(m=>Boolean(m.hasAttachment))};}).sort((a,b)=>b.latestAt-a.latestAt);
}

/**
 * 메일 자료함 (UX-09). Default: a compact conversation list — subject first, then (when the API provides them) sender and
 * sent/received, the date, how many mails the conversation has and whether it has attachments. Search filters by subject
 * (the only text the list API returns). A conversation opens as its own view (?mail=<threadId>), so the phone's back returns
 * to the list at the same scroll position. Requests found in a mail still become 할 일 candidates through the existing
 * /api/project-mail-actions flow, unchanged.
 */
export default function ProjectMailWorkspace({projectId,module=null,title:heading="Mail Library",refreshKey}:{projectId:string;module?:string|null;title?:string;refreshKey?:number}){
 const statusRead=usePrivateRead<{state:string}>('/api/gmail/status'),messagesRead=usePrivateRead<{items:Mail[];nextBefore:string|null}>(`/api/gmail/project-messages?projectId=${encodeURIComponent(projectId)}`),actionsRead=usePrivateRead<{items:Action[]}>(`/api/project-mail-actions?projectId=${encodeURIComponent(projectId)}`,refreshKey);
 // Accepted requests live on as project steps; the 할 일 tab can change them, so their shown state follows the step.
 const stepsRead=usePrivateRead<{items:Step[]}>(`/api/projects/${encodeURIComponent(projectId)}/steps`,refreshKey),steps=stepsRead.data?.items??[];
 const [olderItems,setOlderItems]=useState<Mail[]>([]),[cursor,setCursor]=useState<string|null|undefined>(undefined),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 const [composeFor,setComposeFor]=useState<string|null>(null),[title,setTitle]=useState(''),[evidence,setEvidence]=useState(''),[due,setDue]=useState(''),[dueEvidence,setDueEvidence]=useState(''),[dueCertainty,setDueCertainty]=useState('none'),[actionKey,setActionKey]=useState(()=>crypto.randomUUID());
 const [editingId,setEditingId]=useState<string|null>(null),[editTitle,setEditTitle]=useState(''),[editEvidence,setEditEvidence]=useState(''),[editDue,setEditDue]=useState(''),[editDueEvidence,setEditDueEvidence]=useState('');
 const [query,setQuery]=useState(''),[withFiles,setWithFiles]=useState(false);
 const [threadId,setThreadId]=useState<string|null>(()=>readMailParam());
 const pushed=useRef(false),top=useRef<HTMLElement>(null);
 const baseItems=messagesRead.data?.items,items=useMemo(()=>[...(baseItems??[]),...olderItems.filter(item=>!(baseItems??[]).some(base=>base.messageId===item.messageId))],[baseItems,olderItems]),actions=actionsRead.data?.items??[],state=statusRead.data?.state??'loading',nextBefore=cursor===undefined?messagesRead.data?.nextBefore??null:cursor;
 const threads=useMemo(()=>toThreads(items),[items]);
 const q=query.trim().toLowerCase();
 const shown=threads.filter(t=>(!withFiles||t.hasAttachment)&&(!q||t.messages.some(m=>m.subject.toLowerCase().includes(q)||(person(m.from)??'').toLowerCase().includes(q))));
 const thread=threadId?threads.find(t=>t.id===threadId)??null:null;

 // Back/forward: the URL decides list vs conversation; returning to the list restores where it was.
 useEffect(()=>{const sync=()=>{const next=readMailParam();setThreadId(next);if(!next)requestAnimationFrame(()=>{try{const y=Number(sessionStorage.getItem(scrollKey(projectId)));if(Number.isFinite(y))window.scrollTo({top:y});}catch{/* ignore */}});};
  window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync);},[projectId]);
 const openThread=(id:string)=>{try{sessionStorage.setItem(scrollKey(projectId),String(window.scrollY));}catch{/* ignore */}
  const url=new URL(window.location.href);url.searchParams.set(MAIL_PARAM,id);window.history.pushState(window.history.state,'',url);pushed.current=true;setThreadId(id);
  requestAnimationFrame(()=>{const el=top.current;if(el&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});});};
 const closeThread=()=>{if(pushed.current){pushed.current=false;window.history.back();return;}
  const url=new URL(window.location.href);url.searchParams.delete(MAIL_PARAM);window.history.replaceState(window.history.state,'',url);setThreadId(null);};

 const refresh=async(older?:string)=>{if(!older){setOlderItems([]);setCursor(undefined);window.dispatchEvent(new Event('yongju-private-refresh'));return;}setBusy(true);try{const r=await fetch(`/api/gmail/project-messages?projectId=${encodeURIComponent(projectId)}&before=${encodeURIComponent(older)}`,{cache:'no-store',credentials:'same-origin'}),d=await r.json() as {items?:Mail[];nextBefore?:string|null;code?:string};if(!r.ok)throw Error(d.code??'gmail_unavailable');setOlderItems(current=>[...current,...(d.items??[]).filter(item=>!current.some(existing=>existing.messageId===item.messageId))]);setCursor(d.nextBefore??null);setError(null);}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};
 const createAction=async()=>{if(!composeFor||!title.trim()||!evidence.trim())return;setBusy(true);setError(null);try{const action={actionKey,title:title.trim(),evidenceExcerpt:evidence.trim(),dueState:dueCertainty,...(dueCertainty==='confirmed'?{dueOn:due,dueEvidence}:dueCertainty==='uncertain'&&dueEvidence?{dueEvidence}:{})};const r=await fetch('/api/project-mail-actions',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,messageId:composeFor,actions:[action]})});const d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'storage_unavailable');setTitle('');setEvidence('');setDue('');setDueEvidence('');setDueCertainty('none');setActionKey(crypto.randomUUID());await refresh();}catch(e){setError(e instanceof Error?e.message:'storage_unavailable');}finally{setBusy(false);}};
 const beginEdit=(a:Action)=>{setEditingId(a.id);setEditTitle(a.title);setEditEvidence(a.evidenceExcerpt);setEditDue(a.dueOn??'');setEditDueEvidence(a.dueEvidence??'');};
 const saveEdit=async(a:Action)=>{setBusy(true);setError(null);try{const certainty=editDue?'confirmed':editDueEvidence?'uncertain':'none';const r=await fetch(`/api/project-mail-actions/${encodeURIComponent(a.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:a.version,state:'candidate',title:editTitle,evidenceExcerpt:editEvidence,dueState:certainty,...(certainty==='confirmed'?{dueOn:editDue,dueEvidence:editDueEvidence}:certainty==='uncertain'?{dueEvidence:editDueEvidence}:{})})}),d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'version_conflict');setEditingId(null);await refresh();}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 const transition=async(a:Action,next:string)=>{setBusy(true);setError(null);try{const r=await fetch(`/api/project-mail-actions/${encodeURIComponent(a.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:a.version,state:next,...(next==='open'?{confirmed:true}:{})})});const d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'version_conflict');await refresh();window.dispatchEvent(new Event('yongju-private-refresh'));}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 const restoreStep=async(step:Step)=>{setBusy(true);setError(null);try{const r=await fetch(`/api/projects/${encodeURIComponent(projectId)}/steps/${encodeURIComponent(step.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedUpdatedAt:step.version,archived:false})});const d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'version_conflict');await refresh();}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 const importAttachment=async(messageId:string,attachmentId:string,reload:()=>void)=>{setBusy(true);setError(null);try{const r=await fetch(`/api/gmail/project-messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}/import`,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}),d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'gmail_unavailable');reload();}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};

 // In a conversation, only the requests taken from its mails; in the list, all of them.
 const shownActions=thread?actions.filter(a=>thread.messages.some(m=>m.messageId===a.messageId)):actions;
 const pending=shownActions.filter(a=>a.state==='candidate').length;
 const failed=error||statusRead.error||messagesRead.error&&messagesRead.error!==409||actionsRead.error;
 return <section ref={top} className="v2-section v2-mail" aria-labelledby="project-mail-h">
  <div className="v2-home-sec-head"><h2 id="project-mail-h" className="v2-section-label">{heading}</h2>{threads.length>0&&<span className="v2-meta v2-num">{threads.length} conversations · {items.length} mails</span>}</div>
  {failed&&<p role="alert" className="v2-meta" data-code={error??statusRead.error??actionsRead.error??messagesRead.error??undefined}>{error?gmailErrorText(error):'Couldn’t load mail.'} What you typed is kept.</p>}
  {thread ? <MailThread key={thread.id} thread={thread} onBack={closeThread}
    renderAttachments={(m,detail,reload)=><ul className="v2-mail-files" aria-label="Attachments">{detail.attachments.map(a=><li key={a.id} className="v2-mail-file"><Paperclip size={15} aria-hidden="true" /><span className="v2-row-main"><span className="v2-break-any">{a.filename}</span><span className="v2-meta v2-num">{Math.ceil(a.byteSize/1024)} KB</span></span>{a.importedAt?<a className="v2-btn v2-btn-ghost" href={`/api/gmail/attachments/${encodeURIComponent(a.id)}`}>Download</a>:<button type="button" className="v2-btn v2-btn-ghost" disabled={busy||a.byteSize>524288} onClick={()=>void importAttachment(m.messageId,a.id,reload)}>{a.byteSize>524288?'Over 512 KB':'Save attachment'}</button>}</li>)}</ul>}
    renderCompose={m=><Disclosure title="Turn a request into a task" meta={composeFor===m.messageId&&title?'Draft':undefined}>
      <ComposeFields active={composeFor===m.messageId} activate={()=>setComposeFor(m.messageId)} busy={busy} title={title} setTitle={setTitle} evidence={evidence} setEvidence={setEvidence} dueCertainty={dueCertainty} setDueCertainty={setDueCertainty} due={due} setDue={setDue} dueEvidence={dueEvidence} setDueEvidence={setDueEvidence} save={()=>void createAction()} />
    </Disclosure>} />
  : threadId && messagesRead.data ? <p className="v2-empty">Conversation not found. <button type="button" className="v2-link-btn" onClick={closeThread}>Mail list</button></p>
  : <>
    <ProjectMailLabels projectId={projectId} module={module} />
    {messagesRead.loading&&!messagesRead.data&&<p role="status" className="v2-meta" style={{margin:0}}>Loading mail…</p>}
    {messagesRead.data&&items.length===0&&state!=='not_connected'&&<p className="v2-empty">No mail in this project yet. Mail appears here after a linked label is read.</p>}
    {threads.length>3&&<div className="v2-mail-tools">
      <label className="v2-input"><Search size={16} aria-hidden="true" /><span className="v2-sr-only">Search mail subjects</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search subjects" /></label>
      <button type="button" className="v2-chip" aria-pressed={withFiles} onClick={()=>setWithFiles(v=>!v)}><Paperclip size={14} aria-hidden="true" />Attachments</button>
    </div>}
    {threads.length>0&&(shown.length===0?<p className="v2-empty">No mail matches.</p>:<ul className="v2-list v2-mail-list">{shown.map(t=>{const last=t.messages[t.messages.length-1],who=person(last.direction==='sent'?last.to?.[0]:last.from);
      return <li key={t.id}><button type="button" className="v2-mail-row" onClick={()=>openThread(t.id)} aria-label={`${t.subject||'(No subject)'}${t.messages.length>1?`, ${t.messages.length} messages`:''}, ${shortWhen(t.latestAt)}`}>
        <span className="v2-mail-row-top"><span className="v2-mail-subject v2-clamp-2">{keepDots(t.subject||'(No subject)')}</span><span className="v2-meta v2-num v2-mail-when">{shortWhen(t.latestAt)}</span></span>
        <span className="v2-mail-row-meta"><Direction mail={last} />{who&&<span className="v2-mail-who v2-break-any">{who}</span>}{t.messages.length>1&&<span className="v2-meta v2-num">{t.messages.length} messages</span>}{t.hasAttachment&&<span className="v2-meta"><Paperclip size={12} aria-hidden="true" /> Attachment</span>}<span className="v2-meta">{CATEGORY_LABEL[last.category]??last.category}</span></span>
        {last.snippet&&<span className="v2-meta v2-clamp-2 v2-mail-snippet">{last.snippet}</span>}
      </button></li>;})}</ul>)}
    {nextBefore&&<button type="button" className="v2-btn v2-btn-ghost" style={{alignSelf:'flex-start'}} disabled={busy} onClick={()=>void refresh(nextBefore)}>{busy?'Loading…':'Load older mail'}</button>}
  </>}
  {shownActions.length>0&&<Disclosure key={`actions-${thread?.id??'list'}`} title={thread?'Dates and requests from this conversation':'Dates and requests from mail'} meta={`${shownActions.length}${pending?` · ${pending} to check`:''}`} defaultOpen={Boolean(thread)||pending>0}>
   {/* UX-18: rows the server added from a clear date in the mail ("Added from mail automatically") are kept apart from
       candidates you still need to check (unclear dates, changes, cancellations). Both link to the original mail; an
       added task can be cancelled (and restored) and a candidate edited, accepted or dismissed. These are project tasks
       only — nothing here is written to Google Calendar. */}
   <p className="v2-meta" style={{margin:0}}>Added to this project’s tasks only — not to Google Calendar. A date that isn’t clear in the mail stays a candidate until you check it.</p>
   <div className="v2-list" aria-label="Dates and requests from mail">{[...shownActions].sort((x,y)=>Number(x.state!=='candidate')-Number(y.state!=='candidate')).map(a=>{const step=a.projectStepId?steps.find(x=>x.id===a.projectStepId):undefined,view=step?(step.archivedAt?'cancelled':step.status==='done'?'done':'open'):a.state;return <article className="v2-row v2-mail-action" key={a.id}><div className="v2-row-main"><span className="v2-row-title">{a.title}</span>{a.relatedActionId&&<span className="v2-meta">Related schedule in the same mail thread.</span>}<span className="v2-mail-action-src">{a.createdBy==='agent_assisted'&&a.state!=='candidate'?<span className="v2-badge v2-badge-primary">Added from mail automatically</span>:a.state==='candidate'?<span className="v2-badge v2-badge-unverified">{a.dueState==='uncertain'?'Date not confirmed · check':'To check'}</span>:null}{a.originalUrl&&<a href={a.originalUrl} target="_blank" rel="noopener noreferrer" className="v2-text-link">Original mail</a>}</span><span className="v2-meta">{a.subject} · {view==='candidate'?'Candidate':view==='open'?'Project task':view==='done'?'Done':a.projectStepId?'Cancelled':'Dismissed'}{a.dueState==='confirmed'&&a.dueOn?` · Due ${a.dueOn}`:a.dueState==='uncertain'?' · date needs checking':''}</span>{a.state==='candidate'&&editingId===a.id&&<div className="v2-section"><label className="v2-field"><span>Candidate task</span><input value={editTitle} maxLength={300} onChange={e=>setEditTitle(e.target.value)}/></label><label className="v2-field"><span>Quote from the mail</span><textarea value={editEvidence} maxLength={800} onChange={e=>setEditEvidence(e.target.value)}/></label><label className="v2-field"><span>Confirmed due date (leave empty if none)</span><input type="date" value={editDue} onChange={e=>setEditDue(e.target.value)}/></label>{(editDue||editDueEvidence)&&<label className="v2-field"><span>Quote showing the due date</span><input value={editDueEvidence} onChange={e=>setEditDueEvidence(e.target.value)}/></label>}{!!editDue&&!editDueEvidence.includes(editDue)&&<p className="v2-meta">A confirmed due date is saved only if the quote contains the same date written as 2026-11-05. If the mail says “Nov 5”, save it as “date needs checking”.</p>}<button className="v2-btn v2-btn-primary" type="button" disabled={busy||!editTitle.trim()||!editEvidence.trim()||!!editDue&&!editDueEvidence.includes(editDue)} onClick={()=>void saveEdit(a)}>Save candidate</button><button className="v2-btn" type="button" disabled={busy} onClick={()=>setEditingId(null)}>Cancel</button></div>}</div>{a.state==='candidate'?<span className="v2-quick-row">{editingId!==a.id&&<button className="v2-btn" type="button" disabled={busy} onClick={()=>beginEdit(a)}>Edit candidate</button>}<button className="v2-btn v2-btn-primary" type="button" disabled={busy||editingId===a.id} onClick={()=>void transition(a,'open')}>Accept as task</button><button className="v2-btn" type="button" disabled={busy||editingId===a.id} onClick={()=>void transition(a,'cancelled')}>Dismiss</button></span>:view==='open'&&a.state==='open'?<span className="v2-quick-row"><button className="v2-btn" type="button" disabled={busy} onClick={()=>void transition(a,'done')}>Done</button><button className="v2-btn" type="button" disabled={busy} onClick={()=>void transition(a,'cancelled')}>Cancel</button></span>:view==='cancelled'&&a.state==='cancelled'?<button className="v2-btn" type="button" disabled={busy} onClick={()=>void transition(a,a.projectStepId?'open':'candidate')}>{a.projectStepId?'Restore task':'Restore candidate'}</button>:view==='cancelled'&&step?<button className="v2-btn" type="button" disabled={busy} onClick={()=>void restoreStep(step)}>Restore task</button>:null}</article>;})}</div>
  </Disclosure>}
 </section>;
}

/** The existing "요청을 할 일 후보로 정리" form, unchanged in rules; one draft at a time, tied to the mail it was started on. */
function ComposeFields(p:{active:boolean;activate:()=>void;busy:boolean;title:string;setTitle:(v:string)=>void;evidence:string;setEvidence:(v:string)=>void;dueCertainty:string;setDueCertainty:(v:string)=>void;due:string;setDue:(v:string)=>void;dueEvidence:string;setDueEvidence:(v:string)=>void;save:()=>void}){
 const {active,activate,busy,title,setTitle,evidence,setEvidence,dueCertainty,setDueCertainty,due,setDue,dueEvidence,setDueEvidence,save}=p;
 const v=(x:string)=>active?x:'';const on=<T,>(f:(x:T)=>void)=>(x:T)=>{if(!active)activate();f(x);};
 return <>
  <p className="v2-meta" style={{margin:0}}>Nothing is inferred automatically. Enter the task and a quote from the mail; it becomes a project task only after you accept it.</p>
  <label className="v2-field"><span>Task</span><input value={v(title)} maxLength={300} onChange={e=>on(setTitle)(e.target.value)} /></label>
  <label className="v2-field"><span>Exact quote of the request</span><textarea value={v(evidence)} maxLength={800} onChange={e=>on(setEvidence)(e.target.value)} /></label>
  <label className="v2-field"><span>Due date</span><select value={active?dueCertainty:'none'} onChange={e=>on(setDueCertainty)(e.target.value)}><option value="none">No due date</option><option value="uncertain">Date needs checking</option><option value="confirmed">Confirmed in the mail</option></select></label>
  {active&&dueCertainty==='confirmed'&&<label className="v2-field"><span>Confirmed due date</span><input type="date" value={due} onChange={e=>setDue(e.target.value)} /></label>}
  {active&&dueCertainty!=='none'&&<label className="v2-field"><span>Quote showing the due date</span><input value={dueEvidence} onChange={e=>setDueEvidence(e.target.value)} /></label>}
  {active&&dueCertainty==='confirmed'&&!!due&&!dueEvidence.includes(due)&&<p className="v2-meta">A confirmed due date is saved only if the quote contains the same date written as 2026-11-05. If the mail says “Nov 5”, save it as “date needs checking”.</p>}
  <button type="button" className="v2-btn v2-btn-primary" style={{alignSelf:'flex-start'}} disabled={!active||busy||!title.trim()||!evidence.trim()||dueCertainty==='confirmed'&&(!due||!dueEvidence.includes(due))||dueCertainty==='uncertain'&&!dueEvidence.trim()} onClick={save}>Save candidate</button>
 </>;
}
