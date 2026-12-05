"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
type Saved = { step: Step; name: string; habits?:string[]; week?:string; when?:"next"; weekSaved?:boolean; pending?: "calendar" | null };
/** A flow saved by an earlier version (welcome, calendar, mail, connect) resumes at the nearest step. */
const normalizeStep = (step: string): Step | null => ["mail", "place", "calendar"].includes(step) ? "connect" : step === "welcome" ? "intro" : (ORDER as string[]).includes(step) ? step as Step : null;

const ONBOARDING_KEY = "curlio-onboarding"; // also read by settings-screen.tsx after Google returns
const PROGRESS: Partial<Record<Step, number>> = { name: 1, habits: 2, week:3 }; // connect is optional ("선택")
const STEPS = 3;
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
    return {step,name:typeof value.name==='string'?value.name.slice(0,NAME_MAX):'',pending:value.pending==='calendar'?'calendar':null,...(Array.isArray(value.habits)?{habits:[...new Set(value.habits.filter((v):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=HABIT_LEN))].slice(0,HABIT_MAX)}:{}),...(typeof value.week==='string'?{week:value.week.slice(0,WEEK_LEN)}:{}),...(value.when==='next'?{when:'next' as const}:{}),...(value.weekSaved===true?{weekSaved:true}:{})};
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
function CloudChip({label,on,onPick}:{label:string;index:number;on:boolean;onPick:()=>void}){return <button type="button" className="cf-theme-chip" aria-pressed={on} onClick={onPick}>{label}{on&&<Check/>}</button>;}
const Lock = () => <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="4" y="10" width="16" height="10" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
const Compass = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><circle cx="12" cy="12" r="8.5" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></svg>;
/** The 만들기·발견·강화 loop (mint, blue, sand) — the same three colours as the first page's emblem. */
const MiniLoop = () => <svg aria-hidden="true" className="cf-miniloop" width="44" height="44" viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="none" stroke="rgb(240 244 243/.16)" /><path d="M24 6a18 18 0 0 1 15.6 9" fill="none" stroke="#a5d3c8" strokeWidth="2" strokeLinecap="round" /><path d="M41.3 20a18 18 0 0 1-11 20.8" fill="none" stroke="#98bed3" strokeWidth="2" strokeLinecap="round" /><path d="M25 42a18 18 0 0 1-19-19" fill="none" stroke="#d9c9a6" strokeWidth="2" strokeLinecap="round" /><g className="cf-miniloop-dot"><circle cx="24" cy="6" r="3" fill="#f0f4f3" /></g></svg>;
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const weekday = (iso: string) => WD[new Date(iso + "T00:00:00Z").getUTCDay()];
const fullDate = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일 ${weekday(iso)}요일`;
const greeting = () => { const h = (new Date().getUTCHours() + 9) % 24; return h < 5 ? "편안한 밤이에요" : h < 11 ? "좋은 아침이에요" : h < 17 ? "좋은 오후예요" : "편안한 저녁이에요"; };
const STORY_EXAMPLE_FILLED = new Set([0, 1, 2, 4, 5, 6, 7, 9, 10]); // Day 12 of an example month: two missed days stay empty
const Arrow = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13" /><path d="M13 6l6 6-6 6" /></svg>;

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
  // Story (2026-12-05 redesign): three short pages before setup — 만들기 → 발견 → 강화.
  const [page,setPage]=useState(0);
  const [pageDir,setPageDir]=useState(1);
  const swipe=useRef<{x:number;y:number}|null>(null);
  // This week's concept can also be set ahead for next week (user, 2026-12-05: "이번주 컨셉도 미리 정하게").
  const [when,setWhen]=useState<"this"|"next">("this");
  const [weekSaved,setWeekSaved]=useState(false);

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
          setHabits(saved?.habits??state.items.filter((i:{projectId:string})=>i.projectId===state.deviceSetup?.projectId).map((i:{label:string})=>i.label));setWeek(saved?.week??state.deviceSetup?.weekTitle??'');setWhen(saved?.when==='next'?'next':'this');setWeekSaved(Boolean(saved?.weekSaved));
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
      setName(restoredName);setHabits(saved?.habits??[]);setWeek(saved?.week??'');setWhen(saved?.when==='next'?'next':'this');setWeekSaved(Boolean(saved?.weekSaved));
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

  useEffect(()=>{if(ready)document.querySelector<HTMLElement>('.cf-main .cf-title')?.focus({preventScroll:true});},[step,ready,page]);
  const transition=useRef<number|null>(null);
  useEffect(()=>()=>{if(transition.current)clearTimeout(transition.current);},[]);
  useEffect(()=>{if(ready&&step!=="ready")persist({step,name,habits,week,when:when==="next"?"next":undefined,weekSaved});},[ready,step,name,habits,week,when,weekSaved,persist]);
  const go = useCallback((next: Step, nextName = name) => {
    if(transition.current)return;
    setError(null);setLeaving(true);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduce';
    transition.current=window.setTimeout(()=>{transition.current=null;setStep(next);setLeaving(false);persist(next==='ready'?null:{step:next,name:nextName,habits,week,when:when==='next'?'next':undefined,weekSaved});},reduced?0:180);
  },[name,habits,week,when,weekSaved,persist]);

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
      const weekStart = when === "next" ? addDays(weekStartOf(kstToday()), 7) : weekStartOf(kstToday());
      if(local){await repo.onboard({weekStart,weekTitle:title});setWeekSaved(true);go('connect');return;}
      const current = await readJson<{ item?: { version?: number; body?: string; title?: string } | null }>(`/api/weekly-concepts?weekStart=${encodeURIComponent(weekStart)}`).catch(() => null);
      // Only the title is set here; a theme already written this week keeps its notes (2026-11-24).
      if (current?.item?.title !== title) await readJson("/api/weekly-concepts", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekStart, title, body: current?.item?.body ?? "", expectedVersion: current?.item?.version ?? 0 }) });
      setWeekSaved(true);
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
  const back=()=>{if(step==='name')setPage(2);go(ORDER[Math.max(0,ORDER.indexOf(step)-1)]);};
  const turn=(dir:number)=>{const next=page+dir;if(next<0)return;if(next>2){go('name');return;}setPageDir(dir);setPage(next);};
  const progress=PROGRESS[step],shownName=name.trim(),today=kstToday();
  const md=(iso:string)=>`${Number(iso.slice(5,7))}.${Number(iso.slice(8,10))}`;
  const thisWeek=weekStartOf(today),nextWeek=addDays(thisWeek,7),daysLeft=7-dayDiff(thisWeek,today);
  const chosenWeek=when==='next'?nextWeek:thisWeek,weekWord=when==='next'?'다음 주':'이번 주';
  const top=step==='intro'
    ?<div className="cf-top">{page>0?<button type="button" className="cf-back" aria-label="이전" onClick={()=>turn(-1)}><Back/></button>:<span/>}<div className="cf-dots" role="img" aria-label={`소개 3장 중 ${page+1}장`}>{[0,1,2].map(i=><span key={i} data-c={i} data-on={i<=page?"":undefined}/>)}</div><button type="button" className="cf-skip" disabled={leaving} onClick={()=>go('name')}>건너뛰기</button></div>
    :step!=='ready'?<div className="cf-top"><button type="button" className="cf-back" aria-label="이전" disabled={saving||leaving} onClick={back}><Back/></button>{progress?<span className="cf-progress" role="img" aria-label={`${STEPS}단계 중 ${progress}단계`}>{progress} / {STEPS}</span>:<span className="cf-top-caption">선택</span>}<button type="button" className="cf-skip" disabled={saving||leaving} onClick={()=>step==='connect'?void finish():go(ORDER[ORDER.indexOf(step)+1])}>건너뛰기</button></div>
    :<div className="cf-top cf-top-brand"><span className="cf-brand-mark" dangerouslySetInnerHTML={{__html:ORBIT_MARK}}/><span>30 Days</span></div>;

  // Same reading order on each page (editorial arrival): small chapter, then the question sweeping in.
  const heading = (eyebrow: string, title: React.ReactNode, tone?: string) => (
    <>
      <span className="cf-eyebrow cf-s1" data-tone={tone}>{eyebrow}</span>
      <h1 tabIndex={-1} className="cf-title cf-kr cf-s2">{title}</h1>
    </>
  );

  let body: React.ReactNode;
  if (step === "intro") {
    const story = [
      { k: "1 · 만들기", t: "하루 한 칸이면 충분해요", d: "지킨 날마다 한 칸씩, 30일이 채워져요." },
      { k: "2 · 발견", t: "쌓이면, 내 패턴이 보여요", d: "언제 잘 되고 무엇에 흔들리는지 먼저 알려드려요." },
      { k: "3 · 강화", t: "흔들려도, 다시 단단하게", d: "놓친 다음 날엔 돌아오는 힘을, 잘 되는 패턴엔 다음 습관을 제안해요." },
    ][page];
    let visual: React.ReactNode;
    if (page === 0) visual = <div className="cf-card cf-s4">
      <div className="cf-card-head"><span className="cf-daycount">Day <b className="cf-serif">12</b> / 30</span><span className="cf-tag">기록 예시</span></div>
      <div className="cf-demo-cells" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} data-fill={STORY_EXAMPLE_FILLED.has(i) || undefined} data-today={i === 11 || undefined} data-done={i === 11 && demoDone || undefined} data-ahead={i > 11 || undefined} />)}</div>
      <ul className="cf-rows">
        <li><span className="cf-row-ico"><HabitIcon label="아침 물 한 잔" size={16} /></span><span className="cf-row-t">아침 물 한 잔</span><span className="cf-tick" data-on=""><Check /></span></li>
        <li><span className="cf-row-ico"><HabitIcon label="10분 스트레칭" size={16} /></span><span className="cf-row-t">10분 스트레칭</span><button type="button" className="cf-tick cf-demo-check" aria-label="기록 예시 한 칸 채우기" aria-pressed={demoDone} data-on={demoDone ? "" : undefined} onClick={() => setDemoDone(v => !v)}>{demoDone && <Check />}</button></li>
      </ul>
    </div>;
    else if (page === 1) visual = <>
      <div className="cf-card cf-s4">
        <div className="cf-card-head"><span>요일별</span><span className="cf-tag">기록 예시</span></div>
        <p className="cf-insight">화요일에 가장 잘 지키고,<br />주말엔 조금 느슨해져요</p>
        <div className="cf-bars" aria-hidden="true">{[62, 94, 70, 66, 58, 34, 30].map((h, i) => <i key={i} style={{ height: `${h}%`, ["--i" as string]: i }} data-top={i === 1 || undefined} />)}</div>
        <div className="cf-bar-days" aria-hidden="true">{["월", "화", "수", "목", "금", "토", "일"].map((d, i) => <span key={d} data-top={i === 1 || undefined}>{d}</span>)}</div>
      </div>
      <div className="cf-card cf-s5">
        <span className="cf-card-k">날씨별</span>
        {([["맑음", 86], ["흐림", 71], ["비", 52]] as const).map(([w, v], i) => <div className="cf-meter" key={w}><span>{w}</span><span className="cf-meter-track"><i style={{ width: `${v}%`, ["--i" as string]: i }} /></span><b>{v}%</b></div>)}
      </div>
      <p className="cf-lock cf-s5"><Lock />Day 4 흐름 · Day 14 요일·날씨 패턴이 열려요</p>
    </>;
    else visual = <>
      <div className="cf-card cf-recover cf-s4">
        <svg aria-hidden="true" width="104" height="64" viewBox="0 0 112 70"><path d="M8 64a48 48 0 0 1 96 0" fill="none" stroke="rgb(240 244 243/.12)" strokeWidth="8" strokeLinecap="round" /><path className="cf-gauge" pathLength={1} d="M8 64a48 48 0 0 1 96 0" fill="none" stroke="#d9c9a6" strokeWidth="8" strokeLinecap="round" /></svg>
        <div><span className="cf-card-k">놓친 다음 날 다시 돌아온 날</span><span className="cf-recover-n"><b className="cf-serif">3</b> / 4번</span></div>
      </div>
      <div className="cf-card cf-suggest cf-s5">
        <div className="cf-card-head"><span className="cf-sand">다음 30일 제안</span><span className="cf-tag">기록 예시</span></div>
        <p>‘아침 물 한 잔’은 이제 자리잡았어요.<br />화요일엔 스트레칭을 하나 더 해볼까요?</p>
        <div className="cf-suggest-acts" aria-hidden="true"><span>이어서 해보기</span><span>다르게 바꾸기</span></div>
      </div>
      <div className="cf-loopline cf-s5"><MiniLoop /><p>만들고, 발견하고, 다시 단단하게.<br />30일마다 한 바퀴씩 내 습관이 자라요.</p></div>
    </>;
    body = <>
      <div className="cf-body cf-story" key={page} data-dir={pageDir > 0 ? "next" : "prev"}
        onTouchStart={event => { const t = event.touches[0]; swipe.current = { x: t.clientX, y: t.clientY }; }}
        onTouchEnd={event => { const s = swipe.current; swipe.current = null; if (!s) return; const t = event.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y; if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.3) return; turn(dx < 0 ? 1 : -1); }}>
        {heading(story.k, story.t, ["mint", "blue", "sand"][page])}
        <p className="cf-hand cf-s3">{story.d}</p>
        {visual}
      </div>
      <div className="cf-actions"><button type="button" className="cf-btn cf-btn-go" onClick={() => turn(1)}>{page < 2 ? "다음" : "나도 시작할래요"}<span className="cf-btn-arrow"><Arrow /></span></button></div>
    </>;
  } else if (step === "name") {
    body = <form onSubmit={submitName} className="cf-step">
      <div className="cf-body">
        {heading("반가워요", "어떻게 불러드릴까요?")}
        <div className="cf-name cf-s4" data-filled={shownName ? "" : undefined}>
          <label htmlFor="cf-name" className="cf-k">이름</label>
          <input id="cf-name" className="cf-field cf-field-name" type="text" autoComplete="given-name" enterKeyHint="next" maxLength={NAME_MAX} placeholder="이름" value={name} onChange={event => { setName(event.target.value); persist({ step: "name", name: event.target.value }); }} />
        </div>
        <div className="cf-preview cf-s5">
          <span className="cf-k">홈 미리보기</span>
          <div className="cf-mini-home" aria-hidden="true">
            <span className="cf-mini-date">{fullDate(today)}</span>
            <span className="cf-mini-greet" key={shownName}>{shownName ? `${shownName}님, ${greeting()}` : greeting()}</span>
            <span className="cf-mini-bars"><i /><i /><i /></span>
          </div>
        </div>
      </div>
      <div className="cf-actions"><button type="submit" className="cf-btn" disabled={!name.trim()}>{shownName ? `${shownName}님, 반가워요` : "계속"}</button></div>
    </form>;
  } else if (step === "habits") {
    const group = FOCUS.find(item => item.key === focus) ?? FOCUS[0];
    const own = habits.filter(label => !FOCUS.some(item => item.habits.includes(label)));
    body = <>
      <div className="cf-body">
        {heading(`Day 1 · ${Number(today.slice(5, 7))}월 ${Number(today.slice(8, 10))}일`, "어떤 습관부터 키워볼까요?")}
        <div className="cf-focus cf-s4" role="tablist" aria-label="분야" onKeyDown={event=>{const keys=['ArrowLeft','ArrowRight','Home','End'];if(!keys.includes(event.key))return;event.preventDefault();const i=FOCUS.findIndex(item=>item.key===focus),n=event.key==='Home'?0:event.key==='End'?FOCUS.length-1:(i+(event.key==='ArrowRight'?1:-1)+FOCUS.length)%FOCUS.length;setFocus(FOCUS[n].key);event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[n]?.focus();}}>
          {FOCUS.map(item => <button key={item.key} type="button" role="tab" id={`cf-focus-${item.key}`} aria-controls="cf-habit-group" tabIndex={item.key===focus?0:-1} aria-selected={item.key === focus} className="cf-focus-tab" onClick={() => setFocus(item.key)}>{item.label}{item.habits.some(label => habits.includes(label)) && <i aria-hidden="true" />}</button>)}
        </div>
        <div id="cf-habit-group" className="cf-habits cf-s4" role="tabpanel" aria-labelledby={`cf-focus-${group.key}`} aria-label={`${group.label} 습관`} key={group.key}>
          {[...group.habits, ...own].map((label, i) => <button key={label} type="button" className="cf-habit" style={{ ["--i" as string]: i }} aria-pressed={habits.includes(label)} disabled={!habits.includes(label) && habits.length >= HABIT_MAX} onClick={() => toggleHabit(label)}>
            <span className="cf-habit-ico"><HabitIcon label={label} size={18} /></span><span className="cf-habit-label">{label}</span>{habits.includes(label) && <span className="cf-habit-on"><Check /></span>}
          </button>)}
        </div>
        <form className="cf-add cf-s4" onSubmit={event => { event.preventDefault(); addDraft(); }}>
          <label htmlFor="cf-habit" className="cf-sr">직접 입력</label>
          <input id="cf-habit" className="cf-field cf-field-sm" type="text" placeholder="직접 쓰기" enterKeyHint="done" maxLength={HABIT_LEN} value={habitDraft} onChange={event => setHabitDraft(event.target.value)} />
          <button type="submit" className="cf-mini" disabled={!habitDraft.trim() || habits.length >= HABIT_MAX}>추가</button>
        </form>
        <div className="cf-tray cf-s5">
          <div className="cf-tray-head"><span>나의 첫 30일</span><span><b>{habits.length}</b> / {HABIT_MAX}</span></div>
          <div className="cf-tray-list">{habits.length ? habits.map(label => <span key={label} className="cf-tray-chip">{label}</span>) : <span className="cf-tray-chip" data-empty="">—</span>}</div>
        </div>
      </div>
      <div className="cf-actions">
        <button type="button" className="cf-btn" disabled={!habits.length || saving} aria-busy={saving || undefined} onClick={() => void startHabits()}>{saving ? <><Spinner />준비하는 중</> : habits.length ? `${habits.length}개로 시작하기` : "첫 습관을 골라주세요"}</button>
        {error?.step === "habits" && <p className="cf-error" role="alert">{error.text}</p>}
      </div>
    </>;
  } else if (step === "week") {
    body = <form onSubmit={event => void saveWeek(event)} className="cf-step">
      <div className="cf-body">
        {heading("이번 주 컨셉", <>어떤 한 주로<br />만들어 볼까요?</>, "peach")}
        <div className="cf-seg cf-s4" role="radiogroup" aria-label="주 선택">
          {(["this", "next"] as const).map(key => { const start = key === "next" ? nextWeek : thisWeek; return <button key={key} type="button" role="radio" aria-checked={when === key} className="cf-seg-btn" onClick={() => setWhen(key)}><span>{key === "next" ? "다음 주" : "이번 주"}</span><small>{md(start)} – {md(addDays(start, 6))}</small></button>; })}
        </div>
        <div className="cf-week-box cf-s4">
          <label htmlFor="cf-week" className="cf-sr">{weekWord} 컨셉</label>
          <input id="cf-week" key={WEEK_IDEAS.includes(week) ? week : "own"} className="cf-field cf-field-week" type="text" placeholder="한 단어도 좋아요" enterKeyHint="next" maxLength={WEEK_LEN} value={week} onChange={event => setWeek(event.target.value)} />
        </div>
        <div className="cf-ideas cf-s4" role="group" aria-label="추천">
          {WEEK_IDEAS.map((idea, i) => <CloudChip key={idea} label={idea} index={i} on={week === idea} onPick={() => setWeek(idea)} />)}
        </div>
        <div className="cf-preview cf-s5">
          <span className="cf-k">홈에 이렇게 보여요</span>
          <div className="cf-week-card" aria-hidden="true">
            <span className="cf-week-ico"><Compass /></span>
            <span className="cf-week-t"><small>{shownName ? `${shownName}님의 ${weekWord}` : weekWord}</small><b key={week.trim()}>{week.trim() || "—"}</b></span>
            <span className="cf-week-left">{when === "next" ? `${md(nextWeek)}부터` : `${daysLeft}일 남음`}</span>
          </div>
        </div>
      </div>
      <div className="cf-actions">
        <button type="submit" className="cf-btn" disabled={!week.trim() || saving} aria-busy={saving || undefined}>{saving ? <><Spinner />저장하는 중</> : "이 컨셉으로 할게요"}</button>
        {error?.step === "week" && <p className="cf-error" role="alert">{error.text}</p>}
      </div>
    </form>;
  } else if (step === "connect") {
    // Optional, explicitly initiated connections after the saved setup.
    body = <>
      <div className="cf-body">
        {heading("패턴을 더 또렷하게", "무엇과 함께 볼까요?", "blue")}
        <ul className="cf-conn cf-s4">
          <li className="cf-conn-row" data-done={place === "done" || undefined}>
            <span className="cf-conn-ico" data-tone="sand" aria-hidden="true">{ICONS.place}</span>
            <span className="cf-conn-text"><b>날씨</b><span>맑은 날·비 오는 날 패턴</span></span>
            {place === "done" ? <span className="cf-conn-done"><Check />켜짐</span>
              : <button type="button" className="cf-mini cf-conn-btn" disabled={local||place === "busy"} aria-busy={place === "busy" || undefined} onClick={() => void askPlace()}>{local?"로그인 후 설정":place === "busy" ? <Spinner /> : "허용"}</button>}
          </li>
          <li className="cf-conn-row" data-done={calendar === "done" || undefined}>
            <span className="cf-conn-ico" data-tone="blue" aria-hidden="true">{ICONS.calendar}</span>
            <span className="cf-conn-text"><b>Google 캘린더</b><span>바쁜 날에도 지켰는지</span></span>
            {calendar === "done" ? <span className="cf-conn-done"><Check />연결됨</span>
              : <button type="button" className="cf-mini cf-conn-btn" disabled={local||calendar === "busy"} aria-busy={calendar === "busy" || undefined} onClick={connectCalendar}>{local?"로그인 후 연결":calendar === "busy" ? <Spinner /> : "연결"}</button>}
          </li>
        </ul>
        {error?.step === "connect" && <p className="cf-error cf-s4" role="alert">{error.text}</p>}
        <div className="cf-glow cf-s5"><span className="cf-k">Day 14에 이렇게 보여요</span><p>“비 오는 아침엔 스트레칭이 더 잘 지켜져요”</p></div>
      </div>
      <div className="cf-actions"><button type="button" className="cf-btn cf-btn-go" disabled={saving} onClick={() => void finish()}>시작하기<span className="cf-btn-arrow"><Arrow /></span></button></div>
    </>;
  } else {
    const start = summary?.start ?? today, items = summary ? summary.items : habits;
    const dayN = Math.min(30, Math.max(1, dayDiff(start, today) + 1));
    const ahead = [
      { date: today, label: "첫 칸 채우기", when: "오늘" },
      { date: addDays(start, 3), label: "달성률 흐름", when: "Day 4" },
      ...(weekSaved && week.trim() ? [{ date: addDays(chosenWeek, 6), label: `${weekWord} 돌아보기`, when: `${md(addDays(chosenWeek, 6))} 일요일` }] : []),
      { date: addDays(start, 13), label: "요일·날씨 패턴", when: "Day 14" },
      { date: addDays(start, 29), label: "다음 30일 제안", when: "Day 30" },
    ].filter((row, i) => i === 0 || row.date > today).sort((a, b) => a.date.localeCompare(b.date));
    body = <>
      <div className="cf-body cf-ready">
        <p className="cf-ready-day cf-s1"><b className="cf-serif">Day {dayN}</b><span>{fullDate(today)}</span></p>
        <h1 tabIndex={-1} className="cf-title cf-kr cf-s2">{shownName ? <>{shownName}님의 30일이<br />시작됐어요</> : <>나의 30일이<br />시작됐어요</>}</h1>
        <div className="cf-card cf-s4">
          <div className="cf-cells" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} data-past={i < dayN - 1 || undefined} data-today={i === dayN - 1 || undefined} />)}</div>
          {items.length > 0 && <ul className="cf-rows">
            {items.slice(0, 6).map(label => <li key={label}><span className="cf-row-ico"><HabitIcon label={label} size={16} /></span><span className="cf-row-t">{label}</span><span className="cf-tick" /></li>)}
          </ul>}
        </div>
        {weekSaved && week.trim() && <div className="cf-week-card cf-s4"><span className="cf-week-ico"><Compass /></span><span className="cf-week-t"><small>{weekWord}</small><b>{week.trim()}</b></span></div>}
        <div className="cf-ahead cf-s5">
          <span className="cf-k">앞으로 열리는 것</span>
          <ol>{ahead.map((row, i) => <li key={row.label} style={{ ["--i" as string]: i }} data-now={i === 0 || undefined} data-tone={i === 0 ? "mint" : i === ahead.length - 1 ? "sand" : "blue"}><span>{row.label}</span><small>{row.when}</small></li>)}</ol>
        </div>
      </div>
      <div className="cf-actions"><button type="button" className="cf-btn cf-btn-go" onClick={() => window.location.assign(local?"/guest":"/")}>첫 하루 시작하기<span className="cf-btn-arrow"><Arrow/></span></button></div>
    </>;
  }

  return (
    <div className="cf-root" data-onboarding-step={step} lang="ko" data-private-shell-loading={ready ? undefined : ""} data-sunny={place === "done" || undefined}>
      <div className="cf-sky" aria-hidden="true"><i className="cf-orb" /><svg className="cf-grain"><filter id="cf-grain-f"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter="url(#cf-grain-f)" /></svg></div>
      <main className="cf-main" data-leaving={leaving ? "" : undefined} key={step}>
        {top}
        {error?.step===step&&step!=="habits"&&step!=="week"&&step!=="connect"&&<p className="cf-error" role="alert">{error.text}</p>}
        {loadFailed?<div className="cf-body"><button type="button" className="cf-btn" onClick={()=>location.reload()}>다시 불러오기</button></div>:body}
      </main>
    </div>
  );
}
