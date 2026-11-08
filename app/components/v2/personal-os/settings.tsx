"use client";
import {useEffect,useRef,useState} from 'react';
import type {Habit,PersonalOsAdapter} from './types';

/** Uses the existing Curlio controls; rules never rewrite dated outcomes. */
export function ExperimentManagement({adapter,habits,mode,onChange}:{adapter:PersonalOsAdapter;habits:Habit[];mode:'habits'|'recurrences';onChange:()=>void}) {
 const [selected,setSelected]=useState(''),[name,setName]=useState(''),[slot,setSlot]=useState('allday'),[frequency,setFrequency]=useState('daily');
 const [rules,setRules]=useState<Array<{id:string;title:string;frequency:string;active:boolean}>>([]),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const pending=useRef<{body:string;id:string}|null>(null);
 const idFor=(value:unknown)=>{const body=JSON.stringify(value);if(pending.current?.body!==body)pending.current={body,id:crypto.randomUUID()};return pending.current.id;};
 useEffect(()=>{if(mode==='recurrences')adapter.getRecurrences().then(setRules,()=>setError('Couldn’t load repeat rules.'));},[adapter,mode]);
 const save=async()=>{setSaving(true);setError('');try {
  if(mode==='habits'){const habit=habits.find(h=>h.id===selected);if(!habit)throw Error('Choose a habit.');const value={name,slot,order:habit.order};await adapter.updateHabit(selected,value,idFor(value));}
  else {const meta=adapter.getSession();if(!meta)throw Error('Reload first.');const value={title:name,frequency,interval:1,startDate:meta.today,weekdays:[new Date(meta.today+'T00:00:00Z').getUTCDay()]};await adapter.createRecurrence(value,idFor(value));setRules(await adapter.getRecurrences());}
  pending.current=null;setName('');onChange();
 }catch{setError('Couldn’t save. Your input is kept; try again.');}finally{setSaving(false);}};
 return <details className="v2-panel" style={{padding:16}}><summary className="v2-label" style={{minHeight:44,display:"flex",alignItems:"center",cursor:"pointer"}}>{mode==='habits'?'Edit a habit':'Repeat rules'}</summary>
  <form className="v2-pos-sheet-form" onSubmit={e=>{e.preventDefault();void save();}}>
   {mode==='habits'&&<label className="v2-label">Habit to edit<select aria-label="Habit to edit" className="v2-control" value={selected} onChange={e=>{setSelected(e.target.value);const h=habits.find(h=>h.id===e.target.value);setName(h?.name??'');setSlot(h?.slot??'allday');}}><option value="">Choose a habit</option>{habits.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}</select></label>}
   <label className="v2-label">{mode==='habits'?'Habit name':'Repeat task title'}<input className="v2-control" aria-label={mode==='habits'?'Habit name':'Repeat task title'} value={name} maxLength={300} onChange={e=>setName(e.target.value)}/></label>
   {mode==='habits'?<label className="v2-label">When<select aria-label="Habit time" className="v2-control" value={slot} onChange={e=>setSlot(e.target.value)}>{['morning','allday','evening'].map(v=><option key={v}>{v}</option>)}</select></label>:<label className="v2-label">Frequency<select aria-label="Frequency" className="v2-control" value={frequency} onChange={e=>setFrequency(e.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>}
   {error&&<p role="alert">{error}</p>}<button className="v2-btn v2-btn-primary" disabled={saving||!name.trim()||(mode==='habits'&&!selected)}>{saving?'Saving…':'Save settings'}</button>
  </form>
  {mode==='recurrences'&&rules.map(rule=><div className="v2-pos-switch-row" key={rule.id}><span>{rule.title} · {rule.frequency}</span><button type="button" className="v2-btn" disabled={saving} aria-label={(rule.active?'Pause ':'Resume ')+rule.title} onClick={async()=>{setSaving(true);try{await adapter.updateRecurrence(rule.id,{active:!rule.active},idFor({id:rule.id,active:!rule.active}));pending.current=null;setRules(await adapter.getRecurrences());onChange();}catch{setError('Couldn’t change this rule. Try again.');}finally{setSaving(false);}}}>{rule.active?'Pause':'Resume'}</button></div>)}
 </details>;
}
