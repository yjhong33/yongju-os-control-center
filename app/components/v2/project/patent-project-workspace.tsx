"use client";
import { useState } from "react";
import { usePrivateRead } from "../private-read";
import NotionGrants from "./notion-grants";
import ProgramSourceActions from "./program-source-actions";
import Disclosure from "../disclosure";
import { StatusBadge } from "../ui";
type Program={id:string;title:string;targetYear:number;sourceUrl:string;formUrl:string|null;applicationOpensOn:string|null;applicationClosesOn:string|null;datesConfirmed:number;status:string;version:number;writingState:string;eligibilityChecklist:string[];requiredMaterials:string[];sourceState:string|null;lastSuccessAt:number|null;deadlineState?:string};
type Alert={id:string;eventType:string;state:string;evidenceUrl:string|null;createdAt:number;displayLabel?:string};
export default function PatentProjectWorkspace({projectId}:{projectId:string}){
 const programsRead=usePrivateRead<{items:Program[]}>(`/api/project-programs?projectId=${encodeURIComponent(projectId)}`),alertsRead=usePrivateRead<{items:Alert[]}>(`/api/project-programs/alerts?projectId=${encodeURIComponent(projectId)}`); // scoped to this project (Codex UX-10 contract)
 const items=programsRead.data?.items??[],alerts=alertsRead.data?.items??[];
 const [title,setTitle]=useState(''),[year,setYear]=useState(2027),[url,setUrl]=useState(''),[opens,setOpens]=useState<Record<string,string>>({}),[closes,setCloses]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[message,setMessage]=useState<string|null>(null);
 const refresh=()=>{programsRead.retry();alertsRead.retry();};
 const create=async()=>{setBusy(true);setError(null);setMessage(null);try{const r=await fetch('/api/project-programs',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,title,targetYear:year,sourceUrl:url,eligibilityChecklist:[],requiredMaterials:[]})}),d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'invalid_contract');setTitle('');setUrl('');setMessage('Saved for reference. The notice, dates and eligibility stay unconfirmed until you check the official page.');refresh();}catch(e){setError(e instanceof Error?e.message:'invalid_contract');}finally{setBusy(false);}};
 const confirmDates=async(p:Program)=>{setBusy(true);setError(null);try{const r=await fetch(`/api/project-programs/${encodeURIComponent(p.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:p.version,applicationOpensOn:opens[p.id]??p.applicationOpensOn,applicationClosesOn:closes[p.id]??p.applicationClosesOn,datesConfirmed:true})}),d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'version_conflict');setMessage('Saved the dates you checked on the official page.');refresh();}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 const readAlert=async(a:Alert)=>{setBusy(true);try{const r=await fetch(`/api/project-programs/alerts/${encodeURIComponent(a.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedState:'unread',state:'read'})});if(!r.ok)throw Error('version_conflict');refresh();}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 // UX-09: alerts (short, need action) stay open; each tracked notice and the add form open on demand.
 const statusText=(p:Program)=>p.deadlineState==='closed'?'Closed':p.status==='unverified'?'Unchecked':p.status==='reference'?'Reference':p.status;
 const sourceText=(p:Program)=>p.sourceState==='ok'?'Source checked':p.sourceState==='changed'?'Source page changed · review it':p.sourceState==='error'?'Source check failed':p.sourceState==='paused'?'Retry limit reached':'Check scheduled';
 const md=(iso:string|null)=>iso?`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`:'TBD';
 return <section className="v2-section" aria-labelledby="patent-program-h">
  <div className="v2-home-sec-head"><h2 id="patent-program-h" className="v2-section-label">Commercialization & grant tracking</h2><span className="v2-meta v2-num">{items.length} tracked{alerts.length?` · ${alerts.length} alerts`:''}</span></div>
  <p className="v2-meta" style={{margin:0}}>Dates and eligibility aren’t shown as confirmed until checked on the official page. Nothing is applied for or submitted.</p>
  {(error||programsRead.error||alertsRead.error)&&<p role="alert" className="v2-meta">Couldn’t save or load ({error??`HTTP ${programsRead.error??alertsRead.error}`}). What you typed is kept.</p>}{message&&<p role="status" className="v2-meta">{message}</p>}
  {(programsRead.loading||alertsRead.loading)&&<p role="status" className="v2-meta">Loading…</p>}
  <NotionGrants projectId={projectId}/><ProgramSourceActions projectId={projectId} onChanged={refresh}/>
  {alerts.length>0&&<div className="v2-list" aria-label="Source changes and deadlines">{alerts.map(a=><article className="v2-row" key={a.id}><div className="v2-row-main"><span className="v2-row-title">{a.displayLabel??(a.eventType==='source_changed'?'Official page changed · needs review':'Application deadline')}</span><span className="v2-meta">A page change doesn’t confirm a new notice, eligibility or dates.</span></div><span className="v2-quick-row">{a.evidenceUrl&&<a href={a.evidenceUrl} className="v2-btn" target="_blank" rel="noreferrer">Official page</a>}<button type="button" className="v2-btn" disabled={busy} onClick={()=>void readAlert(a)}>Mark read</button></span></article>)}</div>}
  {items.length===0&&!programsRead.loading?<p className="v2-empty">No official notices tracked. That doesn’t mean there are no new notices.</p>:<div className="v2-disc-stack">{items.map(p=><Disclosure key={p.id} title={`${p.targetYear} · ${p.title}`} badge={<StatusBadge tone={p.datesConfirmed?'done':'unverified'}>{p.deadlineState==='closed'?'Closed':p.datesConfirmed?'Dates checked':statusText(p)}</StatusBadge>} meta={`Apply ${md(p.applicationOpensOn)}–${md(p.applicationClosesOn)}`}>
    <p className="v2-meta" style={{margin:0}}>{sourceText(p)}{p.lastSuccessAt?` · ${new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(p.lastSuccessAt)}`:''}</p>
    <a className="v2-text-link" href={p.sourceUrl} target="_blank" rel="noreferrer">Open official page</a>
    <div className="v2-quick-row"><label className="v2-field"><span>Applications open</span><input type="date" value={opens[p.id]??p.applicationOpensOn??''} onChange={e=>setOpens(s=>({...s,[p.id]:e.target.value}))}/></label><label className="v2-field"><span>Applications close</span><input type="date" value={closes[p.id]??p.applicationClosesOn??''} onChange={e=>setCloses(s=>({...s,[p.id]:e.target.value}))}/></label></div>
    <button type="button" className="v2-btn" style={{alignSelf:'flex-start'}} disabled={busy||!opens[p.id]&&!p.applicationOpensOn||!closes[p.id]&&!p.applicationClosesOn} onClick={()=>void confirmDates(p)}>{p.datesConfirmed?'Save corrected dates':'Save dates checked on the official page'}</button>
  </Disclosure>)}</div>}
  <Disclosure title="Track an official notice" meta="Name · year · official URL">
    <label className="v2-field"><span>Notice or program name</span><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={200}/></label><label className="v2-field"><span>Target year</span><input type="number" inputMode="numeric" min={2025} max={2035} value={year} onChange={e=>setYear(Number(e.target.value))}/></label><label className="v2-field"><span>Official URL (K-Startup, Bizinfo, MSS, KISED)</span><input type="url" inputMode="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://www.kised.or.kr/…"/></label>
    <button type="button" className="v2-btn v2-btn-primary" style={{alignSelf:'flex-start'}} disabled={busy||!title.trim()||!url.trim()} onClick={()=>void create()}>{busy?'Saving…':'Save for reference'}</button>
  </Disclosure>
 </section>;
}
