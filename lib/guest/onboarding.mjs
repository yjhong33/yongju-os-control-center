import {GuestError,validateSnapshot,snapshotOf,currentDate} from './model.mjs';
import {addDays,isIsoDate} from '../personal-os/model.mjs';
export function needsGuestOnboarding(s){
 if(s.pending||s.transfer)return false;
 if(s.deviceSetup)return !s.deviceSetup.completedAt;
 return s.revision===0&&s.onboarding==='unseen'&&!s.projects.length&&!s.items.length&&!s.tasks.length;
}
/** Atomic, append-only setup. Metadata is device-scoped and never accepted as account import authority. */
export function saveGuestOnboarding(state,input,{now=new Date().toISOString(),today=currentDate(),idFactory=()=>crypto.randomUUID()}={}){
 if(state.pending||state.transfer)throw new GuestError('transfer_locked');
 const s=structuredClone(state),meta={...s.deviceSetup};
 const text=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f]/.test(v);
 if('name'in input){if(!text(input.name,12))throw new GuestError('invalid_name');meta.displayName=input.name.trim()||null;}
 if('weekTitle'in input){if(!text(input.weekTitle,40)||!isIsoDate(input.weekStart))throw new GuestError('invalid_week');meta.weekTitle=input.weekTitle.trim();meta.weekStart=input.weekStart;}
 const labels=input.labels??[];
 if(!Array.isArray(labels)||labels.length>5||labels.some(l=>!text(l,30)||!l.trim()))throw new GuestError('invalid_habits');
 if(input.ensureProject||labels.length){
  let p=s.projects.find(p=>p.id===meta.projectId&&p.kind==='habit'&&!p.archivedAt);
  if(!p){p={id:`habit-${idFactory()}`,title:'30 Days',kind:'habit',why:null,start:today,end:addDays(today,29),targetDate:null,createdAt:now,updatedAt:now,archivedAt:null};s.projects.push(p);meta.projectId=p.id;}
  for(const raw of labels){const label=raw.trim();if(s.items.some(i=>i.projectId===p.id&&!i.archivedAt&&i.label.toLowerCase()===label.toLowerCase()))continue;const id=idFactory();s.items.push({id,projectId:p.id,label,weekdays:127,createdAt:now,archivedAt:null});s.schedules.push({itemId:id,effectiveFrom:today,weekdays:127,createdAt:now});}
 }
 if(input.complete){meta.completedAt=now;s.onboarding='completed';}
 s.deviceSetup=meta;s.revision++;s.updatedAt=now;validateSnapshot(snapshotOf(s),{today});return s;
}
