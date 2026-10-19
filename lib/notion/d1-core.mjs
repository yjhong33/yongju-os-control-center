import {StoreError,fail,storageError} from './persistence-core.mjs';
export const statement=(db,sql,args=[])=>db.prepare(sql).bind(...args);
export const first=(db,sql,args=[])=>statement(db,sql,args).first();
export const rows=async(db,sql,args=[])=>((await statement(db,sql,args).all()).results??[]);
// A failed assertion aborts the entire D1 batch through a NOT NULL constraint.
// No guard row is inserted; success is a zero-row SELECT.
const guardColumns="user_id,target_id,mode,version,read_state,schema_json,checked_at";
export const changedGuard=db=>statement(db,`INSERT INTO notion_api_connections(${guardColumns}) SELECT NULL,NULL,'mock',0,'unverified','{}',0 WHERE changes()=0`);
export const conditionGuard=(db,condition,args=[])=>statement(db,`INSERT INTO notion_api_connections(${guardColumns}) SELECT NULL,NULL,'mock',0,'unverified','{}',0 WHERE NOT (${condition})`,args);
export async function batch(db,statements){try{return await db.batch(statements);}catch(e){if(/NOT NULL constraint failed: notion_(api_connections|api_events|result_ledger)\.user_id/.test(String(e?.message)))throw new StoreError('version_conflict');throw storageError(e);}}
export async function target(db,o,t,expected){const r=await first(db,'SELECT * FROM notion_targets WHERE user_id=? AND id=?',[o,t]);if(!r)fail('not_found');if(expected!==undefined&&r.version!==expected)fail('version_conflict');return r;}
export const targetGuard=(db,o,t,v)=>conditionGuard(db,'EXISTS(SELECT 1 FROM notion_targets WHERE user_id=? AND id=? AND version=? AND status=\'active\')',[o,t,v]);
