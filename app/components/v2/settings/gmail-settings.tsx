"use client";
import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "../ui";

type GmailStatus={state:string;configured:boolean;lamProjectLinked:boolean;moreAvailable:boolean;lastReadAt:number|null;failure:string|null;scope:string;allowedLabels:string[]};
type GmailApiError={code?:string};
const STATUS:Record<string,{label:string;tone:"done"|"neutral"|"unverified"|"danger"}>={not_connected:{label:"미연결",tone:"neutral"},authorized_read_pending:{label:"동의 완료 · 첫 읽기 대기",tone:"unverified"},connected:{label:"읽기 확인됨",tone:"done"},cached:{label:"이전 읽기 확인",tone:"unverified"},error:{label:"확인 필요",tone:"danger"}};
const ERRORS:Record<string,string>={route_missing:"이 사이트 버전에는 Gmail 연결 기능이 아직 배포되지 않았습니다. 연결되지 않은 상태입니다.",gmail_auth_expired:"Gmail 연결이 만료됐습니다. 다시 연결해 주세요.",gmail_scope_insufficient:"요청한 읽기 전용 권한을 확인할 수 없습니다.",gmail_permission_error:"Gmail 읽기 권한이 거부됐습니다.",gmail_label_missing:"허용된 Study·Daily 라벨을 찾지 못했습니다.",gmail_account_mismatch:"사이트 로그인 계정과 Gmail 계정이 다릅니다.",gmail_rate_limited:"Gmail 요청 한도에 도달했습니다. 잠시 뒤 다시 시도해 주세요.",gmail_unavailable:"Gmail을 확인하지 못했습니다. 메일은 변경되지 않았습니다.",project_link_required:"먼저 프로젝트 상세에서 Lam 온보딩 화면 연결을 계정에 저장해 주세요."};
export default function GmailSettings(){
 const [status,setStatus]=useState<GmailStatus|null>(null),[error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState<string|null>(null);
 const refresh=useCallback(async()=>{try{const r=await fetch("/api/gmail/status",{credentials:"same-origin",cache:"no-store",redirect:"error"});if(r.status===404)throw new Error("route_missing");const data=await r.json() as GmailStatus&GmailApiError;if(!r.ok)throw new Error(data.code??"status_unavailable");setStatus(data);setError(null);}catch(e){setError(e instanceof Error?ERRORS[e.message]??"Gmail 상태를 불러오지 못했습니다.":"Gmail 상태를 불러오지 못했습니다.");}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 const sync=async()=>{setBusy(true);setError(null);setMessage(null);try{const r=await fetch("/api/gmail/sync",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:"{}"});const data=await r.json() as {code?:string;imported:number;duplicates:number;skipped:number;moreAvailable:boolean};if(!r.ok)throw new Error(data.code??"gmail_unavailable");setMessage(`새 수업 ${data.imported}건 · 이미 저장 ${data.duplicates}건 · 수업 외 메일 ${data.skipped}건${data.moreAvailable?" · 다음 페이지가 남아 있습니다":""}`);window.dispatchEvent(new Event("yongju-private-refresh"));await refresh();}catch(e){setError(e instanceof Error?ERRORS[e.message]??"읽기에 실패했습니다. Gmail 내용은 변경되지 않았습니다.":"읽기에 실패했습니다. Gmail 내용은 변경되지 않았습니다.");}finally{setBusy(false);}};
 const current=status?STATUS[status.state]??STATUS.error:null;
 return <section className="v2-panel" aria-labelledby="gmail-h">
  <div className="v2-settings-card-head"><h3 id="gmail-h" className="v2-h2">Gmail · Lam 수업</h3>{current&&<StatusBadge tone={current.tone}>{current.label}</StatusBadge>}</div>
  {!status&&!error&&<p role="status" className="v2-meta">연결 상태를 확인하는 중…</p>}
  {error&&<p role="alert" className="v2-meta">{error} <button type="button" className="v2-link-btn" onClick={()=>void refresh()}>다시 확인</button></p>}
  {status?.state==="not_connected"&&<p className="v2-meta" style={{margin:0}}>사이트 로그인과 별도의 Google Gmail 읽기 연결입니다. 승인된 Study·Daily 라벨의 Lam 수업 메일만 수동으로 가져옵니다.</p>}
  {status?.state==="authorized_read_pending"&&<p className="v2-meta" style={{margin:0}}>읽기 권한은 연결됐습니다. 수동 조회 전에는 수업 자료를 가져오지 않았습니다.</p>}
  {status?.state==="authorized_read_pending"&&!status.lamProjectLinked&&<p className="v2-meta" role="status">자료를 프로젝트에 연결하려면 먼저 프로젝트 상세의 &lsquo;전용 화면 연결&rsquo;에서 Lam 온보딩을 계정에 저장해야 합니다.</p>}
  {status?.state==="connected"&&<p className="v2-meta" style={{margin:0}}>마지막 읽기 확인 {status.lastReadAt?new Intl.DateTimeFormat("ko-KR",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Seoul"}).format(status.lastReadAt):"없음"}. Gmail 상태(읽음·라벨)는 바꾸지 않습니다.</p>}
  {status?.state==="cached"&&<p className="v2-meta" style={{margin:0}}>이전에 읽기를 확인했습니다. 아래에서 직접 갱신할 수 있습니다.</p>}
  {status?.state==="error"&&<p role="alert" className="v2-meta">{ERRORS[status.failure??""]??"Gmail 상태를 확인할 수 없습니다."}</p>}
  {status?.configured&&status.state==="not_connected"&&<a className="v2-btn v2-btn-primary" href="/api/gmail/connect">Gmail 읽기 연결</a>}
  {status?.configured&&["authorized_read_pending","connected","cached"].includes(status.state)&&<button type="button" className="v2-btn v2-btn-primary" disabled={busy||!status.lamProjectLinked} onClick={()=>void sync()}>{busy?"지정 라벨 읽는 중…":status.lamProjectLinked?status.moreAvailable?"다음 수업 페이지 가져오기":"수업 메일 가져오기":"Lam 프로젝트 연결 후 가져오기"}</button>}
  {message&&<p role="status" className="v2-meta">{message} · 본문은 자료함에 보존되고 메일은 변경되지 않았습니다.</p>}
  {!status?.configured&&<details className="v2-details"><summary>서버 연결 설정 필요</summary><p className="v2-meta" style={{margin:0}}>서버에 전용 Gmail OAuth client 설정과 암호화 키가 필요합니다. Google 로그인·Calendar client와 별도로 설정해야 하며 토큰은 브라우저에 저장하지 않습니다.</p></details>}
  <dl className="v2-gmail-map" aria-label="라벨과 프로젝트">
   <div><dt>Study · Daily</dt><dd>Lam 온보딩 · 수업 메일만 {status?.lamProjectLinked?"(프로젝트 연결됨)":"(프로젝트 계정 연결 필요)"}</dd></div>
   <div><dt>LAM RESEARCH</dt><dd>가져오지 않음 · 채용·개인 정보가 섞여 있음</dd></div>
   <div><dt>Patents</dt><dd>가져오지 않음 · 특허 사업화 메일 수집은 아직 없음</dd></div>
  </dl>
  <details className="v2-details"><summary>읽기 범위와 보관 방식</summary><p className="v2-meta" style={{margin:0}}>서버 고정 라벨 Study·Daily에서 Lam 수업 제목 형식만 읽습니다. LAM RESEARCH 혼합 라벨·일반 다이제스트·첨부는 가져오지 않습니다. 본문은 안전한 텍스트로 변환해 자료함에 저장하고 수업 날짜·받은 날짜·실제 학습 기록을 따로 유지합니다. 자동 동기화는 없습니다.</p></details>
 </section>;
}
