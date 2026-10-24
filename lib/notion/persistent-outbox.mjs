import { randomUUID } from 'node:crypto';
import { createMockOutbox } from './mock-outbox.mjs';
import { createRegistryStore } from './registry-store.mjs';
import { createCoordinationStore } from './coordination-store.mjs';
import { storageError, transaction,fail,hash,checkedChange,scope,id,integer } from './persistence-core.mjs';

/** Synchronous SQLite local adapter. No credentials, remote transport, or HTTP API. */
export class PersistentOutboxRepository {
  cache=new Map(); leases=new Map();
  constructor(db,{now,fault=()=>{}}) {
    this.db=db;this.now=now;this.fault=fault;this.instance=randomUUID();this.registry=createRegistryStore(db);this.coordinator=createCoordinationStore(db,now);
    this.previews={get:key=>{const [o,p]=JSON.parse(key);const r=db.prepare('SELECT * FROM notion_previews WHERE user_id=? AND id=?').get(o,p);if(!r)return;const items=db.prepare('SELECT outbox_id,payload FROM notion_preview_items WHERE user_id=? AND preview_id=?').all(o,p);return {...JSON.parse(r.payload),items:new Map(items.map(x=>[x.outbox_id,JSON.parse(x.payload)]))};},set:(key,p)=>{const [o,pid]=JSON.parse(key);this.atomic(()=>{db.prepare('INSERT INTO notion_previews VALUES(?,?,?,?,?) ON CONFLICT(user_id,id) DO UPDATE SET payload=excluded.payload').run(o,pid,p.expiresAt,p.version,JSON.stringify({expiresAt:p.expiresAt,version:p.version}));for(const [entry,s] of p.items)db.prepare('INSERT INTO notion_preview_items VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,preview_id,outbox_id) DO UPDATE SET consumed=excluded.consumed,payload=excluded.payload').run(o,pid,entry,+s.consumed,s.binding,JSON.stringify(s));});}};
  }
  atomic(fn){try{return transaction(this.db,fn);}catch(e){this.cache.clear();throw storageError(e);}}
  key(o,id){return JSON.stringify([o,id]);}
  values(o){return this.db.prepare('SELECT * FROM notion_outbox WHERE user_id=?').all(o).map(r=>this.hydrate(r));}
  validateAccessChange(){fail('invalid_state');}
  hydrate(r){const value=JSON.parse(r.payload),key=this.key(r.user_id,r.id);if(this.cache.has(key)){const old=this.cache.get(key);Object.assign(old,value);return old;}this.cache.set(key,value);return value;}
  read(o,id,version){const r=this.db.prepare('SELECT * FROM notion_outbox WHERE user_id=? AND id=?').get(o,id);if(!r)fail('not_found');if(version!==undefined&&r.version!==version)fail('version_conflict');return this.hydrate(r);}
  refresh(row){this.read(row.ownerId,row.id);}
  revision(o){return this.db.prepare('SELECT version FROM notion_repository_state WHERE user_id=?').get(o)?.version??0;}
  bump(o){this.db.prepare('INSERT INTO notion_repository_state(user_id,version,sequence) VALUES(?,1,0) ON CONFLICT(user_id) DO UPDATE SET version=version+1').run(o);}
  nextSequence(o){return this.atomic(()=>{this.db.prepare('INSERT INTO notion_repository_state(user_id,version,sequence) VALUES(?,0,1) ON CONFLICT(user_id) DO UPDATE SET sequence=sequence+1').run(o);return this.db.prepare('SELECT sequence FROM notion_repository_state WHERE user_id=?').get(o).sequence;});}
  validateEntry(o,e){return this.registry.validateEntry(o,e);}
  immutable(row){this.db.prepare('INSERT INTO notion_outbox_revisions VALUES(?,?,?,?,?) ON CONFLICT(user_id,outbox_id,revision) DO NOTHING').run(row.ownerId,row.id,row.revision,hash(row.entry),JSON.stringify(row.entry));const r=this.db.prepare('SELECT digest FROM notion_outbox_revisions WHERE user_id=? AND outbox_id=? AND revision=?').get(row.ownerId,row.id,row.revision);if(r.digest!==hash(row.entry))fail('invalid_contract');}
  ledger(row,time){this.db.prepare('INSERT INTO notion_result_ledger VALUES(?,?,?,?,?,?,?)').run(row.ownerId,row.id,row.version,row.state,time,JSON.stringify({reason:row.reason,verificationBasis:row.verificationBasis,revision:row.revision,dispatched:row.dispatched,unresolved:row.unresolved}),'local_fixture');}
  insert(o,row,expected){this.atomic(()=>{if(this.revision(o)!==expected)fail('version_conflict');this.validateEntry(o,row.entry);if(this.db.prepare('SELECT 1 FROM notion_outbox WHERE user_id=? AND id=?').get(o,row.id))fail('duplicate_id');this.db.prepare('INSERT INTO notion_outbox VALUES(?,?,?,?,?,?,?,?,?)').run(o,row.id,row.targetId,row.itemId,row.revision,hash(row.entry),row.state,row.version,JSON.stringify(row));this.immutable(row);this.ledger(row,this.now());this.bump(o);this.cache.set(this.key(o,row.id),row);});}
  change(o,row,patch,time){return this.atomic(()=>{const old=this.db.prepare('SELECT * FROM notion_outbox WHERE user_id=? AND id=?').get(o,row.id);if(!old||old.version!==row.version)fail('version_conflict');const current=JSON.parse(old.payload);
    // An expired holder cannot mark a dispatch successful or send another patch.
    if(current.claim&&['verifying','applied'].includes(patch.state))this.assertClaim(row);
    const next={...structuredClone(current),...structuredClone(patch),version:current.version+1};
    next.history.push({state:next.state,version:next.version,at:time,reason:next.reason});this.fault('before_save',next);
    checkedChange(this.db.prepare('UPDATE notion_outbox SET target_id=?,item_id=?,revision=?,digest=?,state=?,version=?,payload=? WHERE user_id=? AND id=? AND version=?').run(next.targetId,next.itemId,next.revision,hash(next.entry),next.state,next.version,JSON.stringify(next),o,row.id,current.version));
    this.immutable(next);this.ledger(next,time);
    if(next.attempts>current.attempts)this.db.prepare('INSERT INTO notion_attempts VALUES(?,?,?,?,?,?,?)').run(o,row.id,next.version,next.revision,JSON.stringify({claim:next.claim,digest:hash(next.entry),requestKey:next.idempotencyKey,lease:this.leases.get(this.key(o,row.id))}),time,'local_fixture');
    this.bump(o);Object.assign(row,next);this.cache.set(this.key(o,row.id),row);
  });}
  list(o,expected){if(this.revision(o)!==expected)fail('version_conflict');return this.db.prepare('SELECT * FROM notion_outbox WHERE user_id=? ORDER BY id').all(o).map(r=>this.hydrate(r));}
  acquire(row){const token=this.instance+':'+row.claim;const l=this.coordinator.acquire({ownerId:row.ownerId,targetId:row.targetId,kind:'apply',token,ttl:60000});this.leases.set(this.key(row.ownerId,row.id),{ownerId:row.ownerId,targetId:row.targetId,kind:'apply',token,fence:l.fence,expectedVersion:l.version});}
  assertClaim(row){const l=this.leases.get(this.key(row.ownerId,row.id));if(!l)fail('lease_lost');this.coordinator.assertLease(l);}
  release(row){const key=this.key(row.ownerId,row.id),l=this.leases.get(key);if(l){try{this.coordinator.release(l);}catch{}this.leases.delete(key);}}
  request(o,key){const r=this.db.prepare('SELECT * FROM notion_apply_requests WHERE user_id=? AND request_key=?').get(o,key);return r?{fingerprint:r.fingerprint,ids:JSON.parse(r.ids),result:r.result?JSON.parse(r.result):null}:null;}
  startRequest(o,key,fingerprint,ids){this.db.prepare('INSERT INTO notion_apply_requests VALUES(?,?,?,?,NULL)').run(o,key,fingerprint,JSON.stringify(ids));}
  finishRequest(o,key,result){this.db.prepare('UPDATE notion_apply_requests SET result=? WHERE user_id=? AND request_key=? AND result IS NULL').run(JSON.stringify(result),o,key);}
  recover(a){scope(a,['ownerId','expectedRevision']);integer(a.expectedRevision);return this.atomic(()=>{if(this.revision(a.ownerId)!==a.expectedRevision)fail('version_conflict');let recovered=0;for(const row of this.db.prepare('SELECT * FROM notion_outbox WHERE user_id=?').all(a.ownerId).map(r=>this.hydrate(r))){if(!row.claim)continue;const l=this.db.prepare('SELECT * FROM notion_leases WHERE user_id=? AND target_id=? AND kind=\'apply\'').get(a.ownerId,row.targetId);if(l&&l.expires_at>this.now())continue;this.change(a.ownerId,row,{claim:null,state:row.dispatched?'unknown':'held',unresolved:!!row.dispatched,reason:row.dispatched?'restart_write_unknown':'new_preview_required',verificationBasis:null},this.now());recovered++;}return {ok:true,recovered,repositoryVersion:this.revision(a.ownerId),source:'local_fixture'};});}
  evidence(a){scope(a,['ownerId','id','expectedVersion']);id(a.id);integer(a.expectedVersion);this.read(a.ownerId,a.id,a.expectedVersion);return {source:'local_fixture',attempts:this.db.prepare('SELECT * FROM notion_attempts WHERE user_id=? AND outbox_id=? ORDER BY attempt').all(a.ownerId,a.id),ledger:this.db.prepare('SELECT * FROM notion_result_ledger WHERE user_id=? AND outbox_id=? ORDER BY version').all(a.ownerId,a.id)};}
}
export function createPersistentOutbox({db,mock,now,fault}) {const repository=new PersistentOutboxRepository(db,{now,fault});return {service:createMockOutbox({mock,now,repository}),repository};}
