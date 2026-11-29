import {addDays, diffDays, isIsoDate, todayKST} from '../personal-os/model.mjs';
import {computeThirtyDayInsights} from '../personal-os/thirty-days-insights.mjs';

export class GuestError extends Error {constructor(code){super(code);this.name='GuestError';this.code=code;}}
const bad=code=>{throw new GuestError(code);};
const clone=v=>structuredClone(v);
const iso=v=>typeof v==='string'&&isIsoDate(v)&&new Date(`${v}T00:00:00Z`).toISOString().slice(0,10)===v;
const text=(v,max=200)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v);
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const uuid=v=>typeof v==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(v);
const stamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v));
const keys=(o,allowed)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>allowed.includes(k));
export const currentDate=()=>todayKST(new Date());
export function createGuestState({now=new Date().toISOString(),idFactory=()=>crypto.randomUUID()}={}){
 return {v:1,guestId:idFactory(),revision:0,createdAt:now,updatedAt:now,onboarding:'unseen',projects:[],items:[],tasks:[],checks:[],misses:[],schedules:[],revisions:[],pending:null,transfer:null};
}
export function snapshotOf(state){const {v,guestId,revision,createdAt,updatedAt,projects,items,tasks,checks,misses,schedules,revisions}=state;return clone({v,guestId,revision,createdAt,updatedAt,projects,items,tasks,checks,misses,schedules,revisions});}
export function validateSnapshot(s,{today=currentDate()}={}){
 if(!keys(s,['v','guestId','revision','createdAt','updatedAt','projects','items','tasks','checks','misses','schedules','revisions'])||s.v!==1||!uuid(s.guestId)||!Number.isSafeInteger(s.revision)||s.revision<0||!stamp(s.createdAt)||!stamp(s.updatedAt))bad('invalid_snapshot');
 const sets=['projects','items','tasks','checks','misses','schedules','revisions'];
 if(sets.some(k=>!Array.isArray(s[k])))bad('invalid_snapshot');
 if(sets.reduce((n,k)=>n+s[k].length,0)>2000)bad('payload_too_large');
 if(sets.some(k=>s[k].some(r=>!r||typeof r!=='object'||Array.isArray(r))))bad('invalid_snapshot');
 for(const name of ['projects','items','tasks','revisions'])if(new Set(s[name].map(x=>x.id)).size!==s[name].length)bad('invalid_snapshot');
 for(const p of s.projects){if(!keys(p,['id','title','kind','why','start','end','targetDate','createdAt','updatedAt','archivedAt'])||!id(p.id)||!text(p.title)||!['habit','goal'].includes(p.kind)||(p.why!==null&&!text(p.why,2000))||!stamp(p.createdAt)||!stamp(p.updatedAt)||(p.archivedAt!==null&&!stamp(p.archivedAt))||(p.targetDate!==null&&!iso(p.targetDate)))bad('invalid_snapshot');if(p.kind==='habit'&&(!iso(p.start)||!iso(p.end)||p.start>p.end||diffDays(p.end,p.start)>3650))bad('invalid_snapshot');if(p.kind==='goal'&&(p.start!==null||p.end!==null))bad('invalid_snapshot');}
 const project=key=>s.projects.find(p=>p.id===key),item=key=>s.items.find(i=>i.id===key);
 for(const i of s.items)if(!keys(i,['id','projectId','label','weekdays','createdAt','archivedAt'])||!id(i.id)||!text(i.label,30)||project(i.projectId)?.kind!=='habit'||!Number.isInteger(i.weekdays)||i.weekdays<1||i.weekdays>127||!stamp(i.createdAt)||(i.archivedAt!==null&&!stamp(i.archivedAt)))bad('invalid_snapshot');
 for(const t of s.tasks)if(!keys(t,['id','projectId','title','status','dueOn','doneAt','createdAt','updatedAt','archivedAt','position'])||!id(t.id)||!text(t.title)||project(t.projectId)?.kind!=='goal'||!['todo','done'].includes(t.status)||(t.dueOn!==null&&!iso(t.dueOn))||(t.doneAt!==null&&!stamp(t.doneAt))||!stamp(t.createdAt)||!stamp(t.updatedAt)||(t.archivedAt!==null&&!stamp(t.archivedAt))||!Number.isSafeInteger(t.position)||t.position<0||(t.status==='done')!==(t.doneAt!==null))bad('invalid_snapshot');
 const occupied=new Set();
 for(const [type,field] of [['checks','checkedAt'],['misses','recordedAt']])for(const c of s[type]){const i=item(c.itemId),p=i&&project(i.projectId),k=`${c.itemId}/${c.date}`;if(!keys(c,['itemId','date',field])||!i||!iso(c.date)||c.date>today||c.date<p.start||c.date>p.end||!stamp(c[field])||occupied.has(k))bad('invalid_snapshot');occupied.add(k);}
 const scheduleKeys=new Set();for(const r of s.schedules){const k=`${r.itemId}/${r.effectiveFrom}`;if(!keys(r,['itemId','effectiveFrom','weekdays','createdAt'])||!item(r.itemId)||!iso(r.effectiveFrom)||!Number.isInteger(r.weekdays)||r.weekdays<1||r.weekdays>127||!stamp(r.createdAt)||scheduleKeys.has(k))bad('invalid_snapshot');scheduleKeys.add(k);}
 for(const r of s.revisions)if(!keys(r,['id','itemId','changedAt','oldLabel','newLabel'])||!id(r.id)||!item(r.itemId)||!stamp(r.changedAt)||!text(r.oldLabel,30)||!text(r.newLabel,30))bad('invalid_snapshot');
 if(s.items.some(i=>!s.schedules.some(r=>r.itemId===i.id)))bad('invalid_snapshot');
 return clone(s);
}
export function scheduled(item,date,state){const p=state.projects.find(p=>p.id===item.projectId);if(!p||p.start>date||p.end<date||todayKST(new Date(item.createdAt))>date||(item.archivedAt&&todayKST(new Date(item.archivedAt))<=date))return false;const mask=state.schedules.filter(r=>r.itemId===item.id&&r.effectiveFrom<=date).sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom))[0]?.weekdays??item.weekdays;return Boolean(mask&(1<<((new Date(`${date}T00:00:00Z`).getUTCDay()+6)%7)));}
export function mutateGuest(state,operation,{today=currentDate(),now=new Date().toISOString(),idFactory=()=>crypto.randomUUID()}={}){
 if(state.pending||state.transfer)bad('transfer_locked');
 const s=clone(state),o=operation;
 const find=(key,recordId)=>s[key].find(x=>x.id===recordId)??bad('not_found');
 if(o.type==='project:create')s.projects.push({id:`${o.kind==='habit'?'habit':'goal'}-${idFactory()}`,title:o.title,kind:o.kind,why:o.why||null,start:o.kind==='habit'?today:null,end:o.kind==='habit'?addDays(today,29):null,targetDate:o.targetDate||null,createdAt:now,updatedAt:now,archivedAt:null});
 else if(o.type==='habit:create'){
  const projectId=`habit-${idFactory()}`;s.projects.push({id:projectId,title:o.label,kind:'habit',why:o.why||null,start:today,end:addDays(today,29),targetDate:null,createdAt:now,updatedAt:now,archivedAt:null});
  const itemId=idFactory();s.items.push({id:itemId,projectId,label:o.label,weekdays:o.weekdays??127,createdAt:now,archivedAt:null});s.schedules.push({itemId,effectiveFrom:today,weekdays:o.weekdays??127,createdAt:now});
 }else if(o.type==='task:create'){
  let projectId=o.projectId;if(!projectId){projectId=s.projects.find(p=>p.kind==='goal'&&!p.archivedAt)?.id;if(!projectId){projectId=`goal-${idFactory()}`;s.projects.push({id:projectId,title:o.inboxTitle??'나의 할 일',kind:'goal',why:null,start:null,end:null,targetDate:null,createdAt:now,updatedAt:now,archivedAt:null});}}
  if(find('projects',projectId).archivedAt)bad('archived');s.tasks.push({id:idFactory(),projectId,title:o.title,status:'todo',dueOn:o.dueOn||null,doneAt:null,createdAt:now,updatedAt:now,archivedAt:null,position:s.tasks.filter(t=>t.projectId===projectId).length});
 }else if(o.type==='task:update'){const t=find('tasks',o.id);for(const k of ['title','dueOn','status'])if(k in o)t[k]=o[k];t.doneAt=t.status==='done'?t.doneAt??now:null;t.updatedAt=now;}
 else if(o.type==='project:update'){const p=find('projects',o.id);for(const k of ['title','why','targetDate','start','end'])if(k in o)p[k]=o[k];p.updatedAt=now;}
 else if(o.type==='habit:update'){const i=find('items',o.id);if('label'in o&&o.label!==i.label){s.revisions.push({id:idFactory(),itemId:i.id,changedAt:now,oldLabel:i.label,newLabel:o.label});i.label=o.label;if(s.deviceSetup?.projectId!==i.projectId)s.projects.find(p=>p.id===i.projectId).title=o.label;}
  if('weekdays'in o){i.weekdays=o.weekdays;const old=s.schedules.find(r=>r.itemId===i.id&&r.effectiveFrom===today);if(old)old.weekdays=o.weekdays;else s.schedules.push({itemId:i.id,effectiveFrom:today,weekdays:o.weekdays,createdAt:now});}}
 else if(o.type==='check'){const i=find('items',o.id),date=o.date??today;if(!scheduled(i,date,s))bad('not_scheduled');s.checks=s.checks.filter(c=>c.itemId!==i.id||c.date!==date);s.misses=s.misses.filter(c=>c.itemId!==i.id||c.date!==date);if(o.state==='done')s.checks.push({itemId:i.id,date,checkedAt:now});else if(o.state==='missed')s.misses.push({itemId:i.id,date,recordedAt:now});else if(o.state!=='unknown')bad('invalid_state');}
 else if(o.type==='archive'){if(!['projects','items','tasks'].includes(o.entity))bad('invalid_operation');const record=find(o.entity,o.id);record.archivedAt=now;if(o.entity==='items')s.projects.find(p=>p.id===record.projectId).archivedAt=now;}
 else bad('invalid_operation');
 s.revision++;s.updatedAt=now;s.onboarding='completed';validateSnapshot(snapshotOf(s),{today});return s;
}
/** Local input for the same panels and calculation used by account insights. No network or synthetic totals. */
export function guestInsightInput(state,{days=30,today=currentDate()}={}){
 if(![7,30,90].includes(days))bad('invalid_period');const startDate=addDays(today,-days),endDate=addDays(today,-1);
 const rows=state.items.map(i=>({itemId:i.id,label:i.label,byDate:Object.fromEntries(Array.from({length:days},(_,n)=>addDays(startDate,n)).map(date=>[date,scheduled(i,date,state)?state.checks.some(c=>c.itemId===i.id&&c.date===date)?'done':'missed':'not_scheduled']))}));
 const observedDates=[...new Set([...state.checks,...state.misses].map(c=>c.date))].filter(d=>d>=startDate&&d<=endDate);
 return {experiment:{startDate,endDate,today},record:{items:rows,weekly:{}},observedDates};
}
export function guestInsights(state,options={}){
 const {experiment,record,observedDates}=guestInsightInput(state,options);
 const result=computeThirtyDayInsights(experiment,record,{period:'all'});
 // Rates share the account's closed scheduled-day denominator. Explicit observations remain separate from unrecorded days.
 return {...result,weekday:observedDates.length>=14?result.weekday:null,observedDates};
}
export function recordMilestone(state){const dates=new Set([...state.checks.map(x=>x.date),...state.misses.map(x=>x.date),...state.tasks.filter(x=>x.doneAt).map(x=>todayKST(new Date(x.doneAt)))]);const n=dates.size;return n>=30?'month':n>=14?'patterns':n>=7?'week':n>=3?'three':n>=1?'first':null;}
export function stateSummary(s){return {habits:s.items.length,projects:s.projects.filter(p=>p.kind==='goal').length,tasks:s.tasks.length,checks:s.checks.length,misses:s.misses.length};}
