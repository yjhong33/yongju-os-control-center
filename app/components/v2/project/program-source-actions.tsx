"use client";
import {useState} from "react";
import {usePrivateRead} from "../private-read";
import Disclosure from "../disclosure";
type Read={active:boolean;settings:{lastRunAt:number|null;lastSuccessAt:number|null;lastFailureCode:string|null};sourceHealth:{total:number;unhealthy:number};discovery:{state:string;lastSuccessAt?:number|null;verificationState?:string|null}};
export default function ProgramSourceActions({projectId,onChanged}:{projectId:string;onChanged:()=>void}){
 const read=usePrivateRead<Read>('/api/project-programs/reminders');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState<string|null>(null),[error,setError]=useState<string|null>(null);
 const [unlinked,setUnlinked]=useState<Array<{sourceId:string;title:string;sourceUrl:string}>>([]);
 const configured=read.data?.discovery?.state==='configured_unverified';
 const run=async(action:'register-references'|'discover')=>{setBusy(true);setMessage(null);setError(null);try{const r=await fetch('/api/project-programs/'+action,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({projectId})}),d=await r.json() as {ok?:boolean;code?:string;state?:string;imported?:number;unlinkedNotices?:number;unlinked?:Array<{sourceId:string;title:string;sourceUrl:string}>};if(!r.ok||d.ok===false)throw Error(d.code??'unavailable');setUnlinked(d.unlinked??[]);setMessage(action==='register-references'?'기존 공식 출처의 추적 등록을 확인했습니다. 수집 전에는 일정·자격을 확정하지 않습니다.':d.state==='not_configured'?'신규 공고 수집 연결이 필요합니다. 외부 조회는 실행하지 않았습니다.':d.state==='no_due_targets'?'최근 확인한 내용이 있어 이번에는 다시 조회하지 않았습니다.':`신규 공고 후보 ${d.imported??0}건을 저장했습니다. 공식 원문에서 일정·자격을 확인해 주세요.${d.unlinkedNotices?` 대상 연도 확인이 필요한 항목 ${d.unlinkedNotices}건은 자동 등록하지 않았습니다.`:""}`);read.retry();onChanged();}catch(e){setError(e instanceof Error&&e.message==='unauthenticated'?'로그인이 만료됐습니다. 다시 로그인한 뒤 확인해 주세요.':'공식 출처의 조회 또는 저장에 실패했습니다. 기존 정보와 마지막 성공 기록은 유지됩니다.');}finally{setBusy(false);}};
 const summary=read.loading?'설정 확인 중':read.error?'상태 확인 실패':!read.data?.sourceHealth?.total?'추적 출처 등록 전':read.data.active?'최근 출처 확인됨':'확인 대기·재확인 항목 있음';
 return <Disclosure title="출처 갱신 관리" meta={summary}>
  <p className="v2-meta" style={{margin:0}}>등록한 공식 출처는 매주 월요일 오전 10시에 순서대로(한 번에 최대 2곳), 사용자가 확인해 저장한 마감은 매일 자정에 확인합니다. 페이지 변경은 일정·자격 확정과 다릅니다.</p>
  <button type="button" className="v2-btn" disabled={busy} onClick={()=>void run('register-references')}>기존 공식 출처 추적 등록</button>
  <p id="program-discovery-state" className="v2-meta" style={{margin:0}}>{configured?'신규 공고 수집 연결 설정이 있습니다. 실제 조회 결과는 각 출처의 마지막 확인 기록을 기준으로 봅니다.':'신규 공고 자동 수집은 별도 연결 전입니다. 등록한 공식 페이지의 변경 확인은 따로 유지됩니다.'} 최근 공식 공고 20건 중 관련 후보를 한 번에 최대 5건 확인합니다. <a href="https://bizinfo.go.kr/apiDetail.do?id=bizinfoApi" target="_blank" rel="noopener noreferrer">공식 연결 안내</a></p>
  <button type="button" className="v2-btn" disabled={busy||read.loading} onClick={read.retry}>연결 상태 다시 확인</button>
  <button type="button" className="v2-btn" disabled={busy||!configured} aria-describedby="program-discovery-state" onClick={()=>void run('discover')}>신규 공고 확인</button>
  {message&&<p role="status" className="v2-meta" style={{margin:0}}>{message}</p>}
  {unlinked.length>0&&<ul className="v2-list">{unlinked.map(x=><li key={x.sourceId} className="v2-row"><a href={x.sourceUrl} target="_blank" rel="noopener noreferrer" className="v2-break-any">{x.title}</a><span className="v2-meta">대상 연도 확인 필요</span></li>)}</ul>}
  {(error||read.error)&&<p role="alert" className="v2-meta" style={{margin:0}}>{error??'갱신 상태를 불러오지 못했습니다.'}</p>}
 </Disclosure>;
}
