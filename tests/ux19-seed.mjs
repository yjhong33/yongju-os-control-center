// Synthetic data for UX-19 checks (isolated D1 only, real APIs). Mirrors the shape of the owner's reported Home: four
// active projects in two columns — two with one open task, one with a two-line task, one with no task — plus this week's
// mail in Needs Attention (more than the three shown first, some with an original link). Nothing here runs in the app.
import assert from 'node:assert/strict';
import {today} from './ux09-seed.mjs';
const J={'content-type':'application/json'};
export async function seedUx19(h){
 const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
 const project=async title=>(await post('/api/life',{type:'project',title,status:'active'})).item;
 const step=async(p,title,n)=>post(`/api/projects/${p.id}/steps`,{clientId:`ux19-${p.id}-${n}`,title,makeNext:n===1});
 const pat=await project('[합성] 특허 사업화');await step(pat,'[합성] 모두의 창업 f/u',1);
 const mck=await project('[합성] Mckinsey');await step(mck,'[합성] 11/6 Online meeting with the partner team and follow-up notes',1);
 const app=await project('[합성] App 개발');
 const lam=await project('[합성] Lam Onboarding');await step(lam,'[합성] Start day',1);
 // Needs Attention: five mails this week (newest first on screen) and one saved note-like material without a link.
 const mails=[];
 for(const [n,title,ref] of [[1,'[합성] 모두의 창업 2차 서류 안내','https://mail.google.com/mail/u/0/#inbox/ux19a'],[2,'[합성] Online meeting 일정 변경 안내 — 참석자 확인 요청과 자료 공유 링크가 포함된 긴 제목','https://mail.google.com/mail/u/0/#inbox/ux19b'],
  [3,'[합성] Lam onboarding checklist','https://mail.google.com/mail/u/0/#inbox/ux19c'],[4,'[합성] 특허 출원 비용 청구서','https://mail.google.com/mail/u/0/#inbox/ux19d'],[5,'[합성] 주간 뉴스레터',null]]){
  const body={kind:'other',title,receivedOn:today,body:`[합성] 본문 ${n}`,...(ref?{sourceRef:ref}:{})};
  const id=(await post('/api/library',body)).item.id;mails.push(id);
  // Gmail-imported rows are written by the server's import, not by POST /api/library; the seed only relabels the source.
  await h.db().prepare("UPDATE library_items SET source_service='gmail',created_at=? WHERE id=?").bind(new Date(Date.now()-n*60000).toISOString(),id).run();
 }
 return {pat,mck,app,lam,mails};
}
