"use client";
import { useState } from "react";
import { usePrivateRead } from "../private-read";
import ProgramSourceActions from "./program-source-actions";
import Disclosure from "../disclosure";
import { StatusBadge } from "../ui";
type Program={id:string;title:string;targetYear:number;sourceUrl:string;formUrl:string|null;applicationOpensOn:string|null;applicationClosesOn:string|null;datesConfirmed:number;status:string;version:number;writingState:string;eligibilityChecklist:string[];requiredMaterials:string[];sourceState:string|null;lastSuccessAt:number|null;deadlineState?:string};
type Alert={id:string;eventType:string;state:string;evidenceUrl:string|null;createdAt:number};
export default function PatentProjectWorkspace({projectId}:{projectId:string}){
 const programsRead=usePrivateRead<{items:Program[]}>(`/api/project-programs?projectId=${encodeURIComponent(projectId)}`),alertsRead=usePrivateRead<{items:Alert[]}>('/api/project-programs/alerts');
 const items=programsRead.data?.items??[],alerts=alertsRead.data?.items??[];
 const [title,setTitle]=useState(''),[year,setYear]=useState(2027),[url,setUrl]=useState(''),[opens,setOpens]=useState<Record<string,string>>({}),[closes,setCloses]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[message,setMessage]=useState<string|null>(null);
 const refresh=()=>{programsRead.retry();alertsRead.retry();};
 const create=async()=>{setBusy(true);setError(null);setMessage(null);try{const r=await fetch('/api/project-programs',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,title,targetYear:year,sourceUrl:url,eligibilityChecklist:[],requiredMaterials:[]})}),d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'invalid_contract');setTitle('');setUrl('');setMessage('참고 항목으로 저장했습니다. 공고·일정·자격은 공식 원문에서 확인하기 전까지 미확정입니다.');refresh();}catch(e){setError(e instanceof Error?e.message:'invalid_contract');}finally{setBusy(false);}};
 const confirmDates=async(p:Program)=>{setBusy(true);setError(null);try{const r=await fetch(`/api/project-programs/${encodeURIComponent(p.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedVersion:p.version,applicationOpensOn:opens[p.id]??p.applicationOpensOn,applicationClosesOn:closes[p.id]??p.applicationClosesOn,datesConfirmed:true})}),d=await r.json() as {code?:string};if(!r.ok)throw Error(d.code??'version_conflict');setMessage('사용자가 공식 원문에서 확인한 날짜를 저장했습니다.');refresh();}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 const readAlert=async(a:Alert)=>{setBusy(true);try{const r=await fetch(`/api/project-programs/alerts/${encodeURIComponent(a.id)}`,{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedState:'unread',state:'read'})});if(!r.ok)throw Error('version_conflict');refresh();}catch(e){setError(e instanceof Error?e.message:'version_conflict');}finally{setBusy(false);}};
 // UX-09: alerts (short, need action) stay open; each tracked notice and the add form open on demand.
 const statusText=(p:Program)=>p.deadlineState==='closed'?'접수 마감':p.status==='unverified'?'확인 전':p.status==='reference'?'참고':p.status;
 const sourceText=(p:Program)=>p.sourceState==='ok'?'마지막 출처 확인 완료':p.sourceState==='changed'?'원문 변경 확인 · 내용 검토 필요':p.sourceState==='error'?'출처 확인 실패':p.sourceState==='paused'?'재시도 한도 도달':'예약 확인 대기';
 const md=(iso:string|null)=>iso?`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`:'미정';
 return <section className="v2-section" aria-labelledby="patent-program-h">
  <div className="v2-home-sec-head"><h2 id="patent-program-h" className="v2-section-label">사업화 자료 · 지원사업 확인</h2><span className="v2-meta v2-num">추적 {items.length}{alerts.length?` · 알림 ${alerts.length}`:''}</span></div>
  <p className="v2-meta" style={{margin:0}}>일정·자격은 공식 원문에서 확인하기 전까지 확정으로 표시하지 않습니다. 신청·제출은 하지 않습니다.</p>
  {(error||programsRead.error||alertsRead.error)&&<p role="alert" className="v2-meta">저장 또는 조회에 실패했습니다 ({error??`HTTP ${programsRead.error??alertsRead.error}`}). 입력을 유지했습니다.</p>}{message&&<p role="status" className="v2-meta">{message}</p>}
  {(programsRead.loading||alertsRead.loading)&&<p role="status" className="v2-meta">저장된 내용을 불러오는 중…</p>}
  <ProgramSourceActions projectId={projectId} onChanged={refresh}/>
  {alerts.length>0&&<div className="v2-list" aria-label="공식 출처 변경·확인된 기한 알림">{alerts.map(a=><article className="v2-row" key={a.id}><div className="v2-row-main"><span className="v2-row-title">{a.eventType==='source_changed'?'저장한 공식 페이지 내용이 바뀌었습니다':'확인된 접수 마감 알림'}</span><span className="v2-meta">페이지 변경은 새 공고·자격·일정을 확정하지 않습니다.</span></div><span className="v2-quick-row">{a.evidenceUrl&&<a href={a.evidenceUrl} className="v2-btn" target="_blank" rel="noreferrer">공식 원문</a>}<button type="button" className="v2-btn" disabled={busy} onClick={()=>void readAlert(a)}>확인</button></span></article>)}</div>}
  {items.length===0&&!programsRead.loading?<p className="v2-empty">추적 중인 공식 공고가 없습니다. 새 공고가 있다는 뜻은 아닙니다.</p>:<div className="v2-disc-stack">{items.map(p=><Disclosure key={p.id} title={`${p.targetYear} · ${p.title}`} badge={<StatusBadge tone={p.datesConfirmed?'done':'unverified'}>{p.deadlineState==='closed'?'접수 마감':p.datesConfirmed?'날짜 확인함':statusText(p)}</StatusBadge>} meta={`접수 ${md(p.applicationOpensOn)}–${md(p.applicationClosesOn)}`}>
    <p className="v2-meta" style={{margin:0}}>{sourceText(p)}{p.lastSuccessAt?` · ${new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'Asia/Seoul'}).format(p.lastSuccessAt)}`:''}</p>
    <a className="v2-text-link" href={p.sourceUrl} target="_blank" rel="noreferrer">공식 원문 열기</a>
    <div className="v2-quick-row"><label className="v2-field"><span>접수 시작일</span><input type="date" value={opens[p.id]??p.applicationOpensOn??''} onChange={e=>setOpens(s=>({...s,[p.id]:e.target.value}))}/></label><label className="v2-field"><span>접수 마감일</span><input type="date" value={closes[p.id]??p.applicationClosesOn??''} onChange={e=>setCloses(s=>({...s,[p.id]:e.target.value}))}/></label></div>
    <button type="button" className="v2-btn" style={{alignSelf:'flex-start'}} disabled={busy||!opens[p.id]&&!p.applicationOpensOn||!closes[p.id]&&!p.applicationClosesOn} onClick={()=>void confirmDates(p)}>{p.datesConfirmed?'확인한 날짜 수정 저장':'공식 원문 확인 후 날짜 저장'}</button>
  </Disclosure>)}</div>}
  <Disclosure title="공식 공고 추적 추가" meta="이름·연도·공식 URL">
    <label className="v2-field"><span>공고·지원사업 이름</span><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={200}/></label><label className="v2-field"><span>대상 연도</span><input type="number" inputMode="numeric" min={2025} max={2035} value={year} onChange={e=>setYear(Number(e.target.value))}/></label><label className="v2-field"><span>공식 출처 URL (K-Startup·기업마당·중기부·창업진흥원)</span><input type="url" inputMode="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://www.kised.or.kr/…"/></label>
    <button type="button" className="v2-btn v2-btn-primary" style={{alignSelf:'flex-start'}} disabled={busy||!title.trim()||!url.trim()} onClick={()=>void create()}>{busy?'저장 중…':'참고 항목 저장'}</button>
  </Disclosure>
 </section>;
}
