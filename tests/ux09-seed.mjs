// Synthetic data for UX-09 browser checks (isolated D1 only). Real APIs where they exist; project mail rows are inserted
// directly into the isolated D1 because importing them needs a Gmail OAuth round trip (covered by ux05). Nothing here is
// used by the app at runtime.
import assert from 'node:assert/strict';
const J={'content-type':'application/json'};
export const kst=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(d);
export const today=kst(new Date());
export const shift=(iso,n)=>kst(new Date(Date.parse(`${iso}T12:00:00+09:00`)+n*864e5));
export const LONG_PROJECT='[합성 테스트] 특허 사업화 — 출원인변경·우선심사·지원사업 준비까지 한 번에 관리하는 아주 긴 프로젝트 이름';
export const LONG_URL='https://example.com/'+'very-long-path-segment-'.repeat(14)+'?q='+'x'.repeat(80);
export const UNBROKEN='가나다라마바사아자차카타파하ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.repeat(5);
export const WIDE_TABLE=['| 항목 | 2026-06 | 2026-07 | 2026-08 | 2026-09 | 2026-10 | 2026-11 | 비고(아주 긴 설명이 들어가는 칸) |','|---|---|---|---|---|---|---|---|','| 출원 비용 | 1,200,000 | 0 | 0 | 350,000 | 0 | 0 | 우선심사 신청 비용 포함, 출원인 변경 수수료 별도 |'].join('\n');
export async function seed(h){
 const post=async(p,b,m='POST')=>{const r=await h.fetch(p,{method:m,headers:J,body:JSON.stringify(b)});const t=await r.text();assert.ok(r.status<300,p+' '+r.status+' '+t);return JSON.parse(t);};
 const pat=(await post('/api/life',{type:'project',title:LONG_PROJECT,status:'active'})).item;
 const lam=(await post('/api/life',{type:'project',title:'[합성 테스트] Lam Research Onboarding',status:'active'})).item;
 for(const [id,module] of [[pat.id,'patent'],[lam.id,'lam']])assert.equal((await h.fetch('/api/project-modules/'+id,{method:'PUT',headers:J,body:JSON.stringify({module,expectedVersion:null})})).status,201);
 await post('/api/projects/'+pat.id+'/steps',{clientId:'ux09-a',title:'출원인변경 청구서 결제 여부 확인',dueOn:shift(today,2),makeNext:true});
 await post('/api/projects/'+pat.id+'/steps',{clientId:'ux09-b',title:'지원사업 공고 확인',makeNext:false});
 // Lam: Day 5 on today's class date with a Gmail original; study record for Day 5 with a review tomorrow (material found by
 // Day) and a Day 9 review with no saved lesson (자료 미연결).
 const d5=(await post('/api/library',{kind:'learning_sheet',title:`[용주 Lam 데일리 스터디] ${today} | Day 5 | 합성 플라즈마 식각`,receivedOn:shift(today,-1),sourceRef:'https://mail.google.com/mail/u/0/#all/synthetic-d5',body:'## 수업\n합성 본문'})).item;
 await post('/api/lam-journal',{studyDate:today,dayNumber:5,topic:'합성 학습 Day 5',answer:'합성 답안',quizScore:4,understanding:3,reviewDate:shift(today,1)});
 await post('/api/lam-journal',{studyDate:today,dayNumber:9,topic:'합성 복습 Day 9',answer:'합성 답안',reviewDate:today});
 // 필수 확인: five arrivals this week.
 for(let n=1;n<=5;n++)await post('/api/library',{kind:'other',title:`[합성] 이번 주 도착 자료 ${n} — 특허법인 안내 메일 제목이 길게 이어지는 경우`,receivedOn:today,body:'합성'});
 // Project mail: three threads (A: 2 mails + attachment, B: long body, C: single).
 const owner=(await h.db().prepare('SELECT user_id AS u FROM life_projects WHERE id=?').bind(pat.id).first()).u;
 const now=Date.now(),db=h.db();
 await db.prepare("INSERT INTO gmail_project_bindings(user_id,label_id,label_name,project_id,category,active,version,created_at,updated_at) VALUES(?,?,?,?,?,1,1,?,?)").bind(owner,'Label_91','합성 특허',pat.id,'patent',now,now).run();
 const mails=[
  ['m-a1','t-a','[합성] 출원인변경 청구서 안내',now-3*864e5,'안녕하세요.\n출원인변경 신청이 완료되어 청구서를 보내드립니다.\n확인 후 결제 부탁드립니다.',1],
  ['m-a2','t-a','RE: [합성] 출원인변경 청구서 안내',now-2*864e5,'결제 완료했습니다. 영수증 부탁드립니다.',0],
  ['m-b1','t-b','[합성] 우선심사 결정서 및 비용 정리 (긴 본문)',now-864e5,`아래 링크에서 원문을 확인할 수 있습니다.\n${LONG_URL}\n\n줄바꿈 없는 문자열: ${UNBROKEN}\n\n${WIDE_TABLE}\n\n감사합니다.`,0],
  ['m-c1','t-c','[합성] 지원사업 공고 문의',now-5*864e5,'2027년 공고 일정은 아직 발표되지 않았습니다.',0],
 ];
 for(const [mid,tid,subject,at,body,att] of mails){
  const lib=(await post('/api/library',{kind:'other',title:subject,receivedOn:kst(new Date(at)),body})).item;
  await db.prepare("INSERT INTO gmail_project_messages(user_id,message_id,thread_id,label_id,project_id,library_id,category,received_at,subject,original_url,body_hash,mapping_state,has_attachment,imported_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'mapped',?,?)")
   .bind(owner,mid,tid,'Label_91',pat.id,lib.id,'patent',at,subject,`https://mail.google.com/mail/u/0/#all/${mid}`,'hash-'+mid,att,now).run();
  if(att)await db.prepare("INSERT INTO gmail_project_attachments(user_id,id,message_id,attachment_id,filename,mime_type,byte_size,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(owner,'att-'+mid,mid,'gatt-'+mid,'[합성] 출원인변경_청구서_아주_긴_파일이름_2026.pdf','application/pdf',120000,now).run();
 }
 return {pat,lam,d5,owner};
}
