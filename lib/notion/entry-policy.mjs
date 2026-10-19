import {buildNotionRequest} from './local-contract.mjs';
import {safe,fail,canonical} from './persistence-core.mjs';
/** Shared stored-entry verification. Data is supplied by an owner-scoped store. */
export function validateStoredEntry(o,e,{target:t,link:l,maps,bases,options,project,allowed=true}) {
 safe(e);if(!t||!l)fail('not_found');if(t.user_id!==o||l.user_id!==o||l.target_id!==e.targetId)fail('not_found');if(e.projectVersion!==undefined&&(!project||project.user_id!==o||project.updated_at!==e.projectVersion))fail('preview_invalidated');if(t.status!=='active'||!allowed)fail('permission_error');
 if(e.permissionVersion!==t.permission_revision||e.confirmationVersion!==t.confirmation_revision||e.input.mapping.version!==String(t.mapping_revision)||e.appVersion!==l.version||canonical(e.input.schema)!==canonical(JSON.parse(t.schema_json)))fail('preview_invalidated');
 if(e.input.target.id!==l.page_id||e.input.target.dataSourceId!==t.object_id)fail('invalid_contract');
 for(const field of Object.keys(e.input.changes)){
  const m=maps.find(x=>x.user_id===o&&x.target_id===e.targetId&&x.app_field===field);
  if(!m||!m.confirmed||m.property_id!==e.input.mapping.properties[field]?.id||m.notion_type!==e.input.mapping.properties[field]?.type)fail('needs_remap');
  const b=bases.find(x=>x.user_id===o&&x.item_id===e.itemId&&x.app_field===field);
  if(!b||b.revision!==(e.baseRevisions?.[field]??e.baseVersion)||canonical(JSON.parse(b.value_json))!==canonical(e.base[field]))fail('preview_invalidated');
  if(['status','select'].includes(m.notion_type)&&canonical(m.options_json!==null&&m.options_json!==undefined?JSON.parse(m.options_json):Object.fromEntries(options.filter(x=>x.user_id===o&&x.map_id===m.id).map(x=>[x.app_value,x.option_id])))!==canonical(e.input.mapping.properties[field].options))fail('needs_remap');
 }
 if(!buildNotionRequest(e.input).ok)fail('invalid_contract');return t;
}
