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
 const gmailData=url==='/api/library'||url.startsWith('/api/library?')||url.startsWith('/api/gmail/project-messages')||['/api/gmail/status','/api/gmail/lessons','/api/gmail/bindings'].includes(url);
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
 if (read.loading) return <p role="status">저장된 내용을 불러오는 중…</p>;
 if (read.error === 401) return <p role="alert">로그인이 만료됐습니다. <a href={"/auth/login?returnTo="+encodeURIComponent(typeof window !== "undefined" ? window.location.pathname+window.location.search+window.location.hash : "/")}>다시 로그인</a></p>;
 if (read.error) return <div role="alert"><p>저장된 내용을 불러오지 못했습니다. 기존 기록은 보존됩니다.</p><button type="button" className="v2-btn" onClick={read.retry}>다시 시도</button></div>;
 return null;
}
