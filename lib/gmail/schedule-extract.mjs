import {conditionGuard} from '../notion/d1-core.mjs';
import {createHash,randomUUID} from 'node:crypto';

/** Conservative: only explicit ISO dates, no year or relative-date inference. */
export function extractMailSchedules(body){
 const result=[];
 for(const raw of String(body??'').split('\n')){
  const line=raw.trim();if(line.length<5||line.length>800||!/(?:마감|기한|일정|회의|미팅|deadline|meeting|due\b)/i.test(line))continue;
  const dates=[...line.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map(m=>m[1]);
  const date=dates.length===1?dates[0]:null;
  const valid=date&&Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
  const change=/(?:취소|변경|정정|수정|cancel|reschedul|updated)/i.test(line);
  const time=/(?:\d{1,2}:\d{2}|\d{1,2}\s*시|\b(?:am|pm)\b)/i.test(line);
  const deadline=/(?:마감|기한|deadline|due\b)/i.test(line);
  const uncertain=/(?:없(?:음|는|다)|아님|아니|예시|예제|가정|가안|미정|미확정|불확실|확인\s*(?:필요|요망|후)|(?:마감|기한)[^\n]{0,15}(?:예정|인지)|(?:예정|tentative|example|hypothetical|unconfirmed|not\s+(?:due|confirmed)|no\s+deadline))/i.test(line);
  const title=line.replace(/\b\d{4}-\d{2}-\d{2}\b/g,'').replace(/\s+/g,' ').replace(/^[\s:—–|-]+|[\s:—–|-]+$/g,'').slice(0,300)||line.slice(0,300);
  const normalized=title.replace(/(?:취소|변경|정정|수정|cancelled?|rescheduled?|updated)/gi,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLowerCase();
  const actionKey='rule_'+createHash('sha256').update(normalized).digest('hex').slice(0,24);
  result.push({actionKey,title,evidenceExcerpt:line,dueOn:valid?date:null,dueState:valid&&!change&&!time&&!uncertain&&deadline?'confirmed':'uncertain',change,automatic:!!(valid&&!change&&!time&&!uncertain&&deadline)});
  if(result.length===20)break;
 }
 return result;
}

/** Writes only new local records. Existing/user-edited actions and steps are immutable to refresh. */
export async function importMailSchedules({db,userId,projectId,messageId,threadId,body,originalUrl,now=Date.now(),writeGuards=()=>[]}){
 const stamp=new Date(now).toISOString();let added=0,candidates=0;
 for(const item of extractMailSchedules(body)){
  const prior=await db.prepare("SELECT a.id,a.state,a.due_on AS dueOn FROM project_mail_actions a JOIN gmail_project_messages g ON g.user_id=a.user_id AND g.message_id=a.message_id WHERE a.user_id=? AND a.project_id=? AND g.thread_id=? AND a.action_key=? LIMIT 1").bind(userId,projectId,threadId,item.actionKey).first();
  if(prior&&!item.change){if(item.dueOn&&prior.dueOn&&item.dueOn!==prior.dueOn){item.automatic=false;item.change=true;item.dueState='uncertain';}else continue;}
  if(await db.prepare("SELECT id FROM project_mail_actions WHERE user_id=? AND message_id=? AND action_key=?").bind(userId,messageId,item.actionKey).first())continue;
  const id=randomUUID(),stepId=item.automatic?randomUUID():null,statements=[conditionGuard(db,"EXISTS(SELECT 1 FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=? AND archived_at IS NULL)",[userId,projectId])];
  if(item.automatic)statements.push(conditionGuard(db,"NOT EXISTS(SELECT 1 FROM project_mail_actions a JOIN gmail_project_messages g ON g.user_id=a.user_id AND g.message_id=a.message_id WHERE a.user_id=? AND a.project_id=? AND g.thread_id=? AND a.action_key=?)",[userId,projectId,threadId,item.actionKey]));
  if(stepId){
   const position=Number((await db.prepare("SELECT max(position) AS p FROM project_steps WHERE user_id=? AND project_id=?").bind(userId,projectId).first())?.p??0)+1;
   statements.push(db.prepare("INSERT INTO project_steps(id,user_id,project_id,client_id,title,note,status,is_next,position,due_on,verification,evidence_kind,evidence_ref,evidence_note,created_at,updated_at) VALUES(?,?,?,?,?,?,'todo',0,?,?,'unverified','url',?,?,?,?)").bind(stepId,userId,projectId,`mail-action:${id}`,item.title,'메일에서 자동 추가 · '+item.evidenceExcerpt,position,item.dueOn,originalUrl,item.evidenceExcerpt,stamp,stamp));
  }
  statements.push(db.prepare("INSERT INTO project_mail_actions(user_id,id,project_id,message_id,action_key,title,evidence_excerpt,due_on,due_state,due_evidence,state,project_step_id,created_by,version,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'agent_assisted',1,?,?)").bind(userId,id,projectId,messageId,item.actionKey,item.title,item.evidenceExcerpt,item.dueState==='confirmed'?item.dueOn:null,item.dueState,item.evidenceExcerpt,item.automatic?'open':'candidate',stepId,stamp,stamp));
  await db.batch([...statements,...writeGuards()]);if(stepId)added++;else candidates++;
 }
 return {added,candidates};
}
