"use client";
import {useState} from "react";
import {usePrivateRead} from "../private-read";
import Disclosure from "../disclosure";
type Read={active:boolean;settings:{lastRunAt:number|null;lastSuccessAt:number|null;lastFailureCode:string|null};sourceHealth:{total:number;unhealthy:number};discovery:{state:string;lastSuccessAt?:number|null;verificationState?:string|null}};
export default function ProgramSourceActions({projectId,onChanged}:{projectId:string;onChanged:()=>void}){
 const read=usePrivateRead<Read>('/api/project-programs/reminders');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState<string|null>(null),[error,setError]=useState<string|null>(null);
 const [unlinked,setUnlinked]=useState<Array<{sourceId:string;title:string;sourceUrl:string}>>([]);
 const configured=read.data?.discovery?.state==='configured_unverified';
 const run=async(action:'register-references'|'discover')=>{setBusy(true);setMessage(null);setError(null);try{const r=await fetch('/api/project-programs/'+action,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({projectId})}),d=await r.json() as {ok?:boolean;code?:string;state?:string;imported?:number;unlinkedNotices?:number;unlinked?:Array<{sourceId:string;title:string;sourceUrl:string}>};if(!r.ok||d.ok===false)throw Error(d.code??'unavailable');setUnlinked(d.unlinked??[]);setMessage(action==='register-references'?'The existing official sources are registered for tracking. Dates and eligibility stay unconfirmed until collected.':d.state==='not_configured'?'New-notice collection needs a connection first. Nothing was fetched.':d.state==='no_due_targets'?'Checked recently, so it wasn’t fetched again.':`Saved ${d.imported??0} new notice candidates. Check dates and eligibility on the official pages.${d.unlinkedNotices?` ${d.unlinkedNotices} items need a target year and weren’t added automatically.`:""}`);read.retry();onChanged();}catch(e){setError(e instanceof Error&&e.message==='unauthenticated'?'Your session ended. Sign in again, then retry.':'Couldn’t fetch or save the official sources. Existing information and the last successful check are kept.');}finally{setBusy(false);}};
 const summary=read.loading?'Checking setup':read.error?'Status unavailable':!read.data?.sourceHealth?.total?'No sources tracked yet':read.data.active?'Sources checked recently':'Some sources waiting or to recheck';
 return <Disclosure title="Source refresh" meta={summary}>
  <p className="v2-meta" style={{margin:0}}>Registered official sources are checked every Monday at 10:00 (up to 2 at a time); deadlines you saved are checked daily at midnight. A page change is not the same as confirmed dates or eligibility.</p>
  <button type="button" className="v2-btn" disabled={busy} onClick={()=>void run('register-references')}>Register existing sources</button>
  <p id="program-discovery-state" className="v2-meta" style={{margin:0}}>{configured?'New-notice collection is set up. Results follow each source’s last check.':'Automatic new-notice collection isn’t connected yet. Change checks for registered pages continue separately.'} Each run reviews up to 5 relevant candidates from the latest 20 official notices. <a href="https://bizinfo.go.kr/apiDetail.do?id=bizinfoApi" target="_blank" rel="noopener noreferrer">About the official API</a></p>
  <button type="button" className="v2-btn" disabled={busy||read.loading} onClick={read.retry}>Recheck connection</button>
  <button type="button" className="v2-btn" disabled={busy||!configured} aria-describedby="program-discovery-state" onClick={()=>void run('discover')}>Check for new notices</button>
  {message&&<p role="status" className="v2-meta" style={{margin:0}}>{message}</p>}
  {unlinked.length>0&&<ul className="v2-list">{unlinked.map(x=><li key={x.sourceId} className="v2-row"><a href={x.sourceUrl} target="_blank" rel="noopener noreferrer" className="v2-break-any">{x.title}</a><span className="v2-meta">Target year needed</span></li>)}</ul>}
  {(error||read.error)&&<p role="alert" className="v2-meta" style={{margin:0}}>{error??'Couldn’t load refresh status.'}</p>}
 </Disclosure>;
}
