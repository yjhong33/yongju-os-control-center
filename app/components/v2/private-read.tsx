"use client";
import { useCallback, useEffect, useState } from "react";
// Only in-flight reads are shared. No settled private data/session is cached.
const pending = new Map<string, Promise<unknown>>();
// UX-15: a screen may start its first reads while its code is still downloading. Each primed read is handed once to
// the first component that asks for the same URL within a few seconds, then forgotten (never a cache of settled data).
const primed = new Map<string, {task: Promise<unknown>; at: number}>();
const PRIME_MS = 10000;
export function primePrivateReads(urls: string[]) {
 for (const url of urls) if (!primed.has(url)) primed.set(url, {task: load(url), at: Date.now()});
}
class ReadError extends Error { constructor(public status:number) { super("private_read_failed"); } }
function load(url:string):Promise<unknown> {
 const early = primed.get(url);
 if (early) {primed.delete(url); if (Date.now() - early.at < PRIME_MS) return early.task;}
 const current = pending.get(url);
 if (current) return current;
 const task = fetch(url, {cache:"no-store", credentials:"same-origin", redirect:"error"})
  // UX-18: an error response's body is cancelled, not left open (it kept the connection busy).
  .then(r => {if (!r.ok) {void r.body?.cancel().catch(() => undefined); throw new ReadError(r.status);} return r.json();})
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
 // UX-15: during a same-URL refresh keep this component’s last good data on screen (no flash back to a loading state).
 // A failure (including 401 after sign-out) or a different URL clears it, so stale private data never outlives access.
 const keep=state.url===url&&state.error===null;
 return {data:current||keep?state.data:null,error:current?state.error:null,loading:!current,retry};
}
export function PrivateReadState({read}:{read:{data:unknown;error:number|null;loading:boolean;retry:()=>void}}) {
 // UX-15: a refresh of data already on screen shows nothing extra (no "Loading…" line popping in and out).
 if (read.loading) return read.data ? null : <p role="status" data-private-shell-loading="">Loading…</p>;
 if (read.error === 401) return <p role="alert">Your session has ended. <a href={"/auth/login?returnTo="+encodeURIComponent(typeof window !== "undefined" ? window.location.pathname+window.location.search+window.location.hash : "/")}>Sign in again</a></p>;
 if (read.error) return <div role="alert"><p>Couldn’t load this. Your saved records are safe.</p><button type="button" className="v2-btn" onClick={read.retry}>Try again</button></div>;
 return null;
}
