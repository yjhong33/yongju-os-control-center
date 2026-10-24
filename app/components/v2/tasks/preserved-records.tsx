"use client";
import {useState} from 'react';
import Link from 'next/link';
import {usePrivateRead,PrivateReadState} from '../private-read';
import {notify} from '../notice';
type RecordItem={id:string;title:string;body:string;occurredAt:string;projectId:string|null;projectTitle:string|null;goalId:string|null;archivedAt:string|null;provenance:string;version:string};
type Project={id:string;title:string};
/** The retained journal rows are read-only here. Linking changes only their explicit project relation. */
export default function PreservedRecords({projects,onNavigate}:{projects:Project[];onNavigate?:()=>void}){
 const [opened,setOpened]=useState<Record<string,boolean>>({});
 const [pages,setPages]=useState<string[]>([]),cursor=pages.at(-1);
 const read=usePrivateRead<{items:RecordItem[];nextCursor:string|null}>('/api/tasks?view=records'+(cursor?'&cursor='+encodeURIComponent(cursor):''));
 return <section className="v2-section" aria-label="Preserved records">
  <p className="v2-meta" style={{margin:0}}>Earlier independent records are kept here. Read the original or choose its project. This doesn’t create a task or change its text.</p>
  <PrivateReadState read={read}/>
  {read.data&&(!read.data.items.length?<p className="v2-empty">No earlier records.</p>:<div className="v2-list">{read.data.items.map(item=><RecordRow key={item.id+item.version} item={item} projects={projects} saved={read.retry} open={Boolean(opened[item.id])} toggled={value=>setOpened(old=>old[item.id]===value?old:{...old,[item.id]:value})} onNavigate={onNavigate}/>)}</div>)}
  <div className="v2-form-actions"><button type="button" className="v2-btn" disabled={!pages.length||read.loading} onClick={()=>setPages(p=>p.slice(0,-1))}>Previous</button><button type="button" className="v2-btn" disabled={!read.data?.nextCursor||read.loading} onClick={()=>{const next=read.data?.nextCursor;if(next)setPages(p=>[...p,next]);}}>Next</button></div>
 </section>;
}
function RecordRow({item,projects,saved,open,toggled,onNavigate}:{item:RecordItem;projects:Project[];saved:()=>void;open:boolean;toggled:(open:boolean)=>void;onNavigate?:()=>void}){
 const [projectId,setProjectId]=useState(item.projectId??''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const save=async()=>{if(busy||!projectId)return;setBusy(true);setError('');try{
  const r=await fetch('/api/tasks',{method:'PATCH',cache:'no-store',credentials:'same-origin',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({sourceNoteId:item.id,projectId,expectedVersion:item.version})});const data=await r.json() as {ok?:boolean;code?:string;item?:RecordItem};
  if(!r.ok||data.ok!==true){const messages:Record<string,string>={version_conflict:'This record changed. Reload the records before linking it.',invalid_relation:'Choose a project that matches this record’s existing goal.',not_found:'The record or project is no longer available.',unauthenticated:'Sign in again to save this link.'};throw new Error(messages[data.code??"request_failed"]??'Couldn’t save the link. Your selection is kept.');}
  if(data.item?.projectId!==projectId)throw new Error('The saved link could not be confirmed. Reload the records.');
  notify('Project link saved. The original text is unchanged.');saved();window.dispatchEvent(new Event('yongju-private-refresh'));
 }catch(e){setError(e instanceof Error?e.message:'Couldn’t save the link. Your selection is kept.');}finally{setBusy(false);}};
 return <section className="v2-details" data-preserved-record={item.id}>
  <button type="button" className="v2-btn v2-btn-ghost" aria-expanded={open} onClick={()=>toggled(!open)}><span style={{overflowWrap:'anywhere'}}>{item.title}</span><span className="v2-meta">{item.occurredAt} · {item.projectTitle??'Project unassigned'}{item.archivedAt?' · Archived':''}{item.provenance==='synthetic_confirmed'?' · Test data':''}</span></button><div hidden={!open}>
  <p className="v2-body" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxWidth:'100%'}}>{item.body}</p>
  <label className="v2-label">Project<select className="v2-control" value={projectId} disabled={busy} onChange={e=>setProjectId(e.target.value)}><option value="">Choose a project</option>{item.projectId&&!projects.some(p=>p.id===item.projectId)&&<option value={item.projectId} disabled>{item.projectTitle??'Previous project'}</option>}{projects.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select></label>
  <div className="v2-form-actions"><button type="button" className="v2-btn" disabled={busy||!projectId||projectId===item.projectId} onClick={()=>void save()}>{busy?'Saving…':'Link to project'}</button>{item.projectId&&<Link onClick={onNavigate} href={'/projects?id='+encodeURIComponent(item.projectId)+'&pt=records'} className="v2-btn v2-btn-ghost">Open project memo</Link>}<button type="button" className="v2-btn v2-btn-ghost" disabled={busy} onClick={saved}>Reload records</button></div>
  {error&&<p role="alert" className="v2-alert v2-alert-danger">{error}</p>}
 </div></section>;
}
