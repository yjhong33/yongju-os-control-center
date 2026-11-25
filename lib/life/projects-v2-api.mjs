import {missingSchema} from '../notion/schema-availability.mjs';
import { fields, StoreError, fail, storageError } from '../notion/persistence-core.mjs';
import { first, rows, statement, batch, changedGuard, conditionGuard } from '../notion/d1-core.mjs';
import { readNotionHttpBody } from '../notion/http-api.mjs';
import { isIsoDate, todayKST } from '../personal-os/model.mjs';
import { publicCalendarEvent } from '../calendar/event-view.mjs';

const json = (value,status=200) => Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const text = (v,max,empty=false) => {if(typeof v!=='string'||v.length>max||!empty&&!v.trim())fail('invalid_contract');return v;};
const integer = (v,max=Number.MAX_SAFE_INTEGER) => {if(!Number.isSafeInteger(v)||v<0||v>max)fail('invalid_contract');return v;};
const date = v => {if(v!==null&&!isIsoDate(v))fail('invalid_contract');return v;};
const milestone = r => ({id:r.id,projectId:r.project_id,title:r.title,dueOn:r.due_on,doneAt:r.done_at,position:r.position,version:r.version});
const color = r => r&&({projectId:r.project_id,colorId:r.color_id,version:r.version});
const review = r => r&&({projectId:r.project_id,weekStart:r.week_start,completedSummary:r.completed_summary,nextActions:JSON.parse(r.next_actions_json),version:r.version});

/** Only new nested routes; existing project/step contracts stay in their existing handler. */
export async function handleProjectsV2({request,db,ownerId:owner,project:p,path,now=Date.now}) {
  const route=path[1];if(!['milestones','calendar-color','reviews','events'].includes(route))return null;
  const url=new URL(request.url),method=request.method,pid=p.id,instant=Number(now());
  const guard=()=>conditionGuard(db,'EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND updated_at=? AND archived_at IS NULL)',[owner,pid,p.updated_at]);
  const stmt=(sql,...args)=>statement(db,sql,args),one=(sql,...args)=>first(db,sql,args),many=(sql,...args)=>rows(db,sql,args);
  let selectedColor;
  try {
    if(route!=='events'&&url.search)fail('invalid_contract');
    if(method!=='GET'&&p.archived_at)fail('project_archived');
    if(route==='milestones') {
      if((p.kind??(pid.startsWith('experiment-')?'habit':'goal'))!=='goal')fail('wrong_project_kind');
      if(path.length===2&&method==='GET')return json({ok:true,items:(await many('SELECT * FROM project_milestones WHERE user_id=? AND project_id=? ORDER BY position,id LIMIT 200',owner,pid)).map(milestone)});
      if(path.length===2&&method==='POST') {
        const a=await readNotionHttpBody(request);fields(a,['title','dueOn','position','done']);
        const title=text(a.title,300).trim(),dueOn=a.dueOn===undefined?null:date(a.dueOn),position=integer(a.position??0,1000000);
        if(a.done!==undefined&&typeof a.done!=='boolean')fail('invalid_contract');
        const item={id:crypto.randomUUID(),projectId:pid,title,dueOn,doneAt:a.done?new Date(instant).toISOString():null,position,version:1};
        if((await one('SELECT count(*) AS n FROM project_milestones WHERE user_id=? AND project_id=?',owner,pid)).n>=200)fail('milestone_limit');
        await batch(db,[guard(),conditionGuard(db,'(SELECT count(*) FROM project_milestones WHERE user_id=? AND project_id=?)<200',[owner,pid]),stmt('INSERT INTO project_milestones(user_id,id,project_id,title,due_on,done_at,position,version) VALUES(?,?,?,?,?,?,?,1)',owner,item.id,pid,title,dueOn,item.doneAt,position)]);
        return json({ok:true,item});
      }
      if(path.length===3&&['PATCH','DELETE'].includes(method)) {
        const current=await one('SELECT * FROM project_milestones WHERE user_id=? AND project_id=? AND id=?',owner,pid,path[2]);if(!current)fail('not_found');
        const a=await readNotionHttpBody(request);fields(a,method==='DELETE'?['expectedVersion']:['expectedVersion','title','dueOn','position','done']);
        if(integer(a.expectedVersion)!==current.version)fail('version_conflict');
        if(method==='DELETE') {
          await batch(db,[guard(),stmt('DELETE FROM project_milestones WHERE user_id=? AND project_id=? AND id=? AND version=?',owner,pid,current.id,current.version),changedGuard(db)]);
          return json({ok:true,id:current.id,deleted:true});
        }
        if(Object.keys(a).length<2)fail('invalid_contract');if(a.done!==undefined&&typeof a.done!=='boolean')fail('invalid_contract');
        const item={...milestone(current),title:a.title===undefined?current.title:text(a.title,300).trim(),dueOn:a.dueOn===undefined?current.due_on:date(a.dueOn),position:a.position===undefined?current.position:integer(a.position,1000000),doneAt:a.done===undefined?current.done_at:a.done?current.done_at??new Date(instant).toISOString():null,version:current.version+1};
        await batch(db,[guard(),stmt('UPDATE project_milestones SET title=?,due_on=?,done_at=?,position=?,version=? WHERE user_id=? AND project_id=? AND id=? AND version=?',item.title,item.dueOn,item.doneAt,item.position,item.version,owner,pid,current.id,current.version),changedGuard(db)]);
        return json({ok:true,item});
      }
      fail('not_found');
    }
    if(route==='calendar-color'&&path.length===2) {
      const current=await one('SELECT * FROM project_calendar_colors WHERE user_id=? AND project_id=?',owner,pid);
      if(method==='GET')return json({ok:true,item:color(current)});
      if(!['PUT','DELETE'].includes(method))fail('not_found');
      const a=await readNotionHttpBody(request);fields(a,method==='PUT'?['expectedVersion','colorId']:['expectedVersion']);
      if(integer(a.expectedVersion)!==(current?.version??0))fail('version_conflict');
      if(method==='DELETE') {
        if(!current)fail('not_found');
        await batch(db,[guard(),stmt('DELETE FROM project_calendar_colors WHERE user_id=? AND project_id=? AND version=?',owner,pid,a.expectedVersion),changedGuard(db)]);
        return json({ok:true,projectId:pid,deleted:true});
      }
      if(!Number.isInteger(a.colorId)||a.colorId<1||a.colorId>11)fail('invalid_contract');
      selectedColor=a.colorId;
      const occupied=await one('SELECT project_id FROM project_calendar_colors WHERE user_id=? AND color_id=?',owner,a.colorId);if(occupied&&occupied.project_id!==pid)fail('color_in_use');
      const version=a.expectedVersion+1;
      await batch(db,[guard(),conditionGuard(db,'coalesce((SELECT version FROM project_calendar_colors WHERE user_id=? AND project_id=?),0)=?',[owner,pid,a.expectedVersion]),stmt('INSERT INTO project_calendar_colors(user_id,project_id,color_id,version) VALUES(?,?,?,?) ON CONFLICT(user_id,project_id) DO UPDATE SET color_id=excluded.color_id,version=excluded.version WHERE project_calendar_colors.version=?',owner,pid,a.colorId,version,a.expectedVersion)]);
      return json({ok:true,item:{projectId:pid,colorId:a.colorId,version}});
    }
    if(route==='reviews'&&path.length===3) {
      const week=path[2];if(!isIsoDate(week)||new Date(week+'T00:00:00Z').getUTCDay()!==1||week>todayKST(new Date(instant)))fail('invalid_contract');
      const current=await one('SELECT * FROM project_weekly_reviews WHERE user_id=? AND project_id=? AND week_start=?',owner,pid,week);
      if(method==='GET')return json({ok:true,item:review(current)});
      if(method!=='PUT')fail('not_found');
      const a=await readNotionHttpBody(request);fields(a,['expectedVersion','completedSummary','nextActions']);
      if(integer(a.expectedVersion)!==(current?.version??0))fail('version_conflict');text(a.completedSummary,5000,true);
      if(!Array.isArray(a.nextActions)||a.nextActions.length!==3)fail('invalid_contract');a.nextActions.forEach(v=>text(v,300));
      const version=a.expectedVersion+1;
      await batch(db,[guard(),conditionGuard(db,'coalesce((SELECT version FROM project_weekly_reviews WHERE user_id=? AND project_id=? AND week_start=?),0)=?',[owner,pid,week,a.expectedVersion]),stmt('INSERT INTO project_weekly_reviews(user_id,project_id,week_start,completed_summary,next_actions_json,version) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,project_id,week_start) DO UPDATE SET completed_summary=excluded.completed_summary,next_actions_json=excluded.next_actions_json,version=excluded.version WHERE project_weekly_reviews.version=?',owner,pid,week,a.completedSummary,JSON.stringify(a.nextActions),version,a.expectedVersion)]);
      return json({ok:true,item:{projectId:pid,weekStart:week,completedSummary:a.completedSummary,nextActions:a.nextActions,version}});
    }
    if(route==='events'&&path.length===2&&method==='GET') {
      if([...url.searchParams.keys()].some(k=>!['from','to'].includes(k)||url.searchParams.getAll(k).length!==1))fail('invalid_contract');
      const from=url.searchParams.get('from'),to=url.searchParams.get('to');if(!isIsoDate(from)||!isIsoDate(to)||from>=to||Date.parse(to)-Date.parse(from)>92*86400000)fail('invalid_contract');
      const connection=await one('SELECT state,failure,generation,source,last_success_at FROM calendar_connection WHERE user_id=?',owner);
      const state=!connection||connection.state==='disconnected'?'not_connected':connection.failure||!['google_remote','local_fixture'].includes(connection.source)||connection.last_success_at&&instant-connection.last_success_at>86400000?'unavailable':'cached';
      const response={ok:true,from,to,state,source:'site_db',events:[]};if(state!=='cached')return json(response);
      const maps=await many('SELECT c.project_id,c.color_id FROM project_calendar_colors c JOIN life_projects p ON p.user_id=c.user_id AND p.id=c.project_id WHERE c.user_id=? AND p.archived_at IS NULL',owner);
      const byColor=new Map(maps.map(m=>[m.color_id,m.project_id])),ownColor=maps.find(m=>m.project_id===pid)?.color_id??-1;
      const found=await many(`SELECT payload,color_id FROM calendar_events WHERE user_id=? AND generation=? AND calendar_id='primary' AND source=? AND start_at<? AND end_at>? AND (color_id=? OR instr(json_extract(payload,'$.summary'),?)>0) ORDER BY start_at,event_id LIMIT 1001`,owner,connection.generation,connection.source,Date.parse(to+'T00:00:00+09:00'),Date.parse(from+'T00:00:00+09:00'),ownColor,'['+p.title+']');
      if(found.length>1000)fail('range_too_large');
      const candidates=found.map(row=>({...row,event:JSON.parse(row.payload)})).filter(row=>row.event.status!=='cancelled');
      const tags=e=>[...String(e.summary??'').matchAll(/\[([^\[\]]{1,160})\]/g)].map(m=>m[1]);
      const names=[...new Set(candidates.filter(row=>!byColor.has(row.color_id)).flatMap(row=>tags(row.event)))];if(names.length>1000)fail('range_too_large');
      const byTitle=new Map();
      for(let start=0;start<names.length;start+=90) {
        const chunk=names.slice(start,start+90);
        for(const row of await many(`SELECT id,title FROM life_projects WHERE user_id=? AND title IN (${chunk.map(()=>'?').join(',')}) AND archived_at IS NULL`,owner,...chunk))byTitle.set(row.title,byTitle.has(row.title)?null:row.id);
      }
      for(const row of candidates) {
        const mapped=byColor.get(row.color_id),assigned=mapped??tags(row.event).map(t=>byTitle.get(t)).find(Boolean);
        if(assigned===pid)response.events.push({...publicCalendarEvent(row.event,connection.source),colorId:row.color_id,projectId:pid,classification:mapped?'color':'title_tag'});
      }
      return json(response);
    }
    fail('not_found');
  } catch(error) {
    if(missingSchema(error,['project_milestones','project_calendar_colors','project_weekly_reviews','start_at','end_at','calendar_id','color_id'])) {
      if(method!=='GET')return json({ok:false,code:'migration_required'},409);
      if(route==='milestones')return json({ok:true,items:[],schemaReady:false});
      if(route==='calendar-color'||route==='reviews')return json({ok:true,item:null,schemaReady:false});
      if(route==='events')return json({ok:true,from:url.searchParams.get('from'),to:url.searchParams.get('to'),state:'migration_required',source:'site_db',events:[],schemaReady:false});
    }
    if(selectedColor!==undefined && !(error instanceof StoreError && error.message==='version_conflict')) {
      try { const occupied=await one('SELECT project_id FROM project_calendar_colors WHERE user_id=? AND color_id=?',owner,selectedColor);if(occupied&&occupied.project_id!==pid)return json({ok:false,code:'color_in_use'},409); } catch { /* Keep storage errors generic. */ }
    }
    const code=/UNIQUE constraint failed: project_calendar_colors\.user_id, project_calendar_colors\.color_id/.test(String(error?.message))?'color_in_use':(error instanceof StoreError?error:storageError(error)).message;
    return json({ok:false,code},code==='not_found'?404:['version_conflict','project_archived','wrong_project_kind','color_in_use','milestone_limit'].includes(code)?409:code==='range_too_large'?422:code==='storage_unavailable'?503:400);
  }
}
