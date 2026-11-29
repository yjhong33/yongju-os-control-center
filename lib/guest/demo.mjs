import {createGuestState,GuestError} from './model.mjs';
import {addDays} from '../personal-os/model.mjs';
export const DEMO_ANCHOR='2026-10-01';
const freeze=v=>{if(v&&typeof v==='object'){Object.freeze(v);Object.values(v).forEach(freeze);}return v;};
export function demoState(){
 const s=createGuestState({now:'2026-07-03T00:00:00.000Z',idFactory:()=> '00000000-0000-4000-8000-000000000000'});s.guestId='demo-only';s.onboarding='completed';
 for(const [index,label,mask] of [[0,'10분 운동하기',127],[1,'책 10쪽 읽기',127],[2,'방 정리하기',65]]){
  const projectId=`demo-habit-${index}`,id=`demo-item-${index}`;s.projects.push({id:projectId,title:label,kind:'habit',why:null,start:addDays(DEMO_ANCHOR,-90),end:addDays(DEMO_ANCHOR,29),targetDate:null,createdAt:s.createdAt,updatedAt:s.createdAt,archivedAt:null});s.items.push({id,projectId,label,weekdays:mask,createdAt:s.createdAt,archivedAt:null});s.schedules.push({itemId:id,effectiveFrom:addDays(DEMO_ANCHOR,-90),weekdays:mask,createdAt:s.createdAt});
  for(let n=0;n<90;n++){const date=addDays(DEMO_ANCHOR,-90+n),weekday=(new Date(`${date}T00:00:00Z`).getUTCDay()+6)%7;if(!(mask&(1<<weekday)))continue;const missed=index===0&&n>=60?[60,65,72,78].includes(n):((n+index*3)%(n<45?4:8)===0);(missed?s.misses:s.checks).push({itemId:id,date,[missed?'recordedAt':'checkedAt']:`${date}T12:00:00.000Z`});}
 }
 const p='demo-goal';s.projects.push({id:p,title:'나만의 웹사이트 출시하기',kind:'goal',why:'생각을 하나의 결과물로',start:null,end:null,targetDate:addDays(DEMO_ANCHOR,14),createdAt:s.createdAt,updatedAt:s.createdAt,archivedAt:null});
 ['아이디어 정리','기획','제작','사용자 피드백'].forEach((title,n)=>s.tasks.push({id:`demo-task-${n}`,projectId:p,title,status:n<3?'done':'todo',doneAt:n<3?`${addDays(DEMO_ANCHOR,-20+n*5)}T12:00:00.000Z`:null,dueOn:addDays(DEMO_ANCHOR,-20+n*10),createdAt:s.createdAt,updatedAt:s.createdAt,archivedAt:null,position:n}));return freeze(s);
}
export const createDemoSource=()=>({kind:'demo',read:()=>demoState(),mutate:()=>{throw new GuestError('demo_read_only');}});
