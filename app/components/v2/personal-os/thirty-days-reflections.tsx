"use client";
import { useEffect, useId, useRef, useState } from "react";
import { CaretRight, NotePencil } from "@phosphor-icons/react/ssr";
import ReflectionMonthCalendar from "./reflection-month-calendar";
import DateChip from "../date-chip";
import {isIsoDate} from "@/lib/integrations/calendar.mjs";
import {useT} from "../settings/preferences";
import { thirtyDaysApi, type ThirtyDayView } from "./thirty-days-data";

// Intended Korean (user request 2026-11-15): Insights shows the day reflections written so far.
type Entry = { date: string; day: number; body: string };
export type ReflectionSaved = (date:string,reflection:ThirtyDayView["reflection"])=>void;
type State = { kind: "idle" } | { kind: "loading" } | { kind: "error" } | { kind: "ready"; entries: Entry[] };


/**
 * 회고 모아보기: one read of GET …/reflections (30D-READ-01), only once the section scrolls into view.
 * The day shown in the log is taken from `view`, so an edit there appears here without another read.
 */
export default function ThirtyDaysReflections({ view, today, from, refreshKey, onOpenDay, onReflectionSaved, browseDate=null, onBrowseDate=()=>{} }: { view: ThirtyDayView; today: string; from: string | null; refreshKey: number; onOpenDay: (date: string) => void; onReflectionSaved?: ReflectionSaved; browseDate?:string|null; onBrowseDate?:(date:string|null)=>void }) {
  const { experiment } = view;
  const t=useT(),editorId=useId(),trigger=useRef<HTMLButtonElement|null>(null),input=useRef<HTMLTextAreaElement|null>(null);
  const [editing,setEditing]=useState(false),[draft,setDraft]=useState(""),[saving,setSaving]=useState(false),[failed,setFailed]=useState(false);
  const retry=useRef(new Map<string,{body:string;id:string}>()),drafts=useRef(new Map<string,string>()),busy=useRef(false);
  const [editorDate,setEditorDate]=useState(today);
  const yesterday=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
  const canEditSelected=editorDate>=yesterday&&editorDate<=today&&editorDate>=experiment.startDate&&editorDate<=experiment.endDate;
  const canWrite=today>=experiment.startDate&&today<=experiment.endDate;
  const label=(date:string)=>new Intl.DateTimeFormat(t('en-US','ko-KR'),{month:'numeric',day:'numeric',weekday:'short',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
  const dateDraftKey=(date:string)=>`curlio-30days:reflection:${experiment.id}:${date}`;
  const [state, setState] = useState<State>({ kind: "idle" });
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const section = useRef<HTMLElement | null>(null);
  const wanted = useRef(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = section.current; if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(timer);
    }
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setVisible(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    if (!wanted.current) setState({ kind: "loading" });
    wanted.current = true;
    // One read for every written reflection in the experiment (30D-READ-01), newest first.
    thirtyDaysApi.reflections(experiment.id)
      .then(r => { if (alive) setState({ kind: "ready", entries: r.reflections.filter(x => x.body.trim()).map(x => ({ date: x.date, day: x.dayNumber, body: x.body })) }); })
      .catch(() => { if (alive) setState(s => s.kind === "ready" ? s : { kind: "error" }); });
    return () => { alive = false; };
  }, [visible, refreshKey, experiment.id, experiment.startDate, experiment.endDate, today]);

  // The log's current day wins over what was read (it may have just been edited).
  const allEntries = state.kind === "ready" ? [
    ...state.entries.filter(e => e.date !== view.date),
    ...(view.reflection.body.trim() ? [{ date: view.date, day: view.experiment.dayNumber, body: view.reflection.body }] : []),
  ].sort((a, b) => b.date.localeCompare(a.date)) : [];
  const entries=allEntries.filter(e=>browseDate?e.date===browseDate:(!from||e.date>=from));
  const calendarDates=new Set(allEntries.map(e=>e.date));

  const todayEntry=allEntries.find(e=>e.date===today),selectedEntry=allEntries.find(e=>e.date===editorDate);
  const valueFor=(date:string)=>{let body=allEntries.find(e=>e.date===date)?.body??"";if(date>=yesterday&&date<=today){try{body=localStorage.getItem(dateDraftKey(date))??body;}catch{}}return body;};
  const begin=()=>{onBrowseDate(today);setEditorDate(today);setDraft(drafts.current.get(today)??valueFor(today));setFailed(false);setEditing(true);};
  const selectDate=(date:string)=>{
    if(busy.current||!isIsoDate(date)||date<experiment.startDate||date>experiment.endDate||date>today)return;
    drafts.current.set(editorDate,draft);setEditorDate(date);setDraft(drafts.current.get(date)??valueFor(date));setFailed(false);onBrowseDate(date);
  };
  useEffect(()=>{if(editing)input.current?.focus({preventScroll:true});},[editing]);
  const browse=(date:string|null)=>{if(saving)return;if(date&&editing)selectDate(date);else onBrowseDate(date);};
  const cancel=()=>{drafts.current.delete(editorDate);retry.current.delete(editorDate);setEditing(false);setFailed(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));};
  const save=async()=>{
    if(busy.current||!canEditSelected||state.kind!=="ready")return;
    const targetDate=editorDate,draftKey=dateDraftKey(targetDate),previous=retry.current.get(targetDate);
    const attempt=previous?.body===draft?previous:{body:draft,id:crypto.randomUUID()};retry.current.set(targetDate,attempt);busy.current=true;setSaving(true);setFailed(false);
    try{
      const saved=await thirtyDaysApi.reflection(experiment.id,targetDate,attempt.body,attempt.id);
      // Update only this collection and the log; no shared refresh or presentation visit.
      setState(current=>current.kind==="ready"?{kind:"ready",entries:[...current.entries.filter(e=>e.date!==targetDate),...(saved.body.trim()?[{date:targetDate,day:Math.floor((Date.parse(targetDate)-Date.parse(experiment.startDate))/86400000)+1,body:saved.body}]:[])]}:current);
      try{if(saved.body)localStorage.setItem(draftKey,saved.body);else localStorage.removeItem(draftKey);}catch{}
      onReflectionSaved?.(targetDate,saved);retry.current.delete(targetDate);drafts.current.delete(targetDate);setEditing(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
    }catch{try{localStorage.setItem(draftKey,attempt.body);}catch{}setFailed(true);}finally{busy.current=false;setSaving(false);}
  };

  return <section ref={section} className="v2-panel v2-30d-panel" aria-labelledby="ins-notes" aria-busy={state.kind === "loading" || undefined}>
    <div className="v2-30d-section-head"><h2 id="ins-notes" className="v2-30d-h2"><span className="v2-30d-ico" data-tone="amber" aria-hidden="true"><NotePencil size={15} weight="duotone" /></span>{t("Reflections","회고 모아보기")}</h2>
      <div className="insight-notes-actions">{state.kind === "ready" && <span className="v2-30d-sub v2-num">{t(`${entries.length} days`,`${entries.length}일`)}</span>}{canWrite&&<button ref={trigger} type="button" className="v2-btn v2-btn-soft insight-notes-write" disabled={state.kind!=="ready"||saving} aria-expanded={editing} aria-controls={editorId} onClick={()=>editing?input.current?.focus():begin()}>{todayEntry?t("Edit today","오늘 수정"):t("Write today","오늘의 회고")}</button>}</div></div>
    <ReflectionMonthCalendar start={experiment.startDate} end={experiment.endDate} today={today} dates={calendarDates} selected={browseDate} onSelect={browse} disabled={saving||state.kind!=="ready"}/>
    {editing&&<form id={editorId} className="insight-notes-editor" onSubmit={e=>{e.preventDefault();void save();}} data-no-swipe="true">
      <div className="insight-notes-editor-head"><label htmlFor={`${editorId}-input`}>{editorDate===today?t("Today’s reflection","오늘의 회고"):editorDate===yesterday?t("Yesterday’s reflection","어제의 회고"):t("Reflection","회고")}{!canEditSelected&&<small>{t("Read only","읽기 전용")}</small>}</label><DateChip label={t("Reflection date","회고 날짜")} value={editorDate} onChange={selectDate} min={experiment.startDate} max={experiment.endDate<today?experiment.endDate:today} clearable={false} disabled={saving}/></div>
      <textarea ref={input} id={`${editorId}-input`} className="v2-control" rows={4} maxLength={5000} readOnly={!canEditSelected} disabled={saving} value={draft} onChange={e=>{setDraft(e.target.value);setFailed(false);}} placeholder={canEditSelected?t("What stayed with you?","마음에 남은 순간을 적어 보세요."):t("No reflection for this day.","이날 남긴 회고가 없어요.")}/>
      {failed&&<p role="alert">{t("Couldn’t save. Your draft is still here.","저장하지 못했어요. 작성한 내용은 그대로 있어요.")}</p>}
      <div className="v2-form-actions"><button type="button" className="v2-btn" disabled={saving} onClick={cancel}>{canEditSelected?t("Cancel","취소"):t("Close","닫기")}</button>{!canEditSelected?<button type="button" className="v2-btn v2-btn-soft" onClick={()=>selectDate(today)}>{t("Today","오늘")}</button>:<button type="submit" className="v2-btn v2-btn-primary" disabled={saving||draft===(selectedEntry?.body??"")}>{saving?t("Saving…","저장 중…"):failed?t("Try again","다시 시도"):t("Save","저장")}</button>}</div>
    </form>}
    {(state.kind === "idle" || state.kind === "loading") && <div className="v2-30d-notes-skel" aria-hidden="true"><span /><span /></div>}
    {state.kind === "error" && <p className="v2-30d-hint" role="alert">{t("Couldn’t load reflections.","회고를 불러오지 못했어요.")} <button type="button" className="v2-link-btn" onClick={() => { wanted.current = false; setVisible(false); window.setTimeout(() => setVisible(true), 0); }}>{t("Try again","다시 시도")}</button></p>}
    {state.kind === "ready" && !editing && entries.length === 0 && <p className="v2-30d-hint">{browseDate?t("No reflection for this day.","이날 남긴 회고가 없어요."):from?t("No reflections in this period.","이 기간에 남긴 회고가 없어요."):t("No reflections yet.","아직 남긴 회고가 없어요.")}</p>}
    {entries.length > 0 && <ol className="v2-30d-notes">{entries.map(entry => {
      const long = entry.body.length > 120 || entry.body.split("\n").length > 4, expanded = open.has(entry.date);
      return <li key={entry.date} className="v2-30d-note">
        <button type="button" className="v2-30d-note-date" onClick={() => onOpenDay(entry.date)} aria-label={t(`View ${label(entry.date)} record`,`${label(entry.date)} 기록 보기`)}>
          <span className="v2-num">{label(entry.date)}</span><span className="v2-30d-note-day v2-num">Day {entry.day}</span><CaretRight size={12} weight="bold" aria-hidden="true" />
        </button>
        <p className="v2-30d-note-body" data-clamped={long && !expanded || undefined}>{entry.body}</p>
        {long && <button type="button" className="v2-link-btn v2-30d-note-more" aria-expanded={expanded} onClick={() => setOpen(s => { const n = new Set(s); if (n.has(entry.date)) n.delete(entry.date); else n.add(entry.date); return n; })}>{expanded?t("Less","접기"):t("More","더 보기")}</button>}
      </li>;
    })}</ol>}
  </section>;
}
