import {createHash} from 'node:crypto';
import {htmlToSafeText} from '../gmail/content.mjs';
export const KSTARTUP='https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do';
export const MODOO='https://www.modoo.or.kr/';
export const MODOO_OFFICIAL='https://www.mss.go.kr/site/smba/ex/bbs/View.do?bcIdx=1070586&cbIdx=310';
export const MSS_LIST='https://www.mss.go.kr/site/smba/ex/bbs/List.do?cbIdx=310';
const hosts=new Set(['www.k-startup.go.kr','k-startup.go.kr','www.mss.go.kr','mss.go.kr','www.modoo.or.kr','modoo.or.kr']);
export const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function officialUrl(raw,base){try{const u=new URL(raw.replace(/&amp;/g,'&'),base);if(u.protocol!=='https:'||!hosts.has(u.hostname)||u.username||u.password||u.port||u.hash)return null;return u.href;}catch{return null;}}
export function isoDate(raw){const m=/^(20\d{2})[-.](\d{1,2})[-.](\d{1,2})$/.exec(raw??'');if(!m)return null;const s=`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;try{return new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s?s:null;}catch{return null;}}
function dates(s){return [...s.matchAll(/20\d{2}[-.]\d{1,2}[-.]\d{1,2}/g)].map(m=>isoDate(m[0])).filter(Boolean);}
export function assertPage(html){if(typeof html!=='string'||html.length>1_500_000||/Vercel Security Checkpoint|captcha|서비스 접속이 차단/i.test(html))throw Error('source_blocked');if(html.length<80)throw Error('source_invalid');}
export function parseNotice(html,url,titleHint=''){
 assertPage(html);url=officialUrl(url);if(!url)throw Error('source_invalid');const u=new URL(url),mss=u.hostname.endsWith('mss.go.kr');
 const field=name=>{const re=mss?new RegExp('<th[^>]*>\\s*'+name+'\\s*</th>\\s*<td[^>]*>([\\s\\S]*?)</td>','i'):new RegExp('<p[^>]*>\\s*'+name+'\\s*</p>\\s*<p[^>]*>([\\s\\S]*?)</p>','i');return htmlToSafeText(re.exec(html)?.[1]??'');};
 const title=titleHint||htmlToSafeText((mss?/<h[234][^>]*class=["'][^"']*(?:title|tit)[^"']*["'][^>]*>([\s\S]*?)<\/h[234]>/i:/<p[^>]*class=["']title["'][^>]*>([\s\S]*?)<\/p>/i).exec(html)?.[1]??'');
 if(!title||title.length>200)throw Error('source_title_missing');const period=field(mss?'신청기간':'접수기간'),range=dates(period);const published=dates(field('등록일')||field('등록일자'))[0]??null;
 const attachments=[];for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){const link=officialUrl(m[1],url);if(!link||!/(?:Download\.do|fileDownload|fileDown|\.(?:pdf|hwpx?|docx?|xlsx?|zip)(?:\?|$))/i.test(link))continue;if(!attachments.some(x=>x.url===link))attachments.push({url:link,name:htmlToSafeText(m[2]).slice(0,120)||'Official attachment'});if(attachments.length===6)break;}
 const text=htmlToSafeText(html);const eligibility=field('지원대상')||field('대상');const sourceId=mss?u.searchParams.get('bcIdx'):u.searchParams.get('pbancSn');if(!/^\d{4,10}$/.test(sourceId??''))throw Error('source_identity_missing');
 const year=Number(/20\d{2}/.exec(title)?.[0]??published?.slice(0,4)??range[0]?.slice(0,4));if(!year||year<2025||year>2035)throw Error('source_year_missing');
 const entry={key:(mss?'mss:':'kstartup:')+sourceId,title,sourceUrl:url,year,organizer:mss?'중소벤처기업부':field('주관기관명'),publishedOn:published,opensOn:range.length===2?range[0]:null,closesOn:range.length===2&&range[0]<=range[1]?range[1]:null,periodText:period.slice(0,300),eligibility:eligibility.slice(0,1000),attachments,summary:(eligibility||period||'공식 공고 확인. 자세한 내용은 원문과 첨부파일 참조.').slice(0,1000)};
 entry.hash=digest(entry);return entry;
}
const relevant=/예비창업|초기창업|창업패키지|제품화|시제품|제조창업|IP\s*디딤돌|IP\s*나래|모두의\s*창업|지식재산|포장재/;
export function discoverNotices(html,base){assertPage(html);if(!/go_view\(|doBbsFView\(|검색된.*없|조회된.*없|등록된.*없/.test(html))throw Error('source_layout_changed');const out=[];for(const m of html.matchAll(/<a\b[^>]*(?:href|onclick)=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){const title=htmlToSafeText(m[2]).replace(/새로운게시글/g,'').trim();if(!relevant.test(title)||title.length>200)continue;const id=/go_view(?:_blank)?\((\d+)\)/.exec(m[1])?.[1];const url=id?KSTARTUP+'?schM=view&pbancSn='+id:officialUrl(m[1],base);if(!url||!/[?&](?:bcIdx|pbancSn)=\d+/.test(url))continue;if(!out.some(x=>x.url===url))out.push({url,title});}for(const m of html.matchAll(/<tr\b[^>]*onclick="doBbsFView\('310','(\d+)'[^"]*"[^>]*title="([^"]+)"/gi)){const title=htmlToSafeText(m[2]);if(relevant.test(title)&&title.length<=200){const url='https://www.mss.go.kr/site/smba/ex/bbs/View.do?cbIdx=310&bcIdx='+m[1];if(!out.some(x=>x.url===url))out.push({url,title});}}return out.slice(0,20);}
export async function readOfficial(url,fetchImpl=fetch){if(!officialUrl(url))throw Error('source_invalid');const response=await fetchImpl(url,{redirect:'manual',signal:AbortSignal.timeout(7000),headers:{'User-Agent':'YONGJU OS public grant monitor'}});if(!response.ok||response.status>=300)throw Error(response.status===403||response.status===429?'source_blocked':'source_unavailable');const reader=response.body?.getReader();if(!reader)throw Error('source_invalid');let size=0;const parts=[];while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_500_000){await reader.cancel();throw Error('source_too_large');}parts.push(value);}return new TextDecoder().decode(Buffer.concat(parts.map(x=>Buffer.from(x))));}
export async function collectGrantNotices({fetchImpl=fetch}={}){
 const errors=[],groups=[],candidates=[{url:MODOO_OFFICIAL,title:'2026년 모두의 창업 프로젝트 2차 모집 공고'}];
 // Fixed public lists only, no arbitrary URL crawling or security checkpoint bypass.
 for(const url of [MSS_LIST+'&tgtTypeCd=SUB_CONT&searchKey='+encodeURIComponent('모두의 창업'),KSTARTUP+'?schStr='+encodeURIComponent('예비창업'),KSTARTUP+'?schStr='+encodeURIComponent('시제품')]){try{groups.push(discoverNotices(await readOfficial(url,fetchImpl),url));}catch(e){errors.push({source:url,code:e.message});}}
 try{assertPage(await readOfficial(MODOO,fetchImpl));}catch(e){errors.push({source:MODOO,code:e.message});}
 // Interleave fixed feeds so old MSS notices cannot starve current K-Startup feeds.
 const identity=x=>{const u=new URL(x.url);return u.hostname+':'+(u.searchParams.get('bcIdx')??u.searchParams.get('pbancSn'));};
 const seen=new Set(candidates.map(identity));
 while(groups.some(g=>g.length)&&candidates.length<5){for(const g of groups){let c;while(g.length){const next=g.shift();if(!seen.has(identity(next))){c=next;break;}}if(c){candidates.push(c);seen.add(identity(c));}if(candidates.length===5)break;}}
 const items=[];for(const c of candidates){try{items.push(parseNotice(await readOfficial(c.url,fetchImpl),c.url,c.title));}catch(e){errors.push({source:c.url,code:e.message});}}
 return {items,errors,coverage:'up to 20 links per fixed list; at most 5 notice details per run; no exhaustive coverage'};
}
