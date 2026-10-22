// Synthetic data for UX-15 checks (isolated D1 only, real APIs). Builds on the UX-09 seed and adds projects with 0, 1, 2
// and many open tasks, a long task title, and done / cancelled (archived) / waiting tasks, so home task lists can be
// compared with the project's own task list. Nothing here is used by the app at runtime.
import assert from 'node:assert/strict';
import {seed as ux09Seed,today,shift} from './ux09-seed.mjs';
const J={'content-type':'application/json'};
export const LONG_TASK='[합성] 출원인변경 이후 우선심사 신청서와 지원사업 증빙자료를 함께 묶어 특허법인에 다시 전달하고 회신 기한까지 확인하기';
export async function seedUx15(h){
 const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
 const base=await ux09Seed(h);
 const project=async title=>(await post('/api/life',{type:'project',title,status:'active'})).item;
 const step=async(pid,clientId,title,extra={})=>(await post(`/api/projects/${pid}/steps`,{clientId,title,...extra})).item;
 const none=await project('[합성] 태스크 없는 프로젝트');
 const one=await project('[합성] 태스크 하나');
 await step(one.id,'ux15-one-a','[합성] 하나뿐인 다음 할 일',{makeNext:true,dueOn:shift(today,-1)});
 const many=await project('[합성] 태스크가 많은 프로젝트');
 const m=[];
 m.push(await step(many.id,'ux15-m1','[합성] 대표 다음 할 일',{makeNext:true,dueOn:today}));
 m.push(await step(many.id,'ux15-m2',LONG_TASK,{dueOn:shift(today,3)}));
 m.push(await step(many.id,'ux15-m3','[합성] 세 번째 태스크'));
 m.push(await step(many.id,'ux15-m4','[합성] 네 번째 태스크',{dueOn:shift(today,10)}));
 m.push(await step(many.id,'ux15-m5','[합성] 다섯 번째 태스크'));
 const done=await step(many.id,'ux15-m6','[합성] 완료된 태스크');
 await post(`/api/projects/${many.id}/steps/${done.id}`,{expectedUpdatedAt:done.version,status:'done'},'PATCH');
 const cancelled=await step(many.id,'ux15-m7','[합성] 취소(보관)된 태스크');
 await post(`/api/projects/${many.id}/steps/${cancelled.id}`,{expectedUpdatedAt:cancelled.version,archived:true},'PATCH');
 const waiting=m[4];
 await post(`/api/projects/${many.id}/steps/${waiting.id}`,{expectedUpdatedAt:waiting.version,status:'waiting',waitReason:'[합성] 회신 대기',revisitOn:shift(today,2)},'PATCH');
 return {...base,none,one,many,done,cancelled};
}
