// Synthetic data for UX-18 checks (isolated D1 only, real APIs). Builds on the UX-15 seed (patent + Lam modules, 0/1/many
// open tasks, mail threads) and adds a short project, project notes for the note-delete flow, and an extra long name so
// Home shows a 2-column grid with uneven cards. Nothing here is used by the app at runtime.
import assert from 'node:assert/strict';
import {seedUx15} from './ux15-seed.mjs';
import {today} from './ux09-seed.mjs';
const J={'content-type':'application/json'};
export async function seedUx18(h){
 const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
 const base=await seedUx15(h);
 const short=(await post('/api/life',{type:'project',title:'[합성] 짧은 카드',status:'active',description:'[합성] 짧은 설명 한 줄'})).item;
 await post(`/api/projects/${short.id}/steps`,{clientId:'ux18-s1',title:'[합성] 짧은 할 일',makeNext:true});
 const notes=[];
 for(const [n,title] of [[1,'[합성] 특허법인 통화 메모'],[2,'[합성] 지원사업 준비 메모 — 제목이 길어서 두 줄로 넘어가는 메모']])
  notes.push((await post('/api/life',{type:'journal',title,body:`[합성] 메모 본문 ${n}`,occurredAt:today,projectId:base.pat.id})).item);
 return {...base,short,notes};
}
