"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import {createGuestRepository} from "@/lib/guest/storage.mjs";
import {ORBIT_MARK} from "@/lib/ui/orbit-onboarding.mjs";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { setPref } from "@/app/components/v2/settings/preferences";
import { saveCurrentLocation } from "@/app/components/v2/weather/current-location";
import { thirtyDaysApi } from "@/app/components/v2/personal-os/thirty-days-data";
import { weekStartOf } from "@/lib/integrations/weekly-concept.mjs";
import { addDays, kstToday } from "@/lib/personal-os/model.mjs";
import { ItemIcon, AutomaticItemIcon } from "@/app/components/v2/personal-os/item-icon";
import { FOCUS } from "@/app/components/v2/personal-os/habit-ideas";


/** Shared guest/account setup: intro → name → habits → week → connections → saved ready screen.
 * All four setup questions can be skipped. Legacy saved steps still resume.
 * Guest writes stay in the device repository; account writes keep the existing endpoints.
 */
type Step = "intro" | "name" | "habits" | "week" | "connect" | "ready";
type Phase = "idle" | "busy" | "done";
type Saved = { step: Step; name: string; habits?:string[]; week?:string; pending?: "calendar" | null };
/** A flow saved by an earlier version (welcome, calendar, mail, connect) resumes at the nearest step. */
const normalizeStep = (step: string): Step | null => ["mail", "place", "calendar"].includes(step) ? "connect" : step === "welcome" ? "intro" : (ORDER as string[]).includes(step) ? step as Step : null;

const ONBOARDING_KEY = "curlio-onboarding"; // also read by settings-screen.tsx after Google returns
const PROGRESS: Partial<Record<Step, number>> = { name: 1, habits: 2, week:3, connect:4 };
const STEPS = 4;
const ORDER: Step[] = ["intro", "name", "habits", "week", "connect", "ready"];
const CONNECTED = new Set(["configured", "connected", "cached", "authorized_read_pending"]);
// One-tap ideas for this week's theme.
const WEEK_IDEAS = ["천천히, 꾸준히", "나를 돌보는 한 주", "작은 성취 쌓기", "정리하는 한 주", "새로운 시작"];
const HABIT_MAX = 5, HABIT_LEN = 30, WEEK_LEN = 40; // 30: the 30 Days item rule
const NAME_MAX = 12;

function readSaved(key = ONBOARDING_KEY): Saved | null {
  try {
    const raw = sessionStorage.getItem(key);
    const value = raw ? (JSON.parse(raw) as Saved) : null;
    const step = value ? normalizeStep(value.step) : null;
    if(!value||!step)return null;
    return {step,name:typeof value.name==='string'?value.name.slice(0,NAME_MAX):'',pending:value.pending==='calendar'?'calendar':null,...(Array.isArray(value.habits)?{habits:[...new Set(value.habits.filter((v):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=HABIT_LEN))].slice(0,HABIT_MAX)}:{}),...(typeof value.week==='string'?{week:value.week.slice(0,WEEK_LEN)}:{})};
  } catch {
    return null;
  }
}
function writeSaved(value: Saved | null, key = ONBOARDING_KEY) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify({...readSaved(key),...value}));
    else sessionStorage.removeItem(key);
  } catch {
    // Without storage the flow still works; only a reload mid-way starts over.
  }
}
type ProfileRead = { ok?: boolean; profile?: { displayName: string | null; onboardedAt: number | null } };
async function readJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init });
  if (!response.ok) throw new Error(String(response.status));
  return response.json() as Promise<T>;
}

const Back = () => <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg>;
const Spinner = () => <svg aria-hidden="true" className="cf-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 3a9 9 0 1 1-9 9" /></svg>;
const Check = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Line = ({ children }: { children: React.ReactNode }) => <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
const ICONS: Record<string, React.ReactNode> = {
  name: <Line><path d="M5.5 18.5c0-7.5 4.8-12.4 13-13-.6 8.2-5.5 13-13 13z" /><path d="M5.5 18.5l7.5-7.5" /></Line>,
  habits: <Line><path d="M12 20v-6" /><path d="M12 14c-4 0-6.5-2.4-6.5-6.5 4 0 6.5 2.4 6.5 6.5z" /><path d="M12 14c0-3.4 2-5.5 5.5-5.5 0 3.4-2 5.5-5.5 5.5z" /></Line>,
  week: <Line><path d="M4 18.5h16" /><path d="M6.5 18.5V12" /><path d="M10.5 18.5V8.5" /><path d="M14.5 18.5V10.5" /><path d="M18.5 18.5V6" /></Line>,
  calendar: <Line><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 9.5h16" /><path d="M8.5 3.5v3.5" /><path d="M15.5 3.5v3.5" /></Line>,
  place: <Line><path d="M12 20.5s-6-5.6-6-10.5a6 6 0 0 1 12 0c0 4.9-6 10.5-6 10.5z" /><circle cx="12" cy="10" r="2.2" /></Line>,
  ready: <Line><path d="M12 19.5v-7" /><path d="M12 12.5c0-3.6-2.7-5.5-6.5-5.5 0 3.6 2.7 5.5 6.5 5.5z" /><path d="M12 14.5c0-2.8 2.3-4.6 6-4.6 0 3.2-2.3 4.6-6 4.6z" /><path d="M8 19.5h8" /></Line>,
};
const DAY_ICONS = {
  morning: <Line><circle cx="12" cy="13" r="4" /><path d="M12 4.5v2M5.5 13h-2M20.5 13h-2M7.2 8.2 5.8 6.8M16.8 8.2l1.4-1.4M4 19.5h16" /></Line>,
  day: <Line><rect x="4.5" y="4.5" width="15" height="15" rx="4" /><path d="M8.5 12.2l2.4 2.4 4.6-4.8" /></Line>,
  night: <Line><path d="M18.5 14.5A7 7 0 0 1 9.5 5.5a7 7 0 1 0 9 9z" /></Line>,
};
function CloudChip({label,on,onPick}:{label:string;index:number;on:boolean;onPick:()=>void}){return <button type="button" className="cf-theme-chip" aria-pressed={on} onClick={onPick}>{label}{on&&<Check/>}</button>;}
const Arrow = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13" /><path d="M13 6l6 6-6 6" /></svg>;

function OrbitAccent({tone}:{tone:string}){
 const id=useId().replace(/:/g,'');
 return <svg className="cf-orbit-accent" data-tone={tone} viewBox="0 0 300 82" fill="none" aria-hidden="true"><defs><linearGradient id={id}><stop stopColor="var(--cf-art-a)"/><stop offset=".5" stopColor="var(--cf-art-b)"/><stop offset="1" stopColor="var(--cf-art-c)"/></linearGradient><radialGradient id={id+'b'}><stop stopColor="#fffdf4"/><stop offset="1" stopColor="#f5d9ae"/></radialGradient></defs>{tone==='week'?<><path d="M42 65Q99 4 169 37T264 13Q212 76 151 48T42 65Z" fill={`url(#${id})`} opacity=".55"/><path d="M42 65Q141 18 264 13" stroke="#fff" strokeOpacity=".75" strokeWidth=".8"/></>:<><path className="cf-orbit-ribbon" d="M24 78Q142 -26 276 78Q156 2 24 78Z" fill={`url(#${id})`} opacity=".64"/><path d="M24 78Q142 -26 276 78" stroke={`url(#${id})`} strokeWidth=".7"/><circle className="cf-orbit-bead" cx="229" cy="46" r="10" fill={`url(#${id}b)`} stroke="#fffaf0" strokeWidth="1"/></>}</svg>;
}

export default function OnboardingFlow({local=false}:{local?:boolean}) {
  const HabitIcon=local?AutomaticItemIcon:ItemIcon;
  const repo=useMemo(()=>createGuestRepository(),[]);
  const savedKey=local?"culio-device-onboarding":ONBOARDING_KEY;
  const persist=useCallback((value:Saved|null)=>writeSaved(value,savedKey),[savedKey]);
  useEffect(()=>()=>{void repo.close();},[repo]);
  const [step, setStep] = useState<Step>("intro");
  const [name, setName] = useState("");
  const [error, setError] = useState<{ step: Step; text: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [loadFailed,setLoadFailed]=useState(false);
  const [habits, setHabits] = useState<string[]>([]);
  const [habitDraft, setHabitDraft] = useState("");
  const [week, setWeek] = useState("");
  const [place, setPlace] = useState<Phase>("idle");
  const [calendar, setCalendar] = useState<Phase>("idle");
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState(FOCUS[0].key);
  const [demoDone,setDemoDone]=useState(false);

  // Restore after a reload or a round trip through Google; skip for people who already finished (HANDOFF §1).
  useEffect(() => {
    // Onboarding is for friends signing up; the personal app has no entry to it (re-run removed 2026-11-24).
    if (!IS_FRIENDS) { window.location.replace("/"); return; }
    let alive = true;
    const url = new URL(window.location.href);
    const saved = readSaved(savedKey);
    const again = url.searchParams.has("again");
    (async () => {
      if(local){
        try{const state=await repo.read();if(!alive)return;
          if(state.deviceSetup?.completedAt&&(!saved||!['week','connect'].includes(saved.step))){window.location.replace('/guest');return;}
          setName(saved?.name??state.deviceSetup?.displayName??'');
          setHabits(saved?.habits??state.items.filter((i:{projectId:string})=>i.projectId===state.deviceSetup?.projectId).map((i:{label:string})=>i.label));setWeek(saved?.week??state.deviceSetup?.weekTitle??'');
          if(saved)setStep(saved.step);setReady(true);
        }catch{if(alive){setLoadFailed(true);setError({step:'intro',text:'기기 저장소를 열지 못했어요. 새로고침해 다시 시도해 주세요.'});setReady(true);}}
        return;
      }
      const [profile, cal] = await Promise.all([
        readJson<ProfileRead>("/api/onboarding").catch(() => null),
        readJson<{ state?: string }>("/api/calendar/status").catch(() => null),
      ]);
      if (!alive) return;
      if(!profile){setLoadFailed(true);setError({step:'intro',text:'불러오지 못했어요. 새로고침해 다시 시도해 주세요.'});setReady(true);return;}
      if (CONNECTED.has(cal?.state ?? "")) setCalendar("done");
      if (profile?.profile?.onboardedAt && !saved && !again) { window.location.replace("/"); return; }
      const restoredName = saved?.name ?? profile?.profile?.displayName ?? "";
      setName(restoredName);setHabits(saved?.habits??[]);setWeek(saved?.week??'');
      if (saved) {
        setStep(saved.step);
        // Back from Google's calendar consent (Settings sends people here while an onboarding is in progress).
        if (saved.pending && (url.searchParams.has("calendar_error") || !CONNECTED.has(cal?.state ?? ""))) setError({ step: "connect", text: "캘린더를 연결하지 못했어요. 다시 시도하거나 나중에 해도 돼요." });
        persist({ ...saved, pending: null });
      }
      if (url.search) window.history.replaceState(null, "", "/onboarding");
      setReady(true);
    })();
    return () => { alive = false; };
  }, [local,repo,savedKey,persist]);

  useEffect(()=>{if(ready)document.querySelector<HTMLElement>('.cf-main .cf-title')?.focus({preventScroll:true});},[step,ready]);
  const transition=useRef<number|null>(null);
  useEffect(()=>()=>{if(transition.current)clearTimeout(transition.current);},[]);
  useEffect(()=>{if(ready&&step!=="ready")persist({step,name,habits,week});},[ready,step,name,habits,week,persist]);
  const go = useCallback((next: Step, nextName = name) => {
    if(transition.current)return;
    setError(null);setLeaving(true);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduce';
    transition.current=window.setTimeout(()=>{transition.current=null;setStep(next);setLeaving(false);persist(next==='ready'?null:{step:next,name:nextName,habits,week});},reduced?0:180);
  },[name,habits,week,persist]);

  // Only the explicit setup action writes. Failures remain retryable with the current choices intact.
  const completeSetup=async()=>{
    const displayName=name.trim()||null;
    if(local)await repo.onboard({name:name.trim(),ensureProject:true,complete:true});
    else {await thirtyDaysApi.bootstrap();await readJson('/api/onboarding',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({displayName,complete:true})});if(displayName)setPref('displayName',displayName);}
    go('ready');
  };
  const finish=async()=>{if(saving)return;setSaving(true);setError(null);try{await completeSetup();if(step==='habits')setHabits([]);}catch{setError({step,text:'저장하지 못했어요. 다시 시도해 주세요.'});}finally{setSaving(false);}};

  // Ready (2026-11-25): a short summary of what was set up — the 30 days, the habits, this week — and one button into
  // the app (it used to open the app by itself after 2.6 s, before anything could be read).
  const [summary, setSummary] = useState<{ start: string; end: string; items: string[] } | null>(null);
  useEffect(() => {
    if (step !== "ready") return;
    let alive = true;
    (async () => {
      if(local){const state=await repo.read(),project=state.projects.find((p:{id:string})=>p.id===state.deviceSetup?.projectId);if(alive&&project)setSummary({start:project.start,end:project.end,items:state.items.filter((i:{projectId:string})=>i.projectId===project.id).map((i:{label:string})=>i.label)});return;}
      const projectId = await thirtyDaysApi.bootstrap();
      const view = await thirtyDaysApi.day(projectId);
      if (alive) setSummary({ start: view.experiment.startDate, end: view.experiment.endDate, items: view.items.map(item => item.label) });
    })().catch(() => undefined);
    return () => { alive = false; };
  }, [step,local,repo]);


  const submitName = (event: FormEvent) => { event.preventDefault(); if (name.trim()) go("habits", name.trim()); };

  const toggleHabit = (label: string) => setHabits(list => list.includes(label) ? list.filter(item => item !== label) : list.length >= HABIT_MAX ? list : [...list, label]);
  const addDraft = () => {
    const label = habitDraft.replace(/\s+/g, " ").trim().slice(0, HABIT_LEN);
    if (!label) return;
    setHabits(list => list.includes(label) || list.length >= HABIT_MAX ? list : [...list, label]);
    setHabitDraft("");
  };
  // Starts the 30 days today (Day 1) with the chosen habits. An existing project keeps its dates; only new habits are added.
  const startHabits = async () => {
    if (saving) return;
    setSaving(true); setError(null);
    try {
      if(local){await repo.onboard({name:name.trim(),labels:habits,ensureProject:true});go('week');return;}
      const projectId = await thirtyDaysApi.bootstrap();
      const existing = new Set((await thirtyDaysApi.day(projectId)).items.map(item => item.label));
      for (const label of habits) if (!existing.has(label)) await thirtyDaysApi.addItem(projectId, label);
      go("week");
    } catch {
      setError({ step: "habits", text: "저장하지 못했어요. 다시 시도해 주세요." });
    } finally { setSaving(false); }
  };
  const saveWeek = async (event: FormEvent) => {
    event.preventDefault();
    const title = week.replace(/\s+/g, " ").trim().slice(0, WEEK_LEN);
    if (!title || saving) return;
    setSaving(true); setError(null);
    try {
      const weekStart = weekStartOf(kstToday());
      if(local){await repo.onboard({weekStart,weekTitle:title});go('connect');return;}
      const current = await readJson<{ item?: { version?: number; body?: string; title?: string } | null }>(`/api/weekly-concepts?weekStart=${encodeURIComponent(weekStart)}`).catch(() => null);
      // Only the title is set here; a theme already written this week keeps its notes (2026-11-24).
      if (current?.item?.title !== title) await readJson("/api/weekly-concepts", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekStart, title, body: current?.item?.body ?? "", expectedVersion: current?.item?.version ?? 0 }) });
      go("connect");
    } catch {
      setError({ step: "week", text: "저장하지 못했어요. 다시 시도해 주세요." });
    } finally { setSaving(false); }
  };
  // This week's theme already set (e.g. "처음 설정 다시 하기"): show it in the field instead of an empty one.
  useEffect(() => {
    if (step !== "week") return;
    let alive = true;
    if(local){void repo.read().then(state=>{if(alive)setWeek(current=>current||(state.deviceSetup?.weekStart===weekStartOf(kstToday())?state.deviceSetup.weekTitle:'')||WEEK_IDEAS[0]);},()=>{if(alive)setWeek(WEEK_IDEAS[0]);});return()=>{alive=false;};}
    readJson<{ item?: { title?: string } | null }>(`/api/weekly-concepts?weekStart=${encodeURIComponent(weekStartOf(kstToday()))}`)
      // Nothing set yet: the first suggestion is picked, so one tap goes on (2026-11-26).
      .then(data => { if (alive) setWeek(current => current || data.item?.title || WEEK_IDEAS[0]); }, () => { if (alive) setWeek(current => current || WEEK_IDEAS[0]); });
    return () => { alive = false; };
  }, [step,local,repo]);
  const askPlace = async () => {
    if(local)return;
    setPlace("busy"); setError(null);
    const { result } = await saveCurrentLocation();
    if (result === "saved") { setPlace("done"); return; }
    setPlace("idle");
    setError({ step: "connect", text: result === "denied" ? "위치 권한이 꺼져 있어요. 나중에 내 정보에서 다시 켤 수 있어요." : "위치를 확인하지 못했어요. 다시 시도해 주세요." });
  };
  const connectCalendar = () => {
    if(local)return;
    setCalendar("busy");
    persist({ step: "connect", name, pending: "calendar" });
    window.location.assign("/api/calendar/connect");
  };
  const back=()=>go(ORDER[Math.max(0,ORDER.indexOf(step)-1)]);
  const progress=PROGRESS[step],shownName=name.trim(),today=kstToday();
  const md=(iso:string)=>`${Number(iso.slice(5,7))}.${Number(iso.slice(8,10))}`;
  const top=step!=='intro'&&step!=='ready'?<div className="cf-top"><button type="button" className="cf-back" aria-label="이전" disabled={saving||leaving} onClick={back}><Back/></button>{progress?<div className="cf-progress" role="img" aria-label={`${STEPS}단계 중 ${progress}단계`}>{Array.from({length:STEPS},(_,i)=><span key={i} data-on={i<progress?"":undefined} data-now={i===progress-1?"":undefined}/>)}</div>:<span className="cf-top-caption">내 리듬 더하기</span>}<button type="button" className="cf-skip" disabled={saving||leaving} onClick={()=>step==='connect'?void finish():go(ORDER[ORDER.indexOf(step)+1])}>건너뛰기</button></div>:<div className="cf-top cf-top-brand"><span className="cf-brand-mark" dangerouslySetInnerHTML={{__html:ORBIT_MARK}}/><span>30 Days</span><small>{step==='ready'?'나의 첫 페이지':'작은 실천, 나다운 변화'}</small></div>;

  // Same reading order on each page: small chapter, question, one quiet supporting line.
  const heading = (eyebrow: string, title: React.ReactNode, hand?: string) => (
    <>
      {['name','week','connect','ready'].includes(step)&&<OrbitAccent tone={step}/>}
      <span className="cf-eyebrow cf-s1">{eyebrow}</span>
      <h1 tabIndex={-1} className="cf-title cf-kr cf-s2">{title}</h1>
      {hand && <p className="cf-hand cf-s3"><span>{hand}</span></p>}
    </>
  );

  let body: React.ReactNode;
  if (step === "intro") {
    body=<><div className="cf-center cf-intro"><div className="cf-stack">{heading("30 Days","하루 한 칸이면 충분해요","작은 실천에서, 나만의 흐름으로")}
      <div className="cf-tour cf-s4">
        <article className="cf-tour-card cf-tour-cells"><div className="cf-demo-cells" aria-hidden="true">{Array.from({length:10},(_,i)=><i key={i} data-done={i===0&&demoDone||undefined}/>)}</div><button type="button" className="cf-demo-check" aria-label="기록 예시 한 칸 채우기" aria-pressed={demoDone} onClick={()=>setDemoDone(v=>!v)}>{demoDone?<Check/>:'+'}</button><p aria-live="polite">{demoDone?'이렇게, 오늘의 한 칸이 채워져요':'체크할 때마다 한 칸씩 채워져요'}</p></article>
        <article className="cf-tour-card cf-tour-cheer"><div className="cf-demo-quote" aria-hidden="true"><span>“</span><i/></div><p>흔들리는 날엔 응원을 건네요</p></article>
        <article className="cf-tour-card cf-tour-sky"><div className="cf-demo-sun">{DAY_ICONS.morning}<span>맑음 · 해 질 녘</span></div><p>하늘이 시간과 날씨를 따라 바뀌어요</p></article>
      </div></div></div><div className="cf-actions"><button type="button" className="cf-btn cf-btn-go" onClick={()=>go('name')}>좋아요, 해볼게요<span className="cf-btn-arrow"><Arrow/></span></button></div></>;
  } else if (step === "name") {
    body = <form onSubmit={submitName} className="cf-step">
      <div className="cf-center"><div className="cf-stack">
        {heading("반가워요", "어떻게 불러드릴까요?", "매일 아침, 이 이름으로 인사할게요")}
        <div className="cf-name cf-s4" data-filled={shownName ? "" : undefined}>
          <label htmlFor="cf-name" className="cf-sr">이름</label>
          <input id="cf-name" className="cf-field cf-field-name" type="text" autoComplete="given-name" enterKeyHint="next" maxLength={NAME_MAX} placeholder="이름" value={name} onChange={event => { setName(event.target.value); persist({ step: "name", name: event.target.value }); }} />
        </div>
      </div></div>
      <div className="cf-actions cf-s5"><button type="submit" className="cf-btn" disabled={!name.trim()}>{shownName ? `${shownName}님, 반가워요` : "계속"}</button></div>
    </form>;
  } else if (step === "habits") {
    const group = FOCUS.find(item => item.key === focus) ?? FOCUS[0];
    const own = habits.filter(label => !FOCUS.some(item => item.habits.includes(label)));
    body = <>
      <div className="cf-center cf-center-top"><div className="cf-stack">
        {heading(`Day 1 · ${md(today)}`, "어떤 습관을 키울까요?", "작게 시작할수록 오래 가요")}
        <div className="cf-focus cf-s4" role="tablist" aria-label="분야" onKeyDown={event=>{const keys=['ArrowLeft','ArrowRight','Home','End'];if(!keys.includes(event.key))return;event.preventDefault();const i=FOCUS.findIndex(item=>item.key===focus),n=event.key==='Home'?0:event.key==='End'?FOCUS.length-1:(i+(event.key==='ArrowRight'?1:-1)+FOCUS.length)%FOCUS.length;setFocus(FOCUS[n].key);event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[n]?.focus();}}>
          {FOCUS.map(item => <button key={item.key} type="button" role="tab" id={`cf-focus-${item.key}`} aria-controls="cf-habit-group" tabIndex={item.key===focus?0:-1} aria-selected={item.key === focus} className="cf-focus-tab" onClick={() => setFocus(item.key)}>{item.label}{item.habits.some(label => habits.includes(label)) && <i aria-hidden="true" />}</button>)}
        </div>
        <div id="cf-habit-group" className="cf-habits cf-s4" role="tabpanel" aria-labelledby={`cf-focus-${group.key}`} aria-label={`${group.label} 습관`} key={group.key}>
          {[...group.habits, ...own].map((label, i) => <button key={label} type="button" className="cf-habit" style={{ ["--i" as string]: i }} aria-pressed={habits.includes(label)} disabled={!habits.includes(label) && habits.length >= HABIT_MAX} onClick={() => toggleHabit(label)}>
            <span className="cf-habit-ico">{habits.includes(label) ? <Check /> : <HabitIcon label={label} size={18} />}</span><span className="cf-habit-label">{label}</span>
          </button>)}
        </div>
        <form className="cf-add cf-s4" onSubmit={event => { event.preventDefault(); addDraft(); }}>
          <label htmlFor="cf-habit" className="cf-sr">직접 입력</label>
          <input id="cf-habit" className="cf-field cf-field-sm" type="text" placeholder="직접 쓰기" enterKeyHint="done" maxLength={HABIT_LEN} value={habitDraft} onChange={event => setHabitDraft(event.target.value)} />
          <button type="submit" className="cf-mini" disabled={!habitDraft.trim() || habits.length >= HABIT_MAX}>추가</button>
        </form>
      </div></div>
      <div className="cf-actions cf-s5">
        <button type="button" className="cf-btn" disabled={!habits.length || saving} aria-busy={saving || undefined} onClick={() => void startHabits()}>{saving ? <><Spinner />준비하는 중</> : habits.length ? `${habits.length}개로 시작하기` : "첫 습관을 골라주세요"}</button>
        {error?.step === "habits" && <p className="cf-error" role="alert">{error.text}</p>}
      </div>
    </>;
  } else if (step === "week") {
    body = <form onSubmit={event => void saveWeek(event)} className="cf-step">
      <div className="cf-center"><div className="cf-stack">
        {heading("이번 주", "이번 주의 한마디는?", "홈 맨 위에 걸어둘게요")}
        <div className="cf-name cf-name-wide cf-s4">
          <label htmlFor="cf-week" className="cf-sr">이번 주 테마</label>
          <input id="cf-week" key={WEEK_IDEAS.includes(week) ? week : "own"} className="cf-field cf-field-week" type="text" placeholder="한 단어도 좋아요" enterKeyHint="next" maxLength={WEEK_LEN} value={week} onChange={event => setWeek(event.target.value)} />
        </div>

        <div className="cf-ideas cf-clouds cf-s4" role="group" aria-label="추천">
          {WEEK_IDEAS.map((idea, i) => <CloudChip key={idea} label={idea} index={i} on={week === idea} onPick={() => setWeek(idea)} />)}
        </div>
      </div></div>
      <div className="cf-actions cf-s5">
        <button type="submit" className="cf-btn" disabled={!week.trim() || saving} aria-busy={saving || undefined}>{saving ? <><Spinner />저장하는 중</> : "이 한 주로 할게요"}</button>
        {error?.step === "week" && <p className="cf-error" role="alert">{error.text}</p>}
      </div>
    </form>;
  } else if (step === "connect") {
    // Optional, explicitly initiated connections after the saved setup.
    body = <>
      <div className="cf-center"><div className="cf-stack">
        {heading("마지막", "함께 볼 것을 켜 둘까요?", "언제든 내 정보에서 바꿀 수 있어요")}
        <ul className="cf-conn cf-s4">
          <li className="cf-conn-row" style={{ ["--i" as string]: 0 }} data-done={place === "done" || undefined}>
            <span className="cf-conn-ico" aria-hidden="true">{ICONS.place}</span>
            <span className="cf-conn-text"><b>날씨</b><span>하늘이 오늘 날씨를 따라 바뀌어요</span></span>
            {place === "done" ? <span className="cf-conn-done"><Check />켜짐</span>
              : <button type="button" className="cf-mini cf-conn-btn" disabled={local||place === "busy"} aria-busy={place === "busy" || undefined} onClick={() => void askPlace()}>{local?"로그인 후 설정":place === "busy" ? <Spinner /> : "허용"}</button>}
          </li>
          <li className="cf-conn-row" style={{ ["--i" as string]: 1 }} data-done={calendar === "done" || undefined}>
            <span className="cf-conn-ico" aria-hidden="true">{ICONS.calendar}</span>
            <span className="cf-conn-text"><b>Google 캘린더</b><span>오늘 일정을 홈에서 함께 봐요</span></span>
            {calendar === "done" ? <span className="cf-conn-done"><Check />연결됨</span>
              : <button type="button" className="cf-mini cf-conn-btn" disabled={local||calendar === "busy"} aria-busy={calendar === "busy" || undefined} onClick={connectCalendar}>{local?"로그인 후 연결":calendar === "busy" ? <Spinner /> : "연결"}</button>}
          </li>
        </ul>
        {error?.step === "connect" && <p className="cf-error cf-s4" role="alert">{error.text}</p>}
      </div></div>
      <div className="cf-actions cf-s5"><button type="button" className="cf-btn cf-btn-go" disabled={saving} onClick={() => void finish()}>시작하기<span className="cf-btn-arrow"><Arrow /></span></button></div>
    </>;
  } else {
    body = <>
      <div className="cf-center cf-center-top"><div className="cf-stack">
        {heading(shownName ? `Day 1 · ${shownName}` : "Day 1", "30일이 시작됐어요", "오늘이 첫 번째 칸이에요")}
        <div className="cf-letter cf-s4">
          <p className="cf-letter-dates"><span>{md(summary?.start ?? today)}</span><i aria-hidden="true" /><span>{md(summary?.end ?? addDays(today, 29))}</span></p>
          <div className="cf-cells" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} data-today={i === 0 || undefined}>{i === 0 && <><b /><b /><b /><b /><b /></>}</i>)}</div>
          {(summary ? summary.items : habits).length > 0 && <ul className="cf-letter-list">
            {(summary ? summary.items : habits).slice(0, 6).map((label, i) => <li key={label} style={{ ["--i" as string]: i }}><span className="cf-habit-ico"><HabitIcon label={label} size={16} /></span>{label}</li>)}
          </ul>}
          {week.trim() && <p className="cf-letter-week"><span>이번 주</span>{week.trim()}</p>}
          {/* How a day goes (2026-11-26, user: "add the instructions onboarding needs"): three moments, in order. */}
          <div className="cf-day">
            <span className="cf-day-k">하루는 이렇게</span>
            <ol className="cf-day-list">
              <li style={{ ["--i" as string]: 0 }}><span className="cf-day-ico" aria-hidden="true">{DAY_ICONS.morning}</span><b>아침</b><span>오늘 할 일 보기</span></li>
              <li style={{ ["--i" as string]: 1 }}><span className="cf-day-ico" aria-hidden="true">{DAY_ICONS.day}</span><b>낮</b><span>지킨 일 체크</span></li>
              <li style={{ ["--i" as string]: 2 }}><span className="cf-day-ico" aria-hidden="true">{DAY_ICONS.night}</span><b>밤</b><span>한 줄 회고</span></li>
            </ol>
          </div>
        </div>
      </div></div>
      <div className="cf-actions"><button type="button" className="cf-btn cf-btn-go" onClick={() => window.location.assign(local?"/guest":"/")}>첫 하루 시작하기<span className="cf-btn-arrow"><Arrow/></span></button></div>
    </>;
  }

  return (
    <div className="cf-root" data-onboarding-step={step} lang="ko" data-private-shell-loading={ready ? undefined : ""} data-sunny={place === "done" || undefined}>
      <div className="cf-sky" aria-hidden="true"/>
      <main className="cf-main" data-leaving={leaving ? "" : undefined} key={step}>
        {top}
        {error?.step===step&&step!=="habits"&&step!=="week"&&step!=="connect"&&<p className="cf-error" role="alert">{error.text}</p>}
        {loadFailed?<div className="cf-center"><button type="button" className="cf-btn" onClick={()=>location.reload()}>다시 불러오기</button></div>:body}
      </main>
    </div>
  );
}
