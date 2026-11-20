"use client";
import { useCallback, useEffect, useState } from "react";
const pending = new Map<string, Promise<unknown>>();
/*
 * Session memory (user decision 2026-11-17, option A; supersedes UX-15's "no settled data" rule for this layer).
 * The last successful answer per URL is kept in this tab's memory only (never localStorage) for 5 minutes, so a screen
 * opened again shows it at once while a fresh read runs. It disappears on reload, app close and sign-out, and the
 * whole map is dropped the moment any read answers 401. Saves already announce a refresh, which reads again.
 */
const SESSION_MS = 5 * 60_000;
const settled = new Map<string, {data: unknown; at: number}>();
const remembered = (url: string) => { const hit = settled.get(url); if (!hit) return null; if (Date.now() - hit.at > SESSION_MS) { settled.delete(url); return null; } return hit.data; };
export function forgetPrivateReads() { settled.clear(); }
// UX-15: a screen may start its first reads while its code is still downloading. Each primed read is handed once to
// the first component that asks for the same URL within a few seconds, then forgotten (never a cache of settled data).
type PrimedRead = {task: Promise<unknown>; at: number; timeout: ReturnType<typeof setTimeout>; controller: AbortController};
const primed = new Map<string, PrimedRead>();
const PRIME_MS = 10000;
function expirePrimed(now = Date.now()) {
 for (const [url, entry] of primed) {
  if (now - entry.at < PRIME_MS) continue;
  primed.delete(url);
  clearTimeout(entry.timeout);
  if (pending.get(url) === entry.task) pending.delete(url);
  entry.controller.abort();
 }
}
export function primePrivateReads(urls: string[]) {
 const now = Date.now();
 expirePrimed(now);
 for (const url of urls) {
  if (primed.has(url)) continue;
  const controller = new AbortController();
  const task = load(url, controller.signal);
  // A route the user abandons must not retain settled private data or an unhandled rejected promise.
  void task.catch(() => undefined);
  const timeout = setTimeout(() => {
   if (primed.get(url)?.task !== task) return;
   primed.delete(url);
   if (pending.get(url) === task) pending.delete(url);
   controller.abort();
  }, PRIME_MS);
  const entry: PrimedRead = {task, at: now, timeout, controller};
  primed.set(url, entry);
 }
}
class ReadError extends Error { constructor(public status:number) { super("private_read_failed"); } }
/**
 * Prime reads from one combined response (Home bootstrap, 2026-11-20): each URL gets the section the combined read
 * returns. A section that is missing or failed is read on its own; a 401 stays a 401 (the screen asks to sign in).
 */
export function primePrivateReadsFrom<T extends Record<string, unknown>>(source: Promise<T>, sections: Record<string, string>) {
 const now = Date.now();
 expirePrimed(now);
 for (const [key, url] of Object.entries(sections)) {
  if (primed.has(url)) continue;
  const controller = new AbortController();
  const fresh = () => fetch(url, {cache:"no-store", credentials:"same-origin", redirect:"error", signal: controller.signal})
   .then(r => {if (!r.ok) {void r.body?.cancel().catch(() => undefined); if (r.status === 401) settled.clear(); throw new ReadError(r.status);} return r.json();});
  const task = source.then(all => (all[key] ?? null) !== null ? all[key] : fresh(), error => { if (error instanceof ReadError && error.status === 401) { settled.clear(); throw error; } return fresh(); })
   .then(data => {settled.set(url, {data, at: Date.now()}); return data;});
  void task.catch(() => undefined);
  const timeout = setTimeout(() => {
   if (primed.get(url)?.task !== task) return;
   primed.delete(url);
   if (pending.get(url) === task) pending.delete(url);
   controller.abort();
  }, PRIME_MS);
  primed.set(url, {task, at: now, timeout, controller});
 }
}
export { ReadError as PrivateReadError };
function load(url:string, signal?:AbortSignal):Promise<unknown> {
 expirePrimed();
 const early = primed.get(url);
 if (early) {primed.delete(url); clearTimeout(early.timeout); if (Date.now() - early.at < PRIME_MS) return early.task;}
 const current = pending.get(url);
 if (current) return current;
 const task = fetch(url, {cache:"no-store", credentials:"same-origin", redirect:"error", ...(signal ? {signal} : {})})
  // UX-18: an error response's body is cancelled, not left open (it kept the connection busy).
  .then(r => {if (!r.ok) {void r.body?.cancel().catch(() => undefined); if (r.status === 401) settled.clear(); throw new ReadError(r.status);} return r.json();})
  .then(data => {settled.set(url, {data, at: Date.now()}); return data;})
  .finally(() => {if (pending.get(url) === task) pending.delete(url);});
 pending.set(url, task); return task;
}
export function usePrivateRead<T>(url:string, refreshKey?:number) {
 // A screen opened again starts from this tab's last answer (if under 5 minutes old); the fresh read replaces it.
 const [state,setState] = useState<{url:string;attempt:number;refreshKey?:number;data:T|null;error:number|null}>(() => {const data = remembered(url) as T | null; return data === null ? {url:"",attempt:-1,data:null,error:null} : {url,attempt:-1,data,error:null};});
 const [attempt,retryState] = useState(0);
 const gmailData=url.startsWith('/api/lam-journal')||url==='/api/library'||url.startsWith('/api/library?')||url.startsWith('/api/gmail/project-messages')||url.startsWith('/api/gmail/attention')||['/api/gmail/status','/api/gmail/lessons','/api/gmail/bindings'].includes(url);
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
 const data=current||keep?state.data:(remembered(url) as T|null);
 return {data,error:current?state.error:null,loading:!current,retry};
}
export function PrivateReadState({read}:{read:{data:unknown;error:number|null;loading:boolean;retry:()=>void}}) {
 // UX-15: a refresh of data already on screen shows nothing extra (no "Loading…" line popping in and out).
 if (read.loading) return read.data ? null : <p role="status" data-private-shell-loading="">Loading…</p>;
 if (read.error === 401) return <p role="alert">Your session has ended. <a href={"/auth/login?returnTo="+encodeURIComponent(typeof window !== "undefined" ? window.location.pathname+window.location.search+window.location.hash : "/")}>Sign in again</a></p>;
 if (read.error) return <div role="alert"><p>Couldn’t load this. Your saved records are safe.</p><button type="button" className="v2-btn" onClick={read.retry}>Try again</button></div>;
 return null;
}
