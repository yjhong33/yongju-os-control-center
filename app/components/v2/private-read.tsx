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
 const [state,setState] = useState<{data:T|null;error:number|null;loading:boolean}>({data:null,error:null,loading:true});
 const [attempt,retryState] = useState(0);
 const retry = useCallback(() => retryState(n=>n+1), []);
 useEffect(() => {window.addEventListener("yongju-private-refresh",retry);return ()=>window.removeEventListener("yongju-private-refresh",retry);},[retry]);
 useEffect(() => {
  if (!url.startsWith('/api/calendar/')) return;
  window.addEventListener('yongju-calendar-refresh',retry);
  return ()=>window.removeEventListener('yongju-calendar-refresh',retry);
 },[url,retry]);
 useEffect(() => {
  let alive = true;
  setState(current => ({...current,error:null,loading:true}));
  load(url).then(data => {if(alive)setState({data:data as T,error:null,loading:false});},
   error => {if(alive)setState(current => ({...current,error:error instanceof ReadError?error.status:503,loading:false}));});
  return () => {alive=false;};
 },[url,attempt,refreshKey]);
 return {...state,retry};
}
export function PrivateReadState({read}:{read:{data:unknown;error:number|null;loading:boolean;retry:()=>void}}) {
 if (read.loading) return <p role="status">저장된 내용을 불러오는 중…</p>;
 if (read.error === 401) return <p role="alert">로그인이 만료됐습니다. <a href={"/auth/login?returnTo="+encodeURIComponent(typeof window !== "undefined" ? window.location.pathname+window.location.hash : "/")}>다시 로그인</a></p>;
 if (read.error) return <div role="alert"><p>저장된 내용을 불러오지 못했습니다. 기존 기록은 보존됩니다.</p><button type="button" className="v2-btn" onClick={read.retry}>다시 시도</button></div>;
 return null;
}
