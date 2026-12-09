"use client";
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowRight,Plus,Trash} from 'lucide-react';
import {addDays} from '@/lib/personal-os/model.mjs';
import {TARGET_RATE} from '@/lib/personal-os/thirty-days-insights.mjs';
import {FOCUS} from './habit-ideas';
import {ItemIcon} from './item-icon';
import {challengesApi,challengeHref,thirtyDaysApi} from './thirty-days-data';
import {useT} from '../settings/preferences';
type Candidate={id:string;label:string;weekdays?:number};
type Submission={id:string;body:{title:string;start:string;end:string;items:Array<{label:string;weekdays?:number}>}};
type Draft={version:1;mutationId:string;items:Candidate[];title:string;length:number;start:string;submission?:Submission;createdId?:string};
const validDate=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const key=(id:string)=>`curlio:next-round:v1:${id}`;
export function readRoundDraft(id:string):Draft|null{try{const d=JSON.parse(localStorage.getItem(key(id))??'null');if(d?.version!==1||!Array.isArray(d.items)||typeof d.mutationId!=='string'||typeof d.title!=='string'||!validDate(d.start)||![30,60,90].includes(d.length))return null;if(d.submission&&(!d.submission.body||typeof d.submission.id!=='string'||typeof d.submission.body.title!=='string'||!validDate(d.submission.body.start)||!validDate(d.submission.body.end)||!Array.isArray(d.submission.body.items)))delete d.submission;return {...d,items:d.items.filter((i:Candidate)=>typeof i.id==='string'&&typeof i.label==='string').slice(0,12)};}catch{return null;}}
export function roundDraftCount(id:string){return readRoundDraft(id)?.items.length??0;}
const write=(id:string,d:Draft)=>{localStorage.setItem(key(id),JSON.stringify(d));window.dispatchEvent(new Event('curlio-next-round'));};
type Rate={itemId:string;rate:number|null};
const same=(a:string,b:string)=>a.replace(/\s+/g,' ').trim().toLocaleLowerCase()===b.replace(/\s+/g,' ').trim().toLocaleLowerCase();
/**
 * 다음 라운드 보관함 as a basket (2026-12-09, owner: "장바구니처럼 습관목록이나 추천목록"): what is saved sits on top with its
 * whole-round keep rate; below, shelves to add from — habits kept well this round, ones worth another try, and fresh starter
 * ideas by area. Adding moves a row up into the basket; nothing is created until the round starts.
 */
export default function NextRoundPlan({projectId,name,today,endDate,items,rates,seedItemId,onClose}:{projectId:string;name:string;today:string;endDate:string;items:Candidate[];rates?:Rate[];seedItemId?:string;onClose:()=>void}){
 const t=useT(),router=useRouter();
 const previous=/^(.*?) (?:Round (\d+)|(\d+)기)$/.exec(name),round=previous?Number(previous[2]??previous[3])+1:2;
 const fresh=():Draft=>({version:1,mutationId:crypto.randomUUID(),items:[],title:`${(previous?.[1]??name).slice(0,46)} ${t(`Round ${round}`,`${round}기`)}`,length:30,start:endDate>=today?addDays(endDate,1):today});
 const [draft,setDraft]=useState<Draft>(fresh);
 const plan=useRef<HTMLElement>(null),flight=useRef<{id:string;from:DOMRect;node:Node}|null>(null);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[saveError,setSaveError]=useState(false),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[custom,setCustom]=useState(''),[area,setArea]=useState(FOCUS[0].key),[adding,setAdding]=useState<string|null>(null);
 useEffect(()=>{let d=readRoundDraft(projectId)??fresh();const seed=items.find(i=>i.id===seedItemId);if(seed&&!d.createdId&&!d.submission&&!d.items.some(i=>i.id===seed.id)&&d.items.length<12)d={...d,items:[...d.items,seed]};setDraft(d);setReady(true);setReview(Boolean(d.submission));try{write(projectId,d);}catch{setSaveError(true);}},[projectId]);
 const save=(next:Draft)=>{setDraft(next);setError('');try{write(projectId,next);setSaveError(false);}catch{setSaveError(true);}};
 const patch=(data:Partial<Draft>)=>save({...draft,...data});
 const aim=(item:Candidate,from?:Element)=>{const icon=from?.closest('li')?.querySelector('.v2-item-icon');if(icon)flight.current={id:item.id,from:icon.getBoundingClientRect(),node:icon.cloneNode(true)};};
 const taken=(item:Candidate)=>draft.items.length>=12||draft.items.some(i=>i.id===item.id||same(i.label,item.label));
 // Once the round exists, 담기 adds the habit to that round right away (2026-12-09, owner: "보관함을 누르고 나서도 그 안에서
 // 추가할 수 있게"), through the existing add-item contract; the pocket shows it at once and gives it back if the write fails.
 const addToRound=async(item:Candidate,from?:Element)=>{const id=draft.createdId;if(!id||adding||taken(item))return;aim(item,from);const before=draft;setAdding(item.id);patch({items:[...draft.items,item]});
  try{await thirtyDaysApi.addItem(id,item.label.replace(/\s+/g,' ').trim(),crypto.randomUUID(),item.weekdays);}
  catch(e){save(before);setError((e as {status?:number}).status===409?t('It is already in the round, or the round is full.','이미 담긴 습관이거나 12개가 다 찼어요.'):t('Could not add it. Try again.','담지 못했어요. 다시 시도해 주세요.'));}
  finally{setAdding(null);}};
 const add=(item:Candidate,from?:Element)=>{if(draft.createdId){void addToRound(item,from);return;}if(taken(item))return;aim(item,from);patch({items:[...draft.items,item]});};
 // The started round is the source of truth: habits added or removed on its own page show here too.
 useEffect(()=>{const id=draft.createdId;if(!ready||!id)return;let live=true;
  thirtyDaysApi.day(id,draft.submission?.body.start??draft.start).then(v=>{if(!live)return;const list=(v.listItems??v.items).map(i=>draft.items.find(d=>same(d.label,i.label))??{id:i.id,label:i.label,...(i.weekdays===undefined?{}:{weekdays:i.weekdays})});if(JSON.stringify(list)!==JSON.stringify(draft.items))save({...draft,items:list});}).catch(()=>{/* keep the local record */});
  return()=>{live=false;};
 },[ready,draft.createdId]);
 // A saved habit's icon flies along an arc into its pocket in the tray, or into the start button's count when the tray
 // has scrolled away; the pocket pops as it lands (2026-12-09, owner: "재미요소도 있으면 좋겠는데 너무 단조로운 느낌").
 useEffect(()=>{
  const f=flight.current,root=plan.current;flight.current=null;
  if(!f||!root||matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='reduce')return;
  const pocket=root.querySelector<HTMLElement>(`.round-pocket[data-id="${CSS.escape(f.id)}"]`),badge=root.querySelector<HTMLElement>('.round-badge');
  const view=(root.closest('.v2-sheet')??document.documentElement).getBoundingClientRect(),footer=root.querySelector('footer')?.getBoundingClientRect();
  const inView=(el:HTMLElement|null)=>{if(!el)return false;const r=el.getBoundingClientRect();return r.top>=view.top&&r.bottom<=(footer?.top??view.bottom);};
  const target=inView(pocket)?pocket:badge;if(!target)return;
  const box=root.getBoundingClientRect(),to=target.getBoundingClientRect();
  const x0=f.from.left+f.from.width/2-box.left,y0=f.from.top+f.from.height/2-box.top,dx=to.left+to.width/2-box.left-x0,dy=to.top+to.height/2-box.top-y0;
  const cx=dx*.42,cy=Math.min(0,dy)-Math.min(120,40+Math.abs(dx)*.3);
  const frames=Array.from({length:17},(_,n)=>{const k=n/16,x=2*(1-k)*k*cx+k*k*dx,y=2*(1-k)*k*cy+k*k*dy,scale=k<.4?1+k*.9:1.36-(k-.4)*1.1;return {transform:`translate(-50%,-50%) translate(${x}px,${y}px) scale(${scale})`,opacity:k>.92?.6:1,offset:k};});
  const fly=document.createElement('span');fly.className='round-flyer';fly.setAttribute('aria-hidden','true');fly.style.left=`${x0}px`;fly.style.top=`${y0}px`;fly.appendChild(f.node);root.appendChild(fly);
  target.dataset.arriving='';
  const land=()=>{fly.remove();delete target.dataset.arriving;delete target.dataset.pop;void target.offsetWidth;target.dataset.pop='';};
  const a=fly.animate(frames,{duration:640,easing:'cubic-bezier(.45,.05,.35,1)'});a.onfinish=land;a.oncancel=land;
 },[draft.items]);
 const rateOf=(id:string)=>rates?.find(r=>r.itemId===id)?.rate??null;
 const valid=draft.items.length>0&&draft.items.every(i=>i.label.trim().length>0&&i.label.trim().length<=80)&&new Set(draft.items.map(i=>i.label.trim().toLocaleLowerCase())).size===draft.items.length&&draft.title.trim().length>0&&draft.title.trim().length<=60&&validDate(draft.start)&&draft.start>=today&&[30,60,90].includes(draft.length);
 const roundHref=(id:string)=>{const start=draft.submission?.body.start??draft.start,end=draft.submission?.body.end??addDays(start,draft.length-1),date=today<start?start:today>end?end:today;return `${challengeHref(id)}&date=${date}&tab=insights`;};
 const start=async()=>{if(!valid||busy||saveError)return;const latest=readRoundDraft(projectId);if(latest&&latest.mutationId===draft.mutationId&&!latest.submission&&JSON.stringify([latest.items,latest.title,latest.start,latest.length])!==JSON.stringify([draft.items,draft.title,draft.start,draft.length])){setDraft(latest);setReview(false);setError(t('Your plan changed in another window. Review it again.','다른 창에서 계획이 바뀌었어요. 한 번 더 살펴봐 주세요.'));return;}const submission=draft.submission??latest?.submission??{id:draft.mutationId,body:{title:draft.title.trim(),start:draft.start,end:addDays(draft.start,draft.length-1),items:draft.items.map(i=>({label:i.label.trim(),...(i.weekdays===undefined?{}:{weekdays:i.weekdays})}))}};
  const pending={...draft,submission};try{write(projectId,pending);}catch{setSaveError(true);return;}setDraft(pending);setBusy(true);setError('');
  try{const made=await challengesApi.create(submission.body,submission.id);if(!made)throw new Error('unavailable');const complete={...pending,createdId:made.challenge.id};setDraft(complete);try{write(projectId,complete);}catch{/* the persisted mutation key can safely recover this success on retry */}router.push(roundHref(made.challenge.id));}
  catch(e){const status=(e as {status?:number}).status;if(status&&status>=400&&status<500&&status!==429){const editable={...draft,mutationId:crypto.randomUUID(),submission:undefined};save(editable);setReview(false);}setError(t('Could not start. Your plan is kept. Try again.','시작하지 못했어요. 담아둔 내용은 그대로예요. 다시 시도해 주세요.'));}finally{setBusy(false);}
 };
 const full=draft.items.length>=12,locked=busy||Boolean(adding)||(Boolean(draft.submission)&&!draft.createdId);
 const free=items.filter(i=>!draft.items.some(d=>d.id===i.id||same(d.label,i.label))).map(item=>({item,rate:rateOf(item.id)})).sort((a,b)=>(b.rate??-1)-(a.rate??-1));
 const shelves=rates?[{key:'keep',title:t('Kept well — carry on','이어가면 좋은 습관'),rows:free.filter(r=>r.rate!==null&&r.rate>=TARGET_RATE)},{key:'retry',title:t('Worth another try','다시 해볼 습관'),rows:free.filter(r=>r.rate===null||r.rate<TARGET_RATE)}]:[{key:'round',title:t('From this round','이번 라운드 습관'),rows:free}];
 const focus=FOCUS.find(f=>f.key===area)??FOCUS[0],ideas=t('en','ko')==='en'?focus.en.habits:focus.habits;
 const shownIdeas=ideas.filter(label=>!draft.items.some(i=>same(i.label,label))&&!items.some(i=>same(i.label,label)));
 const addButton=(label:string,onClick:(from:Element)=>void)=><button type="button" className="round-add-btn" disabled={locked||full} aria-label={t(`Save ${label}`,`${label} 담기`)} onClick={e=>onClick(e.currentTarget)}><Plus size={15}/>{t('Add','담기')}</button>;
 const gather=<>
   {shelves.map(shelf=>shelf.rows.length>0&&<section key={shelf.key} className="round-shelf" data-shelf={shelf.key} aria-labelledby={`round-shelf-${shelf.key}`}><h4 id={`round-shelf-${shelf.key}`}>{shelf.title}</h4><ul>{shelf.rows.map(row=><li key={row.item.id}><span className="round-ring" data-kept={row.rate!==null&&row.rate>=TARGET_RATE||undefined} style={{'--p':row.rate??0} as CSSProperties}><ItemIcon label={row.item.label} id={row.item.id} size={17}/></span><span>{row.item.label}</span>{row.rate!==null&&<span className="round-rate v2-num" data-kept={row.rate>=TARGET_RATE||undefined}>{row.rate}%</span>}{addButton(row.item.label,e=>add(row.item,e))}</li>)}</ul></section>)}
   <section className="round-shelf" data-shelf="ideas" aria-labelledby="round-shelf-ideas"><h4 id="round-shelf-ideas">{t('Try something new','새로 시작해 볼 습관')}</h4>
    <div className="v2-30d-chips round-areas" role="group" aria-label={t('Area','분야')}>{FOCUS.map(f=><button key={f.key} type="button" className="v2-30d-chip" aria-pressed={area===f.key} onClick={()=>setArea(f.key)}>{t(f.en.label,f.label)}</button>)}</div>
    {shownIdeas.length?<ul className="round-ideas">{shownIdeas.map(label=><li key={label}><button type="button" className="round-idea" disabled={locked||full} aria-label={t(`Save ${label}`,`${label} 담기`)} onClick={e=>add({id:crypto.randomUUID(),label},e.currentTarget)}><ItemIcon label={label} size={16}/><span>{label}</span><Plus size={14} aria-hidden="true"/></button></li>)}</ul>:<p className="round-empty">{t('All saved','모두 담았어요')}</p>}
   </section>
   <form className="round-add" onSubmit={e=>{e.preventDefault();const label=custom.replace(/\s+/g,' ').trim();if(label&&label.length<=80&&!draft.items.some(i=>same(i.label,label))){add({id:crypto.randomUUID(),label});setCustom('');}}}><input aria-label={t('New habit','새 습관')} placeholder={t('A new small habit','새로운 작은 습관')} value={custom} maxLength={80} disabled={locked} onChange={e=>setCustom(e.target.value)}/><button className="v2-icon-btn" type="submit" aria-label={t('Add habit','습관 담기')} disabled={locked||full||!custom.trim()}><Plus size={18}/></button></form>
 </>;
 if(!ready)return <p className="v2-meta" role="status">{t('Loading your plan…','담아둔 습관을 불러오는 중…')}</p>;
 // After the round starts the basket stays a basket (2026-12-09, owner: "장바구니처럼 하라 하지 않았나"): a receipt with the
 // filled tray, what went into the round with this round's keep rate, the round to open, and a way to empty the basket.
 if(draft.createdId){
  const from=draft.submission?.body.start??draft.start,to=draft.submission?.body.end??addDays(from,draft.length-1),short=(d:string)=>`${Number(d.slice(5,7))}.${Number(d.slice(8,10))}`;
  const clear=()=>{try{localStorage.removeItem(key(projectId));window.dispatchEvent(new Event('curlio-next-round'));}catch{/* nothing to clear */}onClose();};
  return <section ref={plan} className="next-round-plan" data-done="" aria-label={t('Next round basket','다음 라운드 보관함')}>
   <div className="round-hero">
    <header><div><span className="v2-meta" lang="ko">{draft.title}</span><h3>{t('In your new round','새 라운드에 담았어요')}</h3></div><span className="round-count v2-num" role="img" aria-label={t(`${draft.items.length} of 12 in the new round`,`12개 중 ${draft.items.length}개 담음`)}><b key={draft.items.length}>{draft.items.length}</b><small>/12</small></span></header>
    <ol className="round-tray" aria-hidden="true">{Array.from({length:12},(_,i)=>{const item=draft.items[i];return <li key={item?.id??`empty-${i}`} className="round-pocket" data-id={item?.id} data-filled={item?'':undefined} data-pending={item&&item.id===adding||undefined} style={{'--i':i} as CSSProperties}>{item&&<ItemIcon label={item.label} id={item.id} size={20}/>}</li>;})}</ol>
    <p className="round-draft-state v2-num">{short(from)} – {short(to)} · {t(`${draft.length} days`,`${draft.length}일`)}</p>
   </div>
   <section className="round-shelf" data-shelf="moved" aria-labelledby="round-shelf-moved"><h4 id="round-shelf-moved">{t('In the new round','새 라운드에 담긴 습관')}</h4><ul>{draft.items.map(item=>{const rate=rateOf(item.id);return <li key={item.id}><span className="round-ring" data-kept={rate!==null&&rate>=TARGET_RATE||undefined} style={{'--p':rate??0} as CSSProperties}><ItemIcon label={item.label} id={item.id} size={17}/></span><span lang="ko">{item.label}</span>{rate!==null?<span className="round-rate v2-num" data-kept={rate>=TARGET_RATE||undefined} aria-label={t(`Kept ${rate}% this round`,`이번 라운드 ${rate}%`)}>{rate}%</span>:!items.some(i=>i.id===item.id)&&<span className="round-rate" data-new="">{t('New','새 습관')}</span>}</li>;})}</ul></section>
   {error&&<p role="alert">{error}</p>}
   {gather}
   <footer><button type="button" className="v2-btn" onClick={clear}>{t('Empty basket','보관함 비우기')}</button><Link className="v2-btn v2-btn-primary" href={roundHref(draft.createdId)}>{t('Open round','라운드 열기')}<ArrowRight size={16}/></Link></footer>
  </section>;
 }
 return <section ref={plan} className="next-round-plan" aria-label={t('Next round basket','다음 라운드 보관함')}>
  <div className="round-hero">
   <header><div><span className="v2-meta">{review?t('Ready when you are','준비되면 시작해요'):t('Gather at your own pace','천천히 모아봐요')}</span><h3>{review?t('Review your next round','시작 전 살펴보기'):t('Saved habits','담아둔 습관')}</h3></div><span className="round-count v2-num" role="img" aria-label={t(`${draft.items.length} of 12 saved`,`12개 중 ${draft.items.length}개 담음`)}><b key={draft.items.length}>{draft.items.length}</b><small>/12</small></span></header>
   <ol className="round-tray" aria-hidden="true">{Array.from({length:12},(_,i)=>{const item=draft.items[i];return <li key={item?.id??`empty-${i}`} className="round-pocket" data-id={item?.id} data-filled={item?'':undefined}>{item&&<ItemIcon label={item.label} id={item.id} size={20}/>}</li>;})}</ol>
   <p className="round-draft-state">{t('Draft · this device','이 기기 · 임시 저장')}</p>
  </div>
  {saveError&&<p role="alert">{t('Could not save this draft. Check storage and retry.','임시 저장을 할 수 없어요. 저장 공간을 확인한 뒤 다시 시도해 주세요.')} <button type="button" className="v2-btn" onClick={()=>save(draft)}>{t('Retry saving','다시 저장')}</button></p>}
  {error&&<p role="alert">{error}</p>}
  {draft.items.length?<ul className="round-candidates">{draft.items.map(item=>{const rate=rateOf(item.id);return <li key={item.id}><ItemIcon label={item.label} id={item.id} size={18}/>{review?<span>{item.label}</span>:<input aria-label={t(`Next habit: ${item.label}`,`다음 습관: ${item.label}`)} value={item.label} maxLength={80} disabled={locked} onChange={e=>patch({items:draft.items.map(i=>i.id===item.id?{...i,label:e.target.value}:i)})}/>}{rate!==null&&<span className="round-rate v2-num" data-kept={rate>=TARGET_RATE||undefined} aria-label={t(`Kept ${rate}% this round`,`이번 라운드 ${rate}%`)}>{rate}%</span>}{!review&&<button type="button" className="v2-icon-btn" disabled={locked} aria-label={t(`Remove ${item.label}`,`${item.label} 빼기`)} onClick={()=>patch({items:draft.items.filter(i=>i.id!==item.id)})}><Trash size={16}/></button>}</li>;})}</ul>:null}
  {!review&&gather}
  {review&&<div className="round-review-fields"><label>{t('Round name','라운드 이름')}<input value={draft.title} maxLength={60} disabled={locked} onChange={e=>patch({title:e.target.value})}/></label><label>{t('Start date','시작일')}<input type="date" value={draft.start} min={today} disabled={locked} onChange={e=>patch({start:e.target.value})}/></label><div className="round-lengths" role="group" aria-label={t('Round length','라운드 기간')}>{[30,60,90].map(n=><button type="button" key={n} disabled={locked} aria-pressed={draft.length===n} onClick={()=>patch({length:n})}>{n}{t(' days','일')}</button>)}</div><p className="v2-meta">{draft.start} — {validDate(draft.start)?addDays(draft.start,draft.length-1):'—'}</p></div>}
  {review&&!valid&&<p role="alert">{t('Check habit names, dates and duplicate habits.','습관 이름과 시작일, 중복된 습관을 확인해 주세요.')}</p>}
  <footer><button type="button" className="v2-btn" disabled={busy||(review&&locked)} onClick={()=>review?setReview(false):onClose()}>{review?t('Back to habits','습관 다시 살펴보기'):t('Keep gathering','계속 모으기')}</button><button type="button" className="v2-btn v2-btn-primary" disabled={saveError||busy||!draft.items.length||(review&&!valid)} onClick={()=>review?void start():setReview(true)}>{!review&&<span className="round-badge v2-num" aria-hidden="true">{draft.items.length}</span>}{busy?t('Starting…','시작하는 중…'):review?t('Start this round','이 라운드 시작'):t('Review & start','시작 전 검토')}<ArrowRight size={16}/></button></footer>
 </section>;
}
