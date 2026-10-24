import { createHash } from 'node:crypto';
export class StoreError extends Error {}
export const fail = code => { throw new StoreError(code); };
export function safe(value, depth = 0) {
  if (depth > 16) fail('invalid_contract');
  if (value === null || ['string','boolean'].includes(typeof value) || typeof value === 'number' && Number.isFinite(value)) return;
  if (!value || typeof value !== 'object' || Object.getOwnPropertySymbols(value).length || !Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) fail('invalid_contract');
  if (Array.isArray(value) && (Object.keys(value).length !== value.length || Object.keys(value).some((k,i)=>k!==String(i)))) fail('invalid_contract');
  for (const [key,d] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
    if (['__proto__','constructor','prototype'].includes(key) || !('value' in d) || (!d.enumerable && !(Array.isArray(value) && key==='length'))) fail('invalid_contract');
    safe(d.value,depth+1);
  }
}
export function fields(args, allowed) { safe(args); if (!args || Array.isArray(args) || typeof args !== 'object' || Object.keys(args).some(k=>!allowed.includes(k))) fail('invalid_contract'); }
export function id(v) { if(typeof v!=='string'||!v.length||v.length>200) fail('invalid_contract'); return v; }
export function integer(v) { if(!Number.isSafeInteger(v)||v<0) fail('invalid_contract'); return v; }
export function canonical(v) { return v&&typeof v==='object' ? Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}' : JSON.stringify(v); }
export const hash=v=>createHash('sha256').update(canonical(v)).digest('hex');
export function transaction(db, fn) { if(db.isTransaction) return fn(); db.exec('BEGIN IMMEDIATE'); try {const r=fn(); db.exec('COMMIT');return r;} catch(e){db.exec('ROLLBACK');throw e;} }
export function checkedChange(result) { if(!result.changes) fail('version_conflict'); }
export function scope(args, allowed) { fields(args,allowed);id(args.ownerId); }
export function storageError(e) {
  if(e instanceof StoreError || e?.constructor?.name==='ContractError')return e;
  const message=String(e?.message??'');
  return new StoreError(message.includes('FOREIGN KEY constraint')?'invalid_reference':message.includes('UNIQUE constraint')?'duplicate_id':message.includes('CHECK constraint')?'invalid_contract':'storage_unavailable');
}
export function guarded(api){return Object.freeze(Object.fromEntries(Object.entries(api).map(([k,fn])=>[k,(...args)=>{try{return fn(...args);}catch(e){throw storageError(e);}}])));}
