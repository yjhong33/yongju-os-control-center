"use client";
import {useCallback,useEffect,useState} from 'react';
import Disclosure from '../disclosure';
type Grant={id:string;title:string;targetYear:number;sourceUrl:string;notionUrl:string;applicationOpensOn:string|null;applicationClosesOn:string|null;datesConfirmed:number;publishedOn:string|null;summary:string;periodText?:string;forms:Array<{url:string;name:string}>;eligibilityChecklist:string[];requiredMaterials:string[]};
type State={state:string;items:Grant[];lastAttemptAt:number|null;lastSuccessAt:number|null;lastCollectionAttemptAt?:number|null;errorCode?:string;sourceErrors?:Array<{source:string;code:string}>;code?:string};
/** UX-18: 지원사업 영역의 한국어 문구(사용자 요청, ui-english 예외). 통합 경로가 없는 서버에서만 쓰인다. */
export default function NotionGrants({projectId}:{projectId:string}){
 const [data,setData]=useState<State|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false);
 const request=useCallback(async(manual=false)=>{const r=await fetch('/api/project-programs/notion?projectId='+encodeURIComponent(projectId),{method:manual?'POST':'GET',credentials:'same-origin',headers:manual?{'Content-Type':'application/json'}:undefined});if(!r.ok)throw Error();return await r.json() as State;},[projectId]);
 const read=useCallback(async()=>{setBusy(true);try{setData(await request(true));setError(false);}catch{setError(true);}finally{setBusy(false);}},[request]);
 useEffect(()=>{
  let live=true;
  const load=()=>{void request().then(next=>{if(live){setData(next);setError(false);}},()=>{if(live)setError(true);}).finally(()=>{if(live)setBusy(false);});};
  load();
  const refresh=()=>{if(document.visibilityState==='visible'){setBusy(true);load();}};
  const timer=setInterval(refresh,300000);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[request]);
 const fmt=(n:number|null|undefined)=>n?new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Seoul'}).format(n):'아직 없음';
 return <Disclosure title="Notion 자동 추적" meta={data?.lastSuccessAt?'마지막 Notion 읽기 '+fmt(data.lastSuccessAt):'연결 확인 전'}>
  <p className="v2-meta">공식 공고 → Notion → 이 목록. 수집은 매일 0시(한국 시간)에 실행됩니다. Notion 변경은 이 화면을 열 때, 다시 볼 때, 보이는 동안 5분마다 확인합니다. 신청은 하지 않습니다.</p>
  <p className="v2-meta" role="status">{error?'확인하지 못했습니다. 이전에 불러온 기록은 그대로입니다.':busy?'확인 중…':data?.state==='notion_permission_required'||data?.errorCode==='notion_permission_required'?'Notion 연결에 지원사업 데이터베이스 접근 권한이 필요합니다.':data?.state==='notion_not_configured'?'Notion 연결이 설정되지 않았습니다.':data?.errorCode==='notion_request_blocked'?'Notion이 요청을 막았습니다. 연결 설정을 확인하세요.':data?.state==='error'?'Notion을 읽지 못했습니다('+(data.errorCode??'unavailable')+'). 마지막 성공 기록은 그대로입니다.':data?.state==='partial'?'Notion 읽기는 성공했고 일부 공식 출처나 쓰기 확인이 필요합니다.':data?.state?'상태: '+data.state:'아직 확인 전'}</p>
  <p className="v2-meta">마지막 Notion 성공: {fmt(data?.lastSuccessAt)} · 마지막 수집 시도: {fmt(data?.lastCollectionAttemptAt)}</p>
  <button className="v2-btn" type="button" disabled={busy} onClick={()=>void read()}>공식 출처 확인·Notion 새로고침</button>
  {data?.sourceErrors?.map(x=><p key={x.source} className="v2-meta">{x.code} · <a href={x.source} target="_blank" rel="noreferrer">출처</a></p>)}
  {!busy&&data?.items?.length===0&&<p className="v2-meta">동기화된 기록이 없습니다. 지원사업이 없다는 뜻은 아닙니다.</p>}
  {(data?.items??[]).map(p=><Disclosure key={p.id} title={p.title} meta={`${p.applicationClosesOn&&p.applicationClosesOn<new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date())?'접수 종료 · ':''}${p.applicationOpensOn??'미정'} – ${p.applicationClosesOn??'미정'}`}>
   <p className="v2-meta">{p.datesConfirmed?'직접 확인한 날짜':'공식 날짜 · 사용자 확인 전'} · 게시 {p.publishedOn??'미상'}</p>
   <p className="v2-meta v2-break-any">{p.periodText}</p><p className="v2-meta v2-break-any">{p.summary}</p>
   {p.eligibilityChecklist.map((t,i)=><p className="v2-meta v2-break-any" key={'e'+i}>{t}</p>)}
   {p.requiredMaterials.map((t,i)=><p className="v2-meta v2-break-any" key={'r'+i}>{t}</p>)}
   <div className="v2-quick-row"><a className="v2-btn" href={p.sourceUrl} target="_blank" rel="noreferrer">공식 공고</a><a className="v2-btn" href={p.notionUrl} target="_blank" rel="noreferrer">Notion에서 열기</a></div>
   {p.forms.map(f=><a className="v2-text-link v2-break-any" key={f.url} href={f.url} target="_blank" rel="noreferrer">{f.name||'공식 양식·첨부'}</a>)}
  </Disclosure>)}
 </Disclosure>;
}
