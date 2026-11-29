import {validateSnapshot,GuestError,stateSummary} from './model.mjs';
import {accountMarker} from '../records/personal-export.mjs';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
const json=(v,status=200)=>Response.json(v,{status,headers});
const hash=async v=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const snapshotDigest=async s=>hash(JSON.stringify(stable(s)));
const uuid=v=>typeof v==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(v);
const first=(db,sql,args=[])=>db.prepare(sql).bind(...args).first();
class TransferError extends Error{constructor(code,status=409){super(code);this.code=code;this.status=status;}}
export async function mappedRows(userId,snapshot){
 const s=validateSnapshot(snapshot),mapping=new Map();
 const mapped=async(type,id)=>{const key=`${type}/${id}`;if(!mapping.has(key)){const hex=await hash(JSON.stringify(['culio-guest/v1',userId,s.guestId,type,id]));const u=`${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20,32)}`;mapping.set(key,type==='project'?`${s.projects.find(p=>p.id===id).kind==='habit'?'habit':'goal'}-${u}`:u);}return mapping.get(key);};
 const rows=[];
 for(const p of s.projects)rows.push({table:'life_projects',keys:['id'],row:{user_id:userId,id:await mapped('project',p.id),title:p.title,kind:p.kind,why:p.why,status:'active',period_start:p.start,period_end:p.end,target_date:p.targetDate,created_at:p.createdAt,updated_at:p.updatedAt,archived_at:p.archivedAt}});
 for(const i of s.items)rows.push({table:'personal_os_day_items',keys:['id'],row:{user_id:userId,id:await mapped('item',i.id),project_id:await mapped('project',i.projectId),label:i.label,sort_order:s.items.filter(x=>x.projectId===i.projectId).indexOf(i),created_at:i.createdAt,archived_at:i.archivedAt}});
 for(const r of s.schedules)rows.push({table:'personal_os_day_item_schedules',keys:['item_id','effective_from'],row:{user_id:userId,item_id:await mapped('item',r.itemId),effective_from:r.effectiveFrom,weekdays:r.weekdays,created_at:r.createdAt}});
 for(const r of s.revisions)rows.push({table:'personal_os_day_item_revisions',keys:['id'],row:{user_id:userId,id:await mapped('revision',r.id),item_id:await mapped('item',r.itemId),changed_at:r.changedAt,old_label:r.oldLabel,new_label:r.newLabel}});
 for(const c of s.checks)rows.push({table:'personal_os_day_checks',keys:['item_id','date'],row:{user_id:userId,item_id:await mapped('item',c.itemId),date:c.date,checked_at:c.checkedAt}});
 for(const c of s.misses)rows.push({table:'personal_os_day_misses',keys:['item_id','date'],row:{user_id:userId,item_id:await mapped('item',c.itemId),date:c.date,causes_json:'[]',note:null,updated_at:c.recordedAt}});
 for(const t of s.tasks)rows.push({table:'project_steps',keys:['id'],row:{user_id:userId,id:await mapped('task',t.id),project_id:await mapped('project',t.projectId),title:t.title,status:t.status,is_next:0,position:t.position,due_on:t.dueOn,done_at:t.doneAt,created_at:t.createdAt,updated_at:t.updatedAt,archived_at:t.archivedAt}});
 return rows;
}
export async function importGuestSnapshot(db,userId,body){
 if(!body||Object.keys(body).some(k=>!['format','account','migrationId','snapshot'].includes(k))||body.format!=='culio-guest/v1'||!uuid(body.migrationId))throw new TransferError('invalid_snapshot',422);
 const account=await accountMarker(userId);if(body.account!==account)throw new TransferError('target_mismatch');
 const snapshot=validateSnapshot(body.snapshot),digest=await snapshotDigest(snapshot),key=`guest-import:${body.migrationId}`;
 const receipt=async()=>{const r=await first(db,'SELECT response_json FROM personal_os_mutations WHERE user_id=? AND client_mutation_id=?',[userId,key]);return r?JSON.parse(r.response_json):null;};
 let saved=await receipt();
 if(saved&&saved.hash!==digest)throw new TransferError('idempotency_conflict');
 if(saved?.verified)return {ok:true,account,migrationId:body.migrationId,verified:true,counts:saved.counts};
 const rows=await mappedRows(userId,snapshot);
 const groups=[...Map.groupBy(rows,r=>r.table).values()];
 if(!saved){
  const claim={kind:'culio-guest-import/v1',hash:digest,nonce:crypto.randomUUID(),verified:false,counts:stateSummary(snapshot)},serialized=JSON.stringify(claim);
  const statements=[db.prepare('INSERT OR IGNORE INTO personal_os_mutations(user_id,client_mutation_id,response_json,created_at) VALUES(?,?,?,?)').bind(userId,key,serialized,new Date().toISOString())];
  for(const group of groups){const {table,row}=group[0],fields=Object.keys(row);statements.push(db.prepare(`INSERT INTO ${table}(${fields.join(',')}) SELECT ${fields.map(f=>`json_extract(value,'$.${f}')`).join(',')} FROM json_each(?) WHERE EXISTS(SELECT 1 FROM personal_os_mutations WHERE user_id=? AND client_mutation_id=? AND response_json=?)`).bind(JSON.stringify(group.map(r=>r.row)),userId,key,serialized));}
  try{await db.batch(statements);}catch{throw new TransferError('storage_unavailable',503);}
  saved=await receipt();if(!saved||saved.hash!==digest)throw new TransferError('idempotency_conflict');
 }
 if(!saved.verified){
  // Bounded key reads, batched into a single consistent D1 read transaction. No full-account scans.
  const reads=groups.map(group=>{const {table,keys,row}=group[0];return db.prepare(`SELECT ${Object.keys(row).map(k=>`t.${k}`).join(',')} FROM json_each(?) AS e CROSS JOIN ${table} AS t ON t.user_id=? AND ${keys.map(k=>`t.${k}=json_extract(e.value,'$.${k}')`).join(' AND ')} ORDER BY CAST(e.key AS INTEGER)`).bind(JSON.stringify(group.map(r=>Object.fromEntries(keys.map(k=>[k,r.row[k]])))),userId);});
  const results=reads.length?await db.batch(reads):[];
  for(let i=0;i<groups.length;i++){if(JSON.stringify(stable(results[i]?.results))!==JSON.stringify(stable(groups[i].map(r=>r.row))))throw new TransferError('verification_pending',503);}
  const verified={...saved,verified:true};
  await db.prepare('UPDATE personal_os_mutations SET response_json=? WHERE user_id=? AND client_mutation_id=? AND response_json=?').bind(JSON.stringify(verified),userId,key,JSON.stringify(saved)).run();
  saved=await receipt();if(!saved?.verified||saved.hash!==digest)throw new TransferError('verification_pending',503);
 }
 return {ok:true,account,migrationId:body.migrationId,verified:true,counts:saved.counts};
}
export function createGuestImportApi({getUser,getDb}){return async request=>{
 const user=await getUser();if(!user?.userId)return json({ok:false,code:'unauthenticated'},401);
 if(!['GET','POST'].includes(request.method))return json({ok:false,code:'method_not_allowed'},405);
 if(request.method==='POST'&&request.headers.get('origin')!==new URL(request.url).origin)return json({ok:false,code:'origin_rejected'},403);
 const db=await getDb();if(!db)return json({ok:false,code:'storage_unavailable'},503);
 try{
  if(request.method==='GET'){
   const counts=await db.batch([db.prepare('SELECT count(*) AS n FROM life_projects WHERE user_id=? AND deleted_at IS NULL').bind(user.userId),db.prepare('SELECT count(*) AS n FROM project_steps WHERE user_id=?').bind(user.userId)]);
   return json({ok:true,account:await accountMarker(user.userId),label:user.name||user.email||'Google',counts:{projects:counts[0].results[0].n,tasks:counts[1].results[0].n}});
  }
  if(Number(request.headers.get('content-length'))>1024*1024)return json({ok:false,code:'payload_too_large'},413);
  const reader=request.body?.getReader(),chunks=[];let size=0;
  if(reader)for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024*1024){await reader.cancel();return json({ok:false,code:'payload_too_large'},413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}const raw=new TextDecoder().decode(bytes);
  let body;try{body=JSON.parse(raw);}catch{return json({ok:false,code:'invalid_snapshot'},422);}
  return json(await importGuestSnapshot(db,user.userId,body));
 }catch(error){if(error instanceof TransferError)return json({ok:false,code:error.code},error.status);if(error instanceof GuestError)return json({ok:false,code:error.code},error.code==='payload_too_large'?413:422);return json({ok:false,code:'storage_unavailable'},503);}
};}
