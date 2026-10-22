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
 const run=async(action:'register-references'|'discover')=>{setBusy(true);setMessage(null);setError(null);try{const r=await fetch('/api/project-programs/'+action,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({projectId})}),d=await r.json() as {ok?:boolean;code?:string;state?:string;imported?:number;unlinkedNotices?:number;unlinked?:Array<{sourceId:string;title:string;sourceUrl:string}>};if(!r.ok||d.ok===false)throw Error(d.code??'unavailable');setUnlinked(d.unlinked??[]);setMessage(action==='register-references'?'기존 공식 출처를 추적 대상으로 등록했습니다. 수집 전까지 날짜와 자격은 미확정입니다.':d.state==='not_configured'?'새 공고 수집은 연결이 먼저 필요합니다. 아무것도 가져오지 않았습니다.':d.state==='no_due_targets'?'최근에 확인해서 다시 가져오지 않았습니다.':`새 공고 후보 ${d.imported??0}건을 저장했습니다. 날짜와 자격은 공식 페이지에서 확인하세요.${d.unlinkedNotices?` ${d.unlinkedNotices}건은 대상 연도가 필요해 자동으로 추가하지 않았습니다.`:""}`);read.retry();onChanged();}catch(e){setError(e instanceof Error&&e.message==='unauthenticated'?'로그인이 만료되었습니다. 다시 로그인한 뒤 시도하세요.':'공식 출처를 가져오거나 저장하지 못했습니다. 기존 정보와 마지막 성공 확인은 그대로입니다.');}finally{setBusy(false);}};
 const summary=read.loading?'설정 확인 중':read.error?'상태 확인 불가':!read.data?.sourceHealth?.total?'추적 중인 출처 없음':read.data.active?'최근 확인됨':'일부 출처 대기 또는 재확인 필요';
 return <Disclosure title="출처 갱신" meta={summary}>
  <p className="v2-meta" style={{margin:0}}>등록된 공식 출처는 매주 월요일 10시에 확인합니다(한 번에 최대 2곳). 저장한 마감일은 매일 0시에 확인합니다. 페이지 변경이 날짜·자격 확정을 뜻하지는 않습니다.</p>
  <button type="button" className="v2-btn" disabled={busy} onClick={()=>void run('register-references')}>기존 출처 등록</button>
  <p id="program-discovery-state" className="v2-meta" style={{margin:0}}>{configured?'새 공고 수집이 설정되어 있습니다. 결과는 각 출처의 마지막 확인을 따릅니다.':'새 공고 자동 수집은 아직 연결되지 않았습니다. 등록된 페이지의 변경 확인은 따로 계속됩니다.'} 한 번에 최신 공식 공고 20건 중 관련 후보를 최대 5건 검토합니다. <a href="https://bizinfo.go.kr/apiDetail.do?id=bizinfoApi" target="_blank" rel="noopener noreferrer">공식 API 안내</a></p>
  <button type="button" className="v2-btn" disabled={busy||read.loading} onClick={read.retry}>연결 다시 확인</button>
  <button type="button" className="v2-btn" disabled={busy||!configured} aria-describedby="program-discovery-state" onClick={()=>void run('discover')}>새 공고 확인</button>
  {message&&<p role="status" className="v2-meta" style={{margin:0}}>{message}</p>}
  {unlinked.length>0&&<ul className="v2-list">{unlinked.map(x=><li key={x.sourceId} className="v2-row"><a href={x.sourceUrl} target="_blank" rel="noopener noreferrer" className="v2-break-any">{x.title}</a><span className="v2-meta">대상 연도 필요</span></li>)}</ul>}
  {(error||read.error)&&<p role="alert" className="v2-meta" style={{margin:0}}>{error??'갱신 상태를 불러오지 못했습니다.'}</p>}
 </Disclosure>;
}
