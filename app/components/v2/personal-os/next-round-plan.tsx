"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowRight,Plus,Trash} from 'lucide-react';
import {addDays} from '@/lib/personal-os/model.mjs';
import {challengesApi,challengeHref} from './thirty-days-data';
import {useT} from '../settings/preferences';
type Candidate={id:string;label:string;weekdays?:number};
type Submission={id:string;body:{title:string;start:string;end:string;items:Array<{label:string;weekdays?:number}>}};
type Draft={version:1;mutationId:string;items:Candidate[];title:string;length:number;start:string;submission?:Submission;createdId?:string};
const validDate=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const key=(id:string)=>`curlio:next-round:v1:${id}`;
export function readRoundDraft(id:string):Draft|null{try{const d=JSON.parse(localStorage.getItem(key(id))??'null');if(d?.version!==1||!Array.isArray(d.items)||typeof d.mutationId!=='string'||typeof d.title!=='string'||!validDate(d.start)||![30,60,90].includes(d.length))return null;if(d.submission&&(!d.submission.body||typeof d.submission.id!=='string'||typeof d.submission.body.title!=='string'||!validDate(d.submission.body.start)||!validDate(d.submission.body.end)||!Array.isArray(d.submission.body.items)))delete d.submission;return {...d,items:d.items.filter((i:Candidate)=>typeof i.id==='string'&&typeof i.label==='string').slice(0,12)};}catch{return null;}}
export function roundDraftCount(id:string){return readRoundDraft(id)?.items.length??0;}
const write=(id:string,d:Draft)=>{localStorage.setItem(key(id),JSON.stringify(d));window.dispatchEvent(new Event('curlio-next-round'));};
export default function NextRoundPlan({projectId,name,today,endDate,items,seedItemId,onClose}:{projectId:string;name:string;today:string;endDate:string;items:Candidate[];seedItemId?:string;onClose:()=>void}){
 const t=useT(),router=useRouter();
 const previous=/^(.*?) (?:Round (\d+)|(\d+)기)$/.exec(name),round=previous?Number(previous[2]??previous[3])+1:2;
 const fresh=():Draft=>({version:1,mutationId:crypto.randomUUID(),items:[],title:`${(previous?.[1]??name).slice(0,46)} ${t(`Round ${round}`,`${round}기`)}`,length:30,start:endDate>=today?addDays(endDate,1):today});
 const [draft,setDraft]=useState<Draft>(fresh);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[saveError,setSaveError]=useState(false),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[custom,setCustom]=useState('');
 useEffect(()=>{let d=readRoundDraft(projectId)??fresh();const seed=items.find(i=>i.id===seedItemId);if(seed&&!d.createdId&&!d.submission&&!d.items.some(i=>i.id===seed.id)&&d.items.length<12)d={...d,items:[...d.items,seed]};setDraft(d);setReady(true);setReview(Boolean(d.submission));try{write(projectId,d);}catch{setSaveError(true);}},[projectId]);
 const save=(next:Draft)=>{setDraft(next);setError('');try{write(projectId,next);setSaveError(false);}catch{setSaveError(true);}};
 const patch=(data:Partial<Draft>)=>save({...draft,...data});
 const add=(item:Candidate)=>{if(draft.items.length<12&&!draft.items.some(i=>i.id===item.id))patch({items:[...draft.items,item]});};
 const valid=draft.items.length>0&&draft.items.every(i=>i.label.trim().length>0&&i.label.trim().length<=80)&&new Set(draft.items.map(i=>i.label.trim().toLocaleLowerCase())).size===draft.items.length&&draft.title.trim().length>0&&draft.title.trim().length<=60&&validDate(draft.start)&&draft.start>=today&&[30,60,90].includes(draft.length);
 const roundHref=(id:string)=>{const start=draft.submission?.body.start??draft.start,end=draft.submission?.body.end??addDays(start,draft.length-1),date=today<start?start:today>end?end:today;return `${challengeHref(id)}&date=${date}&tab=insights`;};
 const start=async()=>{if(!valid||busy||saveError)return;const latest=readRoundDraft(projectId);if(latest&&latest.mutationId===draft.mutationId&&!latest.submission&&JSON.stringify([latest.items,latest.title,latest.start,latest.length])!==JSON.stringify([draft.items,draft.title,draft.start,draft.length])){setDraft(latest);setReview(false);setError(t('Your plan changed in another window. Review it again.','다른 창에서 계획이 바뀌었어요. 한 번 더 살펴봐 주세요.'));return;}const submission=draft.submission??latest?.submission??{id:draft.mutationId,body:{title:draft.title.trim(),start:draft.start,end:addDays(draft.start,draft.length-1),items:draft.items.map(i=>({label:i.label.trim(),...(i.weekdays===undefined?{}:{weekdays:i.weekdays})}))}};
  const pending={...draft,submission};try{write(projectId,pending);}catch{setSaveError(true);return;}setDraft(pending);setBusy(true);setError('');
  try{const made=await challengesApi.create(submission.body,submission.id);if(!made)throw new Error('unavailable');const complete={...pending,createdId:made.challenge.id};setDraft(complete);try{write(projectId,complete);}catch{/* the persisted mutation key can safely recover this success on retry */}router.push(roundHref(made.challenge.id));}
  catch(e){const status=(e as {status?:number}).status;if(status&&status>=400&&status<500&&status!==429){const editable={...draft,mutationId:crypto.randomUUID(),submission:undefined};save(editable);setReview(false);}setError(t('Could not start. Your plan is kept. Try again.','시작하지 못했어요. 담아둔 내용은 그대로예요. 다시 시도해 주세요.'));}finally{setBusy(false);}
 };
 if(!ready)return <p className="v2-meta" role="status">{t('Loading your plan…','담아둔 습관을 불러오는 중…')}</p>;
 if(draft.createdId)return <section className="next-round-plan"><h3>{t('Your next round is ready','다음 라운드가 준비됐어요')}</h3><p>{draft.title}</p><Link className="v2-btn v2-btn-primary" href={roundHref(draft.createdId)}>{t('Open round','라운드 열기')}<ArrowRight size={16}/></Link></section>;
 const locked=busy||Boolean(draft.submission);
 return <section className="next-round-plan" aria-label={t('Next round basket','다음 라운드 보관함')}>
  <header><div><span className="v2-meta">{review?t('Ready when you are','준비되면 시작해요'):t('Gather at your own pace','천천히 모아봐요')}</span><h3>{review?t('Review your next round','시작 전 살펴보기'):t('Saved habits','담아둔 습관')}</h3></div><span className="round-count v2-num">{draft.items.length}/12</span></header>
  <p className="round-draft-state">{t('Draft · this device','이 기기 · 임시 저장')}</p>
  {saveError&&<p role="alert">{t('Could not save this draft. Check storage and retry.','임시 저장을 할 수 없어요. 저장 공간을 확인한 뒤 다시 시도해 주세요.')} <button type="button" className="v2-btn" onClick={()=>save(draft)}>{t('Retry saving','다시 저장')}</button></p>}
  {error&&<p role="alert">{error}</p>}
  {draft.items.length?<ul className="round-candidates">{draft.items.map(item=><li key={item.id}>{review?<span>{item.label}</span>:<input aria-label={t(`Next habit: ${item.label}`,`다음 습관: ${item.label}`)} value={item.label} maxLength={80} disabled={locked} onChange={e=>patch({items:draft.items.map(i=>i.id===item.id?{...i,label:e.target.value}:i)})}/>}<button type="button" className="v2-icon-btn" disabled={locked} aria-label={t(`Remove ${item.label}`,`${item.label} 빼기`)} onClick={()=>patch({items:draft.items.filter(i=>i.id!==item.id)})}><Trash size={16}/></button></li>)}</ul>:<p className="v2-meta">{t('Save a habit for your next round.','다음에도 이어갈 습관을 담아보세요.')}</p>}
  {!review&&<>
   <details className="round-more"><summary>{t('Add from this round','이번 라운드에서 더 담기')}</summary><ul>{items.filter(i=>!draft.items.some(d=>d.id===i.id)).map(item=><li key={item.id}><span>{item.label}</span><button className="v2-icon-btn" type="button" disabled={locked||draft.items.length>=12} aria-label={t(`Save ${item.label}`,`${item.label} 담기`)} onClick={()=>add(item)}><Plus size={17}/></button></li>)}</ul></details>
   <form className="round-add" onSubmit={e=>{e.preventDefault();const label=custom.replace(/\s+/g,' ').trim();if(label&&label.length<=80&&!draft.items.some(i=>i.label.trim()===label)){add({id:crypto.randomUUID(),label});setCustom('');}}}><input aria-label={t('New habit','새 습관')} placeholder={t('A new small habit','새로운 작은 습관')} value={custom} maxLength={80} disabled={locked} onChange={e=>setCustom(e.target.value)}/><button className="v2-icon-btn" type="submit" aria-label={t('Add habit','습관 담기')} disabled={locked||draft.items.length>=12||!custom.trim()}><Plus size={18}/></button></form>
  </>}
  {review&&<div className="round-review-fields"><label>{t('Round name','라운드 이름')}<input value={draft.title} maxLength={60} disabled={locked} onChange={e=>patch({title:e.target.value})}/></label><label>{t('Start date','시작일')}<input type="date" value={draft.start} min={today} disabled={locked} onChange={e=>patch({start:e.target.value})}/></label><div className="round-lengths" role="group" aria-label={t('Round length','라운드 기간')}>{[30,60,90].map(n=><button type="button" key={n} disabled={locked} aria-pressed={draft.length===n} onClick={()=>patch({length:n})}>{n}{t(' days','일')}</button>)}</div><p className="v2-meta">{draft.start} — {validDate(draft.start)?addDays(draft.start,draft.length-1):'—'}</p></div>}
  {review&&!valid&&<p role="alert">{t('Check habit names, dates and duplicate habits.','습관 이름과 시작일, 중복된 습관을 확인해 주세요.')}</p>}
  <footer><button type="button" className="v2-btn" disabled={busy||(review&&locked)} onClick={()=>review?setReview(false):onClose()}>{review?t('Back to habits','습관 다시 살펴보기'):t('Keep gathering','계속 모으기')}</button><button type="button" className="v2-btn v2-btn-primary" disabled={saveError||busy||!draft.items.length||(review&&!valid)} onClick={()=>review?void start():setReview(true)}>{busy?t('Starting…','시작하는 중…'):review?t('Start this round','이 라운드 시작'):t('Review before starting','시작 전 검토')}<ArrowRight size={16}/></button></footer>
 </section>;
}
