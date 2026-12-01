import { fields, id, integer, fail, StoreError, storageError } from '../notion/persistence-core.mjs';
import { first, rows, statement, batch, conditionGuard } from '../notion/d1-core.mjs';
import { readNotionHttpBody } from '../notion/http-api.mjs';
export const SECTION_ORDER = ['today','next-actions','needs-attention'];
export const ICON_PRESETS = ['folder','briefcase','book','flask','target','sprout','heart','dumbbell','lightbulb','plane'];
export const COLOR_PRESETS = ['blue','green','amber','violet','rose'];
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}});
export function defaultAppearance(projectId) {
 let hash=0; for(const c of projectId)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
 return {iconPreset:ICON_PRESETS[hash%ICON_PRESETS.length],colorPreset:COLOR_PRESETS[hash%COLOR_PRESETS.length]};
}
function exactOrder(value,allowed) {
 if(!Array.isArray(value)||value.length!==allowed.length||new Set(value).size!==value.length||value.some(v=>typeof v!=='string'||!allowed.includes(v)))fail('invalid_contract');
 return value;
}
function visibleItem(saved,projects,version) {
 const visible=projects.filter(p=>!p.archived_at).map(p=>p.id),stored=saved?.projectOrder??[];
 return {version,sectionOrder:saved?.sectionOrder??[...SECTION_ORDER],projectOrder:[...stored.filter(v=>visible.includes(v)),...visible.filter(v=>!stored.includes(v))],projectAppearance:Object.fromEntries(visible.map(pid=>[pid,{...defaultAppearance(pid),...saved?.projectAppearance?.[pid]}]))};
}
export function createDisplaySettingsApi({getUser,getDb,now=Date.now}) {return async request=>{try {
 const user=await getUser();if(!user?.userId)return json({ok:false,code:'unauthenticated'},401);
 const url=new URL(request.url);if(request.method!=='GET'&&(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')&&request.headers.get('origin')!==url.origin))return json({ok:false,code:'origin_rejected'},403);
 if(!['GET','PUT'].includes(request.method))return json({ok:false,code:'method_not_allowed'},405);
 const binding=await getDb();if(!binding)fail('storage_unavailable');const db=binding.withSession?.('first-primary')??binding,owner=id(user.userId);
 const readProjects=()=>rows(db,"SELECT id,archived_at FROM life_projects p WHERE p.deleted_at IS NULL AND user_id=? AND NOT EXISTS(SELECT 1 FROM record_provenance r WHERE r.user_id=p.user_id AND r.record_type='project' AND r.record_id=p.id AND r.classification='synthetic_confirmed') ORDER BY created_at,id",[owner]);
 const stored=await first(db,'SELECT * FROM account_display_settings WHERE user_id=?',[owner]);
 const projects=await readProjects(),previous=stored?JSON.parse(stored.payload):null,version=stored?.version??0;
 const response=item=>json({ok:true,item,defaultSectionOrder:SECTION_ORDER,iconPresets:ICON_PRESETS,colorPresets:COLOR_PRESETS});
 if(request.method==='GET')return response(visibleItem(previous,projects,version));
 const input=await readNotionHttpBody(request);fields(input,['expectedVersion','reset','sectionOrder','projectOrder','projectAppearance']);integer(input.expectedVersion);if(input.expectedVersion!==version)fail('version_conflict');
 let payload;
 if(input.reset===true){if(Object.keys(input).some(k=>!['reset','expectedVersion'].includes(k)))fail('invalid_contract');payload={sectionOrder:[...SECTION_ORDER],projectOrder:projects.map(p=>p.id),projectAppearance:previous?.projectAppearance??{}};}
 else {
  if(input.reset!==undefined)fail('invalid_contract');const visible=projects.filter(p=>!p.archived_at).map(p=>p.id);
  const sectionOrder=exactOrder(input.sectionOrder,SECTION_ORDER),order=exactOrder(input.projectOrder,visible),appearance=input.projectAppearance;
  if(!appearance||typeof appearance!=='object'||Array.isArray(appearance))fail('invalid_contract');
  const owned=new Set(projects.map(p=>p.id));for(const [pid,value] of Object.entries(appearance)) {
   if(!owned.has(pid)||!value||typeof value!=='object'||Array.isArray(value))fail('invalid_contract');fields(value,['iconPreset','colorPreset']);
   if(value.iconPreset!==null&&!ICON_PRESETS.includes(value.iconPreset)||value.colorPreset!==null&&!COLOR_PRESETS.includes(value.colorPreset))fail('invalid_contract');
  }
  // Keep archived positions while replacing only visible slots, so restoration is stable.
  const remaining=[...order],projectOrder=(previous?.projectOrder??[]).filter(pid=>owned.has(pid)).map(pid=>visible.includes(pid)?remaining.shift():pid).filter(Boolean);projectOrder.push(...remaining);
  const projectAppearance={};for(const p of projects){const value=appearance[p.id]??previous?.projectAppearance?.[p.id];if(value)projectAppearance[p.id]=Object.fromEntries(Object.entries(value).filter(([,v])=>v!==null));}
  payload={sectionOrder,projectOrder,projectAppearance};
 }
 // Guard project membership in the same transaction as CAS: adding/archiving a project requires reload.
 const membership=projects.map(p=>`${p.id}:${p.archived_at??''}`).sort().join('|');
 await batch(db,[conditionGuard(db,'COALESCE((SELECT version FROM account_display_settings WHERE user_id=?),0)=?',[owner,version]),conditionGuard(db,"COALESCE((SELECT group_concat(entry,'|') FROM (SELECT id||':'||COALESCE(archived_at,'') AS entry FROM life_projects p WHERE p.deleted_at IS NULL AND user_id=? AND NOT EXISTS(SELECT 1 FROM record_provenance r WHERE r.user_id=p.user_id AND r.record_type='project' AND r.record_id=p.id AND r.classification='synthetic_confirmed') ORDER BY entry)),'')=?",[owner,membership]),statement(db,'INSERT INTO account_display_settings(user_id,payload,version,updated_at) VALUES(?,?,1,?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload,version=account_display_settings.version+1,updated_at=excluded.updated_at',[owner,JSON.stringify(payload),new Date(now()).toISOString()])]);
 return response(visibleItem(payload,projects,version+1));
 }catch(error){const code=/no such table: account_display_settings/.test(String(error?.message))?'schema_required':(error instanceof StoreError?error:storageError(error)).message;return json({ok:false,code},code==='version_conflict'?409:['schema_required','storage_unavailable'].includes(code)?503:400);}};}
