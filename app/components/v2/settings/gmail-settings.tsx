"use client";
import { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "../ui";
import { usePrivateRead } from "../private-read";

type Project={id:string;title:string;status:string;archivedAt?:string|null};
type Label={id:string;name:string;messagesTotal:number};
type Binding={labelId:string;labelName:string;projectId:string;category:string;active:boolean;version:number;historyState?:'unstarted'|'more_available'|'complete'};
type State={state:string;configured:boolean;scope:string;failure:string|null;lastReadAt:number|null;lastAttemptAt?:number|null;lastSuccessAt?:number|null;nextAllowedAt?:number|null;syncFailure?:string|null;syncInProgress?:boolean;source:string};
type LabelsRead={state:string;labels:Label[];source:string};
type BindingsRead={bindings:Binding[];state:string};
const CATEGORIES=[['lam_onboarding','Lam 온보딩'],['lam_study','Lam 학습'],['patent','특허 사업화'],['general_requests','일반 요청']];
const categoryName=(id:string)=>CATEGORIES.find(x=>x[0]===id)?.[1]??id;

export default function GmailSettings({projects}:{projects:Project[]}){
 const statusRead=usePrivateRead<State>('/api/gmail/status');
 const bindingsRead=usePrivateRead<BindingsRead>('/api/gmail/bindings');
 // Refetch labels when the server-side connection moves from disconnected to authorized.
 const labelsRead=usePrivateRead<LabelsRead>('/api/gmail/labels',statusRead.data?.state==='not_connected'?0:1);
 const state=statusRead.data,labels=labelsRead.data?.labels??[],bindings=bindingsRead.data?.bindings??[];
 const [labelId,setLabelId]=useState(''),[projectId,setProjectId]=useState(''),[category,setCategory]=useState('lam_onboarding'),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[message,setMessage]=useState<string|null>(null);
 const selectedLabel=labels.find(x=>x.id===labelId),existing=bindings.find(x=>x.labelId===labelId);
 const refresh=()=>window.dispatchEvent(new Event('yongju-private-refresh'));
 const save=async()=>{if(!selectedLabel||!projectId)return;setBusy(true);setError(null);setMessage(null);try{const r=await fetch(`/api/gmail/bindings/${encodeURIComponent(selectedLabel.id)}`,{method:'PUT',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({projectId,category,expectedVersion:existing?.version??null})});const b=await r.json() as {ok?:boolean;code?:string};if(!r.ok||!b.ok)throw Error(b.code??'gmail_unavailable');setMessage('선택한 Gmail 라벨과 프로젝트를 계정에 저장했습니다. 자동 가져오기는 시작되지 않았습니다.');refresh();}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};
 const sync=async(binding:Binding)=>{setBusy(true);setError(null);setMessage(null);try{const r=await fetch('/api/gmail/sync-label',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({labelId:binding.labelId})});const b=await r.json() as {ok?:boolean;code?:string;state?:string;imported?:number;duplicates?:number;skipped?:Array<unknown>;moreAvailable?:boolean};if(!r.ok||!b.ok)throw Error(b.code??'gmail_unavailable');setMessage(b.state==='history_complete'?'이 라벨의 과거 페이지를 모두 확인했습니다.':`과거 페이지: 새 자료 ${b.imported??0}건, 중복 ${b.duplicates??0}건, 건너뜀 ${b.skipped?.length??0}건${b.moreAvailable?' · 다음 페이지가 남아 있습니다':''}. 최근 메일 확인과 별도 작업이며 메일 상태는 변경하지 않았습니다.`);refresh();}catch(e){setError(e instanceof Error?e.message:'gmail_unavailable');}finally{setBusy(false);}};
 const badge=state?.state==='connected'?['done','최근 앱 읽기 성공'] as const:state?.state==='cached'?['unverified','이전 앱 읽기 기록'] as const:state?.state==='authorized_read_pending'?['unverified','동의 완료 · 첫 읽기 전'] as const:state?.state==='error'?['danger','오류'] as const:['neutral','미연결'] as const;
 return <section className="v2-panel" aria-labelledby="gmail-projects-h"><div className="v2-settings-card-head"><h3 id="gmail-projects-h" className="v2-h2">Gmail · 프로젝트 메일</h3><StatusBadge tone={badge[0]}>{badge[1]}</StatusBadge></div>
  <p className="v2-meta" style={{margin:0}}>사이트 Gmail 연결은 로그인·Calendar와 별도입니다. 선택 라벨의 새 메일은 앱을 사용하는 동안 5분 간격으로 확인하고, 과거 페이지는 아래에서 한 번에 최대 20건씩 이어 읽습니다. 메일을 보내거나 읽음·라벨 상태를 바꾸지 않습니다.</p>
  {state?.lastSuccessAt&&<p className="v2-meta" style={{margin:0}}>마지막 성공 {new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(state.lastSuccessAt))}{state.syncInProgress?' · 확인 중':''}{state.syncFailure?` · 다음 확인 대기 (${state.syncFailure})`:''}</p>}
  {(statusRead.error||bindingsRead.error||labelsRead.error)&&<p className="v2-meta" role="alert">Gmail 상태·라벨을 읽지 못했습니다{labelsRead.error?` (HTTP ${labelsRead.error})`:''}. 저장된 연결은 그대로 두었습니다. <button type="button" className="v2-link-btn" onClick={refresh}>다시 확인</button></p>}
  {!state&&statusRead.loading&&<p role="status" className="v2-meta">Gmail 연결 상태를 확인하는 중…</p>}
  {!state?.configured&&<details className="v2-details"><summary>서버 설정 필요</summary><p className="v2-meta" style={{margin:0}}>서버에 Gmail 전용 OAuth client, gmail.readonly 동의, callback 및 암호화 키가 필요합니다. 로그인·Calendar OAuth 설정과 공유하지 않습니다.</p></details>}
  {state?.configured&&state.state==='not_connected'&&<Link className="v2-btn v2-btn-primary" href="/api/gmail/connect">Gmail 읽기 연결</Link>}
  {labels.length>0&&<div className="v2-section"><label className="v2-field"><span>Gmail 사용자 라벨</span><select value={labelId} onChange={e=>setLabelId(e.target.value)}><option value="">라벨 선택</option>{labels.map(l=><option key={l.id} value={l.id}>{l.name} · 메일 {l.messagesTotal}</option>)}</select></label>
   <label className="v2-field"><span>연결 프로젝트</span><select value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">프로젝트 선택</option>{projects.filter(p=>p.status==='active'&&!p.archivedAt).map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
   <label className="v2-field"><span>자료 구분</span><select value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
   <p className="v2-meta" style={{margin:0}}>선택한 라벨만 읽습니다. 과거 페이지 보충은 라벨별 커서로 이어지며, Study와 Daily에 함께 든 메일은 자료 한 건과 두 출처로 보존됩니다. Lam 수업은 알려진 메일 형식만 학습 자료로 구분하며, 다른 요청·특허 메일의 할 일을 자동 추론하지 않습니다.</p>
   <button type="button" className="v2-btn" disabled={busy||!selectedLabel||!projectId} onClick={()=>void save()}>{busy?'처리 중…':existing?'연결 갱신':'연결 저장'}</button>
  </div>}
  {!labelsRead.loading&&state?.state!=='not_connected'&&!labels.length&&!labelsRead.error&&<p className="v2-empty">선택 가능한 Gmail 사용자 라벨이 없습니다.</p>}
  {bindings.filter(b=>b.active).length>0&&<div className="v2-list" aria-label="저장된 Gmail 연결">{bindings.filter(b=>b.active).map(b=><div className="v2-row" key={b.labelId}><span className="v2-row-main"><span className="v2-row-title">{b.labelName} → {projects.find(p=>p.id===b.projectId)?.title??'프로젝트'}</span><span className="v2-meta">{categoryName(b.category)} · 과거 {b.historyState==='complete'?'완료':b.historyState==='more_available'?'계속 가능':'시작 전'}</span></span><button type="button" className="v2-btn" disabled={busy||b.historyState==='complete'} onClick={()=>void sync(b)}>{b.historyState==='complete'?'과거 확인 완료':'과거 페이지 보충'}</button></div>)}</div>}
  {message&&<p role="status" className="v2-meta">{message}</p>}{error&&<p className="v2-meta" role="alert">요청 실패 ({error}). 입력과 저장된 연결은 유지됩니다.</p>}
 </section>;
}
