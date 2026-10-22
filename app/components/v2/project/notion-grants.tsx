"use client";
import {useCallback,useEffect,useState} from 'react';
import Disclosure from '../disclosure';
type Grant={id:string;title:string;targetYear:number;sourceUrl:string;notionUrl:string;applicationOpensOn:string|null;applicationClosesOn:string|null;datesConfirmed:number;publishedOn:string|null;summary:string;periodText?:string;forms:Array<{url:string;name:string}>;eligibilityChecklist:string[];requiredMaterials:string[]};
type State={state:string;items:Grant[];lastAttemptAt:number|null;lastSuccessAt:number|null;lastCollectionAttemptAt?:number|null;errorCode?:string;sourceErrors?:Array<{source:string;code:string}>;code?:string};
export default function NotionGrants({projectId}:{projectId:string}){
 const [data,setData]=useState<State|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const request=useCallback(async(manual=false)=>{const r=await fetch('/api/project-programs/notion?projectId='+encodeURIComponent(projectId),{method:manual?'POST':'GET',credentials:'same-origin',headers:manual?{'Content-Type':'application/json'}:undefined});if(!r.ok)throw Error();return await r.json() as State;},[projectId]);
 const read=useCallback(async()=>{setBusy(true);try{setData(await request(true));setError(false);}catch{setError(true);}finally{setBusy(false);}},[request]);
 useEffect(()=>{
  let live=true;
  const load=()=>{void request().then(next=>{if(live){setData(next);setError(false);}},()=>{if(live)setError(true);}).finally(()=>{if(live)setBusy(false);});};
  load();
  const refresh=()=>{if(document.visibilityState==='visible'){setBusy(true);load();}};
  const timer=setInterval(refresh,300000);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[request]);
 const fmt=(n:number|null|undefined)=>n?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(n):'Not yet';
 return <Disclosure title="Notion · automatic grant tracking" meta={data?.lastSuccessAt?'Last Notion read '+fmt(data.lastSuccessAt):'Connection not verified'}>
  <p className="v2-meta">Official notices → Notion → this list. Collection runs daily at 00:00 KST. Notion changes are checked when this view opens, returns to the foreground and every 5 visible minutes. No applications are submitted.</p>
  <p className="v2-meta" role="status">{error?'Could not check. Previously loaded records are kept.':busy?'Checking…':data?.state==='notion_permission_required'||data?.errorCode==='notion_permission_required'?'Notion connection needs access to the grant database.':data?.state==='notion_not_configured'?'Notion token is not configured.':data?.errorCode==='notion_request_blocked'?'Notion blocked this API request. Connection setup needs review.':data?.state==='error'?'Notion could not be read ('+(data.errorCode??'unavailable')+'). Last successful records are kept.':data?.state==='partial'?'Notion read succeeded; some official sources or writes need attention.':data?.state??'Not checked'}</p>
  <p className="v2-meta">Last Notion success: {fmt(data?.lastSuccessAt)} · Last collection attempt: {fmt(data?.lastCollectionAttemptAt)}</p>
  <button className="v2-btn" type="button" disabled={busy} onClick={()=>void read()}>Check official sources and refresh Notion</button>
  {data?.sourceErrors?.map(x=><p key={x.source} className="v2-meta">{x.code} · <a href={x.source} target="_blank" rel="noreferrer">Source</a></p>)}
  {!busy&&data?.items?.length===0&&<p className="v2-meta">No synced records available. This does not mean no opportunities exist.</p>}
  {(data?.items??[]).map(p=><Disclosure key={p.id} title={p.title} meta={`${p.applicationClosesOn&&p.applicationClosesOn<new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date())?'Closed · ':''}${p.applicationOpensOn??'TBD'} – ${p.applicationClosesOn??'TBD'}`}>
   <p className="v2-meta">{p.datesConfirmed?'Dates checked by you':'Official dates · user confirmation pending'} · Published {p.publishedOn??'unknown'}</p>
   <p className="v2-meta v2-break-any">{p.periodText}</p><p className="v2-meta v2-break-any">{p.summary}</p>
   {p.eligibilityChecklist.map((t,i)=><p className="v2-meta v2-break-any" key={'e'+i}>{t}</p>)}
   {p.requiredMaterials.map((t,i)=><p className="v2-meta v2-break-any" key={'r'+i}>{t}</p>)}
   <div className="v2-quick-row"><a className="v2-btn" href={p.sourceUrl} target="_blank" rel="noreferrer">Official notice</a><a className="v2-btn" href={p.notionUrl} target="_blank" rel="noreferrer">Open in Notion</a></div>
   {p.forms.map(f=><a className="v2-text-link v2-break-any" key={f.url} href={f.url} target="_blank" rel="noreferrer">{f.name||'Official form / attachment'}</a>)}
  </Disclosure>)}
 </Disclosure>;
}
