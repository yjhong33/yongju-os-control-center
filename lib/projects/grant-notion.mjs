import {NOTION_LOCAL_VERSION} from '../notion/local-contract.mjs';
import {officialUrl,isoDate} from './grant-sources.mjs';
export const GRANT_DATA_SOURCE='b392145a-b62f-4149-9177-065f881365a0';
const text=p=>(p?.rich_text??p?.title??[]).map(x=>x.plain_text??x.text?.content??'').join('');
const rich=v=>({rich_text:[{text:{content:String(v??'').slice(0,2000)}}]});
const date=v=>({date:v?{start:v}:null});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function decodeGrant(page,projectId){
 if(!uuid.test(page.id)||page.parent?.data_source_id!==GRANT_DATA_SOURCE||page.in_trash||page.archived)return null;const p=page.properties??{};
 if(text(p['App project ID'])!==projectId)return null;const sourceUrl=officialUrl(p['공식 원문']?.url??'');if(!sourceUrl)return null;
 const title=text(p['공고']),year=p['대상 연도']?.number;if(!title||title.length>200||!Number.isInteger(year)||year<2025||year>2035)return null;
 let forms=[];try{forms=JSON.parse(text(p['양식 링크'])||'[]').filter(x=>typeof x.name==='string'&&officialUrl(x.url)).slice(0,6);}catch{/* malformed property stays empty */}
 const value=n=>isoDate(p[n]?.date?.start),ownOpen=value('접수 시작'),ownClose=value('마감');
 return {id:'notion_'+page.id,title,targetYear:year,sourceUrl,notionUrl:'https://www.notion.so/'+page.id.replaceAll('-',''),formUrl:forms[0]?.url??null,forms,applicationOpensOn:ownOpen??value('공식 접수 시작'),applicationClosesOn:ownClose??value('공식 마감'),publishedOn:value('게시일'),datesConfirmed:p['일정 확정']?.checkbox&&!!ownOpen&&!!ownClose?1:0,status:p['검토 상태']?.select?.name==='종료'?'closed':'unverified',version:1,writingState:p['작성 상태']?.select?.name??'미시작',eligibilityChecklist:[text(p['자격 요약'])].filter(Boolean),requiredMaterials:[text(p['필요 자료'])].filter(Boolean),sourceState:'ok',lastSuccessAt:Date.parse(p['마지막 확인']?.date?.start??'')||null,source:'notion_cache',editedAt:page.last_edited_time??null,summary:text(p['공식 요약']),periodText:text(p['접수 안내'])};
}
export function createGrantNotion({token,fetchImpl=fetch,pause=ms=>new Promise(r=>setTimeout(r,ms))}){
 async function request(path,method='GET',body){
  if(typeof token!=='string'||!token)throw Error('notion_not_configured');
  const writing=method==='PATCH'||method==='POST'&&!path.endsWith('/query');
  await pause(350);let r;
  try{r=await fetchImpl('https://api.notion.com/v1'+path,{method,headers:{Authorization:'Bearer '+token,'Notion-Version':NOTION_LOCAL_VERSION,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'manual',signal:AbortSignal.timeout(10000)});}
  catch{throw Error(writing?'notion_write_unknown':'notion_network_unavailable');}
  if(!r.ok){let code;try{const d=await r.json();if(d.code==='public_api_request_blocked')code='notion_request_blocked';}catch{/* do not expose third-party error bodies */}
   throw Error(code??(r.status===401?'notion_auth_expired':r.status===403?'notion_permission_required':r.status===404?'notion_source_missing':r.status===429?'notion_rate_limited':writing?'notion_write_unknown':'notion_http_'+r.status));}
  let d;try{d=await r.json();}catch{throw Error(writing?'notion_write_unknown':'notion_invalid_response');}return d;
 }
 async function schema(){const d=await request('/data_sources/'+GRANT_DATA_SOURCE);if(d.id!==GRANT_DATA_SOURCE)throw Error('notion_schema_mismatch');for(const [k,t] of Object.entries({'공고':'title','공고 키':'rich_text','App project ID':'rich_text','공식 원문':'url','대상 연도':'number','공식 접수 시작':'date','공식 마감':'date','게시일':'date','양식 링크':'rich_text','공식 요약':'rich_text','수집 해시':'rich_text','마지막 확인':'date','수집 상태':'select','접수 안내':'rich_text'})){if(d.properties?.[k]?.type!==t)throw Error('notion_schema_mismatch');}return true;}
 async function query(filter){const items=[];let cursor;for(let i=0;i<4;i++){const d=await request('/data_sources/'+GRANT_DATA_SOURCE+'/query','POST',{page_size:100,filter,...(cursor?{start_cursor:cursor}:{})});if(!Array.isArray(d.results)||typeof d.has_more!=='boolean')throw Error('notion_invalid_response');items.push(...d.results);if(!d.has_more)return items;if(typeof d.next_cursor!=='string')throw Error('notion_invalid_response');cursor=d.next_cursor;}throw Error('notion_partial_read');}
 return {schema,async list(projectId){return (await query({property:'App project ID',rich_text:{equals:projectId}})).map(p=>decodeGrant(p,projectId)).filter(Boolean);},async upsert(item,projectId,now){const rows=await query({and:[{property:'공고 키',rich_text:{equals:item.key}},{property:'App project ID',rich_text:{equals:projectId}}]});if(rows.length>1)throw Error('notion_duplicate_key');const properties={'공식 원문':{url:item.sourceUrl},'대상 연도':{number:item.year},'게시일':date(item.publishedOn),'공식 접수 시작':date(item.opensOn),'공식 마감':date(item.closesOn),'양식 링크':rich(JSON.stringify(item.attachments)),'공식 요약':rich(item.summary),'접수 안내':rich(item.periodText),'수집 해시':rich(item.hash),'마지막 확인':date(new Date(now).toISOString()),'수집 상태':{select:{name:'확인됨'}}};
 if(rows.length){const p=rows[0];if(!uuid.test(p.id)||p.parent?.data_source_id!==GRANT_DATA_SOURCE||p.archived||p.in_trash||text(p.properties?.['App project ID'])!==projectId)throw Error('notion_invalid_response');if(text(p.properties?.['수집 해시'])===item.hash)return {changed:false};await request('/pages/'+p.id,'PATCH',{properties});return {changed:true};}
 await request('/pages','POST',{parent:{type:'data_source_id',data_source_id:GRANT_DATA_SOURCE},properties:{...properties,'공고':{title:[{text:{content:item.title}}]},'공고 키':rich(item.key),'App project ID':rich(projectId),'검토 상태':{select:{name:'후보'}},'매핑 상태':{select:{name:'미연결'}},'자격 요약':rich(item.eligibility)}});return {changed:true};}};
}
