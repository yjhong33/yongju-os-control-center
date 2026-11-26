import {createHash} from 'node:crypto';
import {htmlToSafeText} from '../gmail/content.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
export const BIZINFO_FEED='https://www.bizinfo.go.kr/uss/rss/bizinfoApi.do';
const BIZINFO_REFERENCE='https://www.bizinfo.go.kr/apiDetail.do?id=bizinfoApi';
const field=(xml,name)=>{const raw=new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+name+'>','i').exec(xml)?.[1]??'';return htmlToSafeText(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1'));};
export function parseBizinfoNotices(xml){
 if(typeof xml!=='string'||xml.length>1_048_576||/<!DOCTYPE|<!ENTITY/i.test(xml)||!/<rss\b/i.test(xml)||!/<channel\b/i.test(xml))throw Error('feed_unavailable');
 const result=[];
 for(const block of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)){
  if(result.length>=20)break;const raw=block[1],title=field(raw,'title')||field(raw,'pblancNm'),sourceId=field(raw,'seq')||field(raw,'pblancId'),link=field(raw,'link')||field(raw,'pblancUrl');
  if(!/예비창업|IP\s*디딤돌|지식재산.*창업/i.test(title)||!/^PBLN_[0-9]{8,30}$/.test(sourceId)||title.length>200)continue;
  let url;try{url=new URL(link);}catch{continue;}
  if(url.protocol!=='https:'||!['bizinfo.go.kr','www.bizinfo.go.kr'].includes(url.hostname)||url.username||url.password||url.port||url.searchParams.get('pblancId')!==sourceId)continue;
  const published=field(raw,'pubDate')||field(raw,'creatPnttm'),year=/(20\d{2})년?/.exec(title)?.[1];
  result.push({sourceId,title,sourceUrl:url.href,year:year?Number(year):null,publishedYear:/^(20\d{2})/.exec(published)?.[1]??null,organizer:(field(raw,'author')||field(raw,'jrsdInsttNm')).slice(0,200),period:field(raw,'reqstDt')||field(raw,'reqstBeginEndDe')});
 }
 return [...new Map(result.map(x=>[x.sourceId,x])).values()];
}
// Official public notices only. The key is sent only to the fixed official API and never persisted or logged.
export async function runBizinfoDiscovery({db,key,now=Date.now(),fetchImpl=fetch,owner=undefined,projectId=undefined,force=false}){
 if(typeof key!=='string'||!key||key.length>512)return {state:'not_configured',checked:0,imported:0};
 const rows=(await db.prepare("SELECT p.user_id AS owner,p.id AS projectId FROM life_projects p JOIN project_workspace_profiles w ON w.user_id=p.user_id AND w.project_id=p.id AND w.workspace_kind='patent' WHERE p.deleted_at IS NULL AND p.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM project_reminder_settings r WHERE r.user_id=p.user_id AND r.weekly_check_enabled=0)"+(owner?' AND p.user_id=? AND p.id=?':" AND EXISTS(SELECT 1 FROM project_programs pr JOIN project_program_sources sr ON sr.user_id=pr.user_id AND sr.program_id=pr.id WHERE pr.user_id=p.user_id AND pr.project_id=p.id)")+' ORDER BY p.user_id,p.id LIMIT 1').bind(...(owner?[owner,projectId]:[])).all()).results??[];
 const targets=[];
 for(const p of rows){const id='feed_'+hash(p.owner+'\0'+p.projectId).slice(0,40),sourceId='source_'+id;const old=await db.prepare('SELECT next_check_at AS nextCheckAt,last_checked_at AS lastCheckedAt FROM project_program_sources WHERE user_id=? AND id=?').bind(p.owner,sourceId).first();if(old&&(force?old.lastCheckedAt>now-120000:old.nextCheckAt>now))continue;
  await db.batch([db.prepare("INSERT OR IGNORE INTO project_programs(user_id,id,project_id,title,target_year,source_url,status,created_at,updated_at) VALUES(?,?,?,'기업마당 신규 공고 확인',?,?,'monitoring',?,?)").bind(p.owner,id,p.projectId,Number(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(now)).slice(0,4)),BIZINFO_REFERENCE,now,now),db.prepare("INSERT OR IGNORE INTO project_program_sources(user_id,id,program_id,source_url,state,failure_count) VALUES(?,?,?,?,'pending',0)").bind(p.owner,sourceId,id,BIZINFO_REFERENCE)]);targets.push({...p,id,sourceId});
 }
 if(!targets.length)return {state:'no_due_targets',checked:0,imported:0};
 let imported=0;
 try{
  const url=new URL(BIZINFO_FEED);url.search=new URLSearchParams({crtfcKey:key,dataType:'rss',searchCnt:'20',pageUnit:'20',pageIndex:'1'});
  const response=await fetchImpl(url,{redirect:'error',signal:AbortSignal.timeout(5000)});if(!response.ok)throw Error('feed_unavailable');
  const reader=response.body?.getReader(),parts=[];let size=0;if(reader)while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1_048_576){await reader.cancel();throw Error('feed_unavailable');}parts.push(value);}const xml=Buffer.concat(parts.map(x=>Buffer.from(x))).toString('utf8'),notices=parseBizinfoNotices(xml).slice(0,5),items=notices.filter(x=>x.year!==null),unlinkedNotices=notices.length-items.length;
  for(const p of targets){for(const item of items){const existing=await db.prepare('SELECT id FROM project_programs WHERE user_id=? AND project_id=? AND source_url=?').bind(p.owner,p.projectId,item.sourceUrl).first();const id=existing?.id??'program_'+hash(p.owner+'\0'+p.projectId+'\0'+item.sourceUrl).slice(0,40),priorSource=await db.prepare('SELECT id FROM project_program_sources WHERE user_id=? AND program_id=? AND source_url=?').bind(p.owner,id,item.sourceUrl).first(),sourceId=priorSource?.id??'source_'+id.slice(8),revision=hash(JSON.stringify(item)),eventKey='bizinfo:'+p.projectId+':'+item.sourceId+':'+revision;
    const saved=await db.prepare("INSERT INTO project_programs(user_id,id,project_id,title,organizer,target_year,source_url,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'unverified',?,?) ON CONFLICT(user_id,id) DO NOTHING RETURNING id").bind(p.owner,id,p.projectId,item.title,item.organizer,item.year,item.sourceUrl,now,now).first();if(saved)imported++;
    await db.batch([db.prepare("INSERT OR IGNORE INTO project_program_sources(user_id,id,program_id,source_url,state,failure_count) VALUES(?,?,?,?,'pending',0)").bind(p.owner,sourceId,id,item.sourceUrl),db.prepare("INSERT OR IGNORE INTO project_program_events(user_id,id,program_id,source_id,event_key,event_type,state,evidence_url,created_at) VALUES(?,?,?,?,?,'source_changed','unread',?,?)").bind(p.owner,'notice_'+hash(eventKey).slice(0,40),id,sourceId,eventKey,item.sourceUrl,now)]);
   }
   await db.prepare("UPDATE project_program_sources SET state='ok',last_checked_at=?,last_success_at=?,content_hash=?,next_check_at=?,last_error_code=NULL,failure_count=0 WHERE user_id=? AND id=?").bind(now,now,hash(xml),now+7*86400000,p.owner,p.sourceId).run();
  }
  return {state:'checked',checked:targets.length,imported,matchingNotices:items.length,unlinkedNotices,unlinked:notices.filter(x=>x.year===null).map(({sourceId,title,sourceUrl})=>({sourceId,title,sourceUrl,reason:'target_year_missing'})),coverage:'latest_20_official_notices',maxMatchingPerRun:5,datesConfirmed:false};
 }catch{for(const p of targets)await db.prepare("UPDATE project_program_sources SET state='error',last_checked_at=?,next_check_at=?,last_error_code='feed_unavailable' WHERE user_id=? AND id=?").bind(now,now+7*86400000,p.owner,p.sourceId).run();return {state:'failed',checked:0,imported,partial:imported>0,code:'feed_unavailable'};}
}
