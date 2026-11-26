import {readNotionHttpBody} from '../notion/http-api.mjs';
import { createHash } from 'node:crypto';
import { ONBOARDING_ITEMS } from './lam-onboarding-snapshot.mjs';
import { batch, changedGuard, conditionGuard } from '../notion/d1-core.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const key=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(v);
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function onboardingRevision(item){return hash({date:item.date,kind:item.kind,title:item.title,text:item.text,due:item.due,certainty:item.certainty,status:item.status,source:item.source,url:item.url});}
export function reviewState(row,revision){return {reviewed:row?.reviewed===1&&row.source_revision===revision,reviewedAt:row?.reviewed_at??null,needsReview:row?.reviewed===1&&row.source_revision!==revision,version:row?.version??0};}
/** Review acknowledges reading only. No task, original mail, date or external mutation. */
export function createLamReviewApi({getUser,getDb,now=Date.now,items=ONBOARDING_ITEMS,moduleId='lam',basePath='/api/lam-onboarding'}){return async request=>{
 try{
  const user=await getUser();if(!user?.userId)return json({ok:false,code:'unauthenticated'},401);
  const binding=await getDb();if(!binding)return json({ok:false,code:'storage_unavailable'},503);const db=binding.withSession?.('first-primary')??binding;
  const url=new URL(request.url),parts=url.pathname.slice(basePath.length).replace(/^\//,'').split('/').filter(Boolean).map(decodeURIComponent),owner=user.userId;
  if(request.method!=='GET'&&(request.headers.get('origin')&&request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return json({ok:false,code:'origin_rejected'},403);
  let body;if(request.method==='PUT'){try{body=await readNotionHttpBody(request);}catch{return json({ok:false,code:'invalid_contract'},400);}if(!body||Array.isArray(body)||Object.keys(body).some(k=>!['projectId','sourceRevision','reviewed','expectedVersion'].includes(k))||typeof body.reviewed!=='boolean'||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0||typeof body.sourceRevision!=='string')return json({ok:false,code:'invalid_contract'},400);}
  const projectId=body?.projectId??url.searchParams.get('projectId');if(!key(projectId))return json({ok:false,code:'invalid_contract'},400);
  const linkedProject=`SELECT p.id FROM life_projects p JOIN ${moduleId==='patent'?'project_workspace_profiles':'project_module_links'} l ON l.user_id=p.user_id AND l.project_id=p.id AND l.${moduleId==='patent'?'workspace_kind':'module_id'}=? WHERE p.user_id=? AND p.id=? AND p.deleted_at IS NULL AND p.archived_at IS NULL`;
  const project=await db.prepare(linkedProject).bind(moduleId,owner,projectId).first();if(!project)return json({ok:false,code:'project_not_found'},404);
  if(request.method==='GET'&&!parts.length){const saved=(await db.prepare('SELECT * FROM lam_source_reviews WHERE user_id=? AND project_id=?').bind(owner,projectId).all()).results??[];return json({ok:true,items:items.map(item=>{const revision=onboardingRevision(item);return {...item,sourceRevision:revision,...reviewState(saved.find(r=>r.source_id===item.sourceId),revision)};}),source:'dated_mail_survey',automaticallyRefreshed:false});}
  if(request.method!=='PUT'||parts.length!==1||!key(parts[0]))return json({ok:false,code:'not_found'},404);
  const item=items.find(i=>i.sourceId===parts[0]);if(!item)return json({ok:false,code:'not_found'},404);const revision=onboardingRevision(item);if(body.sourceRevision!==revision)return json({ok:false,code:'source_revision_conflict',sourceRevision:revision},409);
  const row=await db.prepare('SELECT * FROM lam_source_reviews WHERE user_id=? AND project_id=? AND source_id=?').bind(owner,projectId,item.sourceId).first();if((row?.version??0)!==body.expectedVersion)return json({ok:false,code:'version_conflict'},409);
  const stamp=new Date(now()).toISOString();
  await batch(db,[conditionGuard(db,`EXISTS(${linkedProject})`,[moduleId,owner,projectId]),db.prepare(`INSERT INTO lam_source_reviews(user_id,project_id,source_id,source_revision,reviewed,reviewed_at,version,updated_at) VALUES(?,?,?,?,?,?,1,?) ON CONFLICT(user_id,project_id,source_id) DO UPDATE SET source_revision=excluded.source_revision,reviewed=excluded.reviewed,reviewed_at=excluded.reviewed_at,version=lam_source_reviews.version+1,updated_at=excluded.updated_at WHERE lam_source_reviews.version=?`).bind(owner,projectId,item.sourceId,revision,body.reviewed?1:0,body.reviewed?stamp:null,stamp,body.expectedVersion),changedGuard(db)]);
  const saved=await db.prepare('SELECT * FROM lam_source_reviews WHERE user_id=? AND project_id=? AND source_id=?').bind(owner,projectId,item.sourceId).first();return json({ok:true,item:{...item,sourceRevision:revision,...reviewState(saved,revision)},externalWrites:0});
 }catch(error){return json({ok:false,code:error?.message==='version_conflict'?'version_conflict':'storage_unavailable'},error?.message==='version_conflict'?409:503);}
};}
