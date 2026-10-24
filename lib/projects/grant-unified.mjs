/** Read-only projection. Never merge titles or generic agency/list URLs. */
export function officialNoticeIdentity(raw,year){
 if(!Number.isInteger(year))return null;
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;const h=u.hostname.replace(/^www\./,'');let id,kind;
 if(h==='k-startup.go.kr'&&/\/bizpbanc-ongoing\.do$/.test(u.pathname)){id=u.searchParams.get('pbancSn');kind='kstartup';if(!/^\d{4,10}$/.test(id??''))return null;}
 else if(h==='mss.go.kr'&&/\/View\.do$/.test(u.pathname)){id=u.searchParams.get('bcIdx');kind='mss';if(!/^\d{4,10}$/.test(id??''))return null;}
 else if(h==='bizinfo.go.kr'&&/\/selectSIIA200Detail\.do$/.test(u.pathname)){id=u.searchParams.get('pblancId');kind='bizinfo';if(!/^PBLN_\d+$/.test(id??''))return null;}
 else return null;
 return `${kind}:${id}:${year}`;
 }catch{return null;}
}
export const grantStatusLabel=status=>({closed:'접수 종료',open:'접수 중',reference:'참고 자료',unverified:'확인 필요',unannounced:'공고 미확인',preparing:'준비 중',submitted:'신청 완료',selected:'선정',rejected:'미선정'})[status]??'확인 필요';
export const grantTrackingLabel=state=>({ok:'최근 조회 성공',cached:'마지막 성공 자료',partial:'일부 출처 확인 필요',error:'조회 실패 · 마지막 성공 상태 확인',expired:'자료 유효기간 경과 · 재확인 필요',not_checked:'아직 조회하지 않음',notion_not_configured:'Notion 연결 설정 필요',cache_invalid:'저장 자료 확인 필요',busy:'갱신 중',cooldown:'잠시 후 다시 확인',project_mapping_required:'프로젝트 연결 확인 필요'})[state]??'연결 상태 확인 필요';
const labels={manual:'직접 등록',notion:'Notion 자동 추적',snapshot:'과거 참고 자료'};
export function unifyGrants({manual=[],notion=[],snapshots=[],tracking={}}={}){
 const records=[...manual.map(record=>({kind:'manual',record})),...notion.map(record=>({kind:'notion',record})),...snapshots.map(p=>({kind:'snapshot',record:{...p,id:'snapshot_'+p.key,title:p.name,targetYear:p.key.includes('2027')?2027:2026,sourceUrl:p.links?.[0]?.url,eligibilityChecklist:p.eligibility,requiredMaterials:p.documents,forms:[],applicationOpensOn:null,applicationClosesOn:null,datesConfirmed:0,status:'reference',version:0}}))];
 // register-references copies this exact snapshot tuple. This relation is local
 // provenance, not an assertion that a generic URL identifies an official notice.
 const referenceKey=(p)=>{let url;try{url=new URL(p.sourceUrl).href;}catch{return null;}return JSON.stringify([p.title,p.targetYear,url]);};
 const references=new Map(records.filter(e=>e.kind==='snapshot').map(e=>[referenceKey(e.record),'linked_reference:'+e.record.key]));
 const groups=[];
 for(const entry of records){const p=entry.record;const keys=new Set([p.sourceUrl,...(entry.kind==='snapshot'?p.links?.map(x=>x.url)??[]:[])].map(u=>officialNoticeIdentity(u,p.targetYear)).filter(Boolean));if(entry.kind==='manual'||entry.kind==='snapshot'){const reference=references.get(referenceKey(p));if(reference)keys.add(reference);}const matches=groups.filter(g=>[...keys].some(k=>g.keys.has(k)));
 let g=matches[0];if(!g){g={keys:new Set(),entries:[]};groups.push(g);}for(const extra of matches.slice(1)){extra.entries.forEach(x=>g.entries.push(x));extra.keys.forEach(k=>g.keys.add(k));groups.splice(groups.indexOf(extra),1);}keys.forEach(k=>g.keys.add(k));g.entries.push(entry);
 }
 const rank=e=>e.kind==='manual'&&e.record.datesConfirmed?0:e.kind==='notion'?1:e.kind==='manual'?2:3;
 const items=groups.map(g=>{const entries=[...g.entries].sort((a,b)=>rank(a)-rank(b));const primary=entries[0],p=primary.record;const manualRecord=entries.find(e=>e.kind==='manual')?.record;const category=entries.some(e=>e.kind!=='snapshot')?'tracking':'reference';return {...p,id:entries.find(e=>e.kind==='manual')?.record.id??p.id,manualRecordId:manualRecord?.id??null,manualVersion:manualRecord?.version??null,identityKeys:[...g.keys],category,categoryLabel:category==='tracking'?'현재 추적':'과거 참고',displayStatus:grantStatusLabel(p.deadlineState==='closed'?'closed':p.status),sourceLabel:[...new Set(entries.map(e=>labels[e.kind]))].join(' · '),sources:entries.map(e=>({kind:e.kind,id:e.record.id,url:e.record.sourceUrl,lastSuccessAt:e.record.lastSuccessAt??null,state:e.kind==='snapshot'?'reference':e.kind==='notion'?tracking.state:e.record.sourceState??'pending',record:e.record}))};});
 return {items,tracking:{...tracking,displayLabel:grantTrackingLabel(tracking.state)}};
}
