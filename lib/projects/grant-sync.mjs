import {randomUUID} from 'node:crypto';
import {createGrantNotion,GRANT_DATA_SOURCE} from './grant-notion.mjs';
import {collectGrantNotices,digest} from './grant-sources.mjs';
const ttl=5*60_000,day=86400_000;
const kstDay=t=>Math.floor((t+9*3600_000)/day);
const scope=owner=>'grant-notion:'+owner;
export async function grantTarget(db,owner){const rows=(await db.prepare("SELECT p.user_id AS owner,p.id AS projectId FROM life_projects p JOIN project_workspace_profiles w ON w.user_id=p.user_id AND w.project_id=p.id AND w.workspace_kind='patent' WHERE p.deleted_at IS NULL AND p.archived_at IS NULL"+(owner?' AND p.user_id=?':'')+' ORDER BY p.user_id,p.id LIMIT 2').bind(...(owner?[owner]:[])).all()).results??[];return rows.length===1?rows[0]:null;}
async function loadCache(db,owner){
 const r=await db.prepare('SELECT snapshot_json FROM notion_snapshot WHERE scope=?').bind(scope(owner)).first();if(!r)return {state:'not_checked',items:[],lastAttemptAt:null,lastSuccessAt:null};let d;try{d=JSON.parse(r.snapshot_json);}catch{return {state:'cache_invalid',items:[],lastAttemptAt:null,lastSuccessAt:null};}
 return d;
}
export async function readGrantCache(db,owner,now=Date.now()){
 const d=await loadCache(db,owner);const expired=!d.lastSuccessAt||now-d.lastSuccessAt>day;return {...d,items:expired?[]:d.items??[],state:expired?(d.lastSuccessAt?'expired':d.state):d.state==='ok'&&now-d.lastSuccessAt>ttl?'cached':d.state,source:'notion_cache',dataSourceId:GRANT_DATA_SOURCE};
}
async function save(db,owner,d,now){const json=JSON.stringify(d),success=d.lastSuccessAt??0;await db.prepare('INSERT INTO notion_snapshot(scope,schema_version,snapshot_json,content_hash,success_at,expires_at,retained_until) VALUES(?,1,?,?,?,?,?) ON CONFLICT(scope) DO UPDATE SET snapshot_json=excluded.snapshot_json,content_hash=excluded.content_hash,success_at=excluded.success_at,expires_at=excluded.expires_at,retained_until=excluded.retained_until').bind(scope(owner),json,digest(d),new Date(success).toISOString(),new Date(success+day).toISOString(),new Date(success+7*day).toISOString()).run();}
export async function refreshGrants({db,owner,token,now=Date.now(),collect=false,force=false,fetchImpl=fetch,notion,collector=collectGrantNotices}){
 const target=await grantTarget(db,owner);if(!target)return {state:'project_mapping_required',items:[],lastAttemptAt:null,lastSuccessAt:null};owner=target.owner;
 const old=await loadCache(db,owner);const attempted=collect?old.lastCollectionAttemptAt:old.lastAttemptAt;if(!force&&attempted&&(collect?kstDay(now)===kstDay(attempted):now-attempted<ttl))return readGrantCache(db,owner,now);
 if(!token&&!notion)return {...await readGrantCache(db,owner,now),state:'notion_not_configured'};
 const lockScope='grant-lock:'+owner,lock=randomUUID(),stamp=new Date(now).toISOString();
 const claimed=await db.prepare('INSERT INTO notion_snapshot(scope,schema_version,snapshot_json,content_hash,success_at,expires_at,retained_until) VALUES(?,1,?,?,?, ?,?) ON CONFLICT(scope) DO UPDATE SET snapshot_json=excluded.snapshot_json,expires_at=excluded.expires_at WHERE notion_snapshot.expires_at<=? RETURNING scope').bind(lockScope,lock,lock,stamp,new Date(now+180000).toISOString(),new Date(now+day).toISOString(),stamp).first();
 if(!claimed)return {...await readGrantCache(db,owner,now),state:'busy'};
 const client=notion??createGrantNotion({token,fetchImpl});
 try{
  await client.schema();let changes=collect?0:old.changes??0,sourceErrors=collect?[]:old.sourceErrors??[],writeError=collect?null:old.collectionErrorCode??null;
  if(collect){const result=await collector({fetchImpl});sourceErrors=result.errors;
   for(const item of result.items){try{const r=await client.upsert(item,target.projectId,now);if(r.changed)changes++;}catch(e){writeError=e.message;break;}}
  }
  // Notion is the source of truth: always re-read, never publish the scraper's local output.
  const items=await client.list(target.projectId);const next={state:writeError||sourceErrors.length?'partial':'ok',items,lastAttemptAt:now,lastSuccessAt:now,lastCollectionAttemptAt:collect?now:old.lastCollectionAttemptAt??null,changes,sourceErrors,collectionErrorCode:writeError,...(writeError?{errorCode:writeError}:{})};await save(db,owner,next,now);return readGrantCache(db,owner,now);
 }catch(e){const next={...old,state:'error',lastAttemptAt:now,...(collect?{lastCollectionAttemptAt:now}:{}),errorCode:typeof e.message==='string'&&/^notion_[a-z0-9_]+$/.test(e.message)?e.message:'sync_unavailable'};await save(db,owner,next,now);return readGrantCache(db,owner,now);
 }finally{await db.prepare('UPDATE notion_snapshot SET expires_at=? WHERE scope=? AND snapshot_json=?').bind(stamp,lockScope,lock).run();}
}
export async function scheduledGrants({db,token,fetchImpl=fetch,now=Date.now()}){const target=await grantTarget(db);if(!target)return {state:'project_mapping_required'};const result=await refreshGrants({db,owner:target.owner,token,collect:true,now,fetchImpl});return {state:result.state,count:result.items?.length??0,lastSuccessAt:result.lastSuccessAt,errorCode:result.errorCode,sourceErrors:result.sourceErrors};}
export function createGrantSyncApi({getUser,getDb,getToken=()=>undefined,now=Date.now,fetchImpl=fetch}){return async request=>{
 const user=await getUser();if(!user?.userId)return Response.json({ok:false,code:'unauthenticated'},{status:401});const db=await getDb();if(!db)return Response.json({ok:false,code:'storage_unavailable'},{status:503});const url=new URL(request.url);if(!['GET','POST'].includes(request.method))return Response.json({ok:false,code:'method_not_allowed'},{status:405});if(request.method==='POST'&&(request.headers.get('origin')&&request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))return Response.json({ok:false,code:'origin_rejected'},{status:403});
 try{const target=await grantTarget(db,String(user.userId));if(!target||url.searchParams.get('projectId')!==target.projectId)return Response.json({ok:false,code:'project_not_found'},{status:404});const old=await readGrantCache(db,target.owner,now());const manual=request.method==='POST';const result=manual&&old.lastCollectionAttemptAt&&now()-old.lastCollectionAttemptAt<60000?{...old,state:'cooldown'}:await refreshGrants({db,owner:target.owner,token:getToken(),now:now(),collect:manual,force:manual,fetchImpl});return Response.json({ok:true,...result},{headers:{'Cache-Control':'private, no-store'}});}catch{return Response.json({ok:false,code:'storage_unavailable'},{status:503});}
 };}
