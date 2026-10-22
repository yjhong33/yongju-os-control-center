"use client";
import { useCallback, useEffect, useState } from "react";
// Only in-flight reads are shared. No settled private data/session is cached.
const pending = new Map<string, Promise<unknown>>();
class ReadError extends Error { constructor(public status:number) { super("private_read_failed"); } }
function load(url:string):Promise<unknown> {
 const current = pending.get(url);
 if (current) return current;
 const task = fetch(url, {cache:"no-store", credentials:"same-origin", redirect:"error"})
  .then(r => {if (!r.ok) throw new ReadError(r.status); return r.json();})
  .finally(() => {if (pending.get(url) === task) pending.delete(url);});
 pending.set(url, task); return task;
}
export function usePrivateRead<T>(url:string, refreshKey?:number) {
 const [state,setState] = useState<{url:string;attempt:number;refreshKey?:number;data:T|null;error:number|null}>({url:"",attempt:-1,data:null,error:null});
 const [attempt,retryState] = useState(0);
 const gmailData=url.startsWith('/api/lam-journal')||url==='/api/library'||url.startsWith('/api/library?')||url.startsWith('/api/gmail/project-messages')||['/api/gmail/status','/api/gmail/lessons','/api/gmail/bindings'].includes(url);
 const retry = useCallback(() => retryState(n=>n+1), []);
 useEffect(() => {window.addEventListener("yongju-private-refresh",retry);return ()=>window.removeEventListener("yongju-private-refresh",retry);},[retry]);
 useEffect(() => {
  const calendar=url.startsWith('/api/calendar/');
  if(!calendar&&!gmailData)return;
  if(calendar)window.addEventListener('yongju-calendar-refresh',retry);
  window.addEventListener('yongju-gmail-refresh',retry);
  return()=>{if(calendar)window.removeEventListener('yongju-calendar-refresh',retry);window.removeEventListener('yongju-gmail-refresh',retry);};
 },[url,gmailData,retry]);
 useEffect(() => {
  let alive = true;
  load(url).then(data => {if(alive)setState({url,attempt,refreshKey,data:data as T,error:null});},
   error => {if(alive)setState({url,attempt,refreshKey,data:null,error:error instanceof ReadError?error.status:503});});
  return () => {alive=false;};
 },[url,attempt,refreshKey]);
 const current=state.url===url&&state.attempt===attempt&&state.refreshKey===refreshKey;
 // Keep only this component’s already-rendered Gmail data during a same-URL refresh. Failures and URL changes clear it.
 return {data:current||gmailData&&state.url===url?state.data:null,error:current?state.error:null,loading:!current,retry};
}
export function PrivateReadState({read}:{read:{data:unknown;error:number|null;loading:boolean;retry:()=>void}}) {
 if (read.loading) return <p role="status" data-private-shell-loading="">Loading…</p>;
 if (read.error === 401) return <p role="alert">Your session has ended. <a href={"/auth/login?returnTo="+encodeURIComponent(typeof window !== "undefined" ? window.location.pathname+window.location.search+window.location.hash : "/")}>Sign in again</a></p>;
 if (read.error) return <div role="alert"><p>Couldn’t load this. Your saved records are safe.</p><button type="button" className="v2-btn" onClick={read.retry}>Try again</button></div>;
 return null;
}
