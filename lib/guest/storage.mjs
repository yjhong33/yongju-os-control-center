import {createGuestState,mutateGuest,snapshotOf,validateSnapshot,GuestError} from './model.mjs';
import {saveGuestOnboarding} from './onboarding.mjs';
const NAME='culio-guest';
export function createGuestRepository({indexedDB:factory=globalThis.indexedDB,now=()=>new Date().toISOString(),idFactory=()=>crypto.randomUUID()}={}){
 let connection;
 const open=()=>connection??=(new Promise((resolve,reject)=>{
  if(!factory){reject(new GuestError('storage_unavailable'));return;}
  const request=factory.open(NAME,1);
  request.onupgradeneeded=()=>{const db=request.result;for(const name of ['workspace','archives'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name);};
  request.onblocked=()=>reject(new GuestError('storage_blocked'));
  request.onerror=()=>reject(new GuestError('storage_unavailable'));
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();connection=null;};resolve(db);};
 }));
 async function change(fn){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(['workspace','archives'],'readwrite'),store=tx.objectStore('workspace');let result,error;
  tx.onerror=()=>{};tx.onabort=()=>reject(error??new GuestError(tx.error?.name==='QuotaExceededError'?'storage_full':'storage_unavailable'));
  tx.oncomplete=()=>resolve(structuredClone(result));
  const request=store.get('current');request.onsuccess=()=>{try{let state=request.result??createGuestState({now:now(),idFactory});validateSnapshot(snapshotOf(state));state=fn(state,tx.objectStore('archives'));store.put(state,'current');result=state;}catch(e){error=e.name==='QuotaExceededError'?new GuestError('storage_full'):e;tx.abort();}};
 });}
 return {
  read:()=>change(s=>s),
  mutate:(operation,expectedRevision,expectedGuestId)=>change(s=>{if(expectedGuestId!==undefined&&s.guestId!==expectedGuestId)throw new GuestError('revision_conflict');if(expectedRevision!==undefined&&s.revision!==expectedRevision)throw new GuestError('revision_conflict');return mutateGuest(s,operation,{now:now(),idFactory});}),
  onboard:input=>change(s=>saveGuestOnboarding(s,input,{now:now(),idFactory})),
  dismissGuide:()=>change(s=>({...s,onboarding:'dismissed'})),
  prepareTransfer:(account,expectedRevision,expectedGuestId)=>change(s=>{if(expectedGuestId!==undefined&&s.guestId!==expectedGuestId)throw new GuestError('revision_conflict');if(!s.pending&&!s.transfer&&expectedRevision!==undefined&&s.revision!==expectedRevision)throw new GuestError('revision_conflict');if(s.transfer){if(s.transfer.account!==account)throw new GuestError('target_mismatch');return s;}if(s.pending){if(s.pending.account!==account)throw new GuestError('target_mismatch');return s;}return {...s,pending:{account,migrationId:idFactory(),snapshot:snapshotOf(s)}};}),
  completeTransfer:(account,migrationId)=>change(s=>{if(s.transfer?.account===account&&s.transfer?.migrationId===migrationId)return s;if(s.pending?.account!==account||s.pending?.migrationId!==migrationId)throw new GuestError('target_mismatch');return {...s,pending:null,transfer:{account,migrationId,verifiedAt:now()}};}),
  freshWorkspace:()=>change((s,archive)=>{if(s.pending)throw new GuestError('transfer_locked');archive.put(s,`${s.guestId}:${s.transfer?.account??'local'}`);return {...createGuestState({now:now(),idFactory}),onboarding:s.onboarding};}),
  async archives(){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('archives','readonly'),request=tx.objectStore('archives').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(new GuestError('storage_unavailable'));});},
  async close(){try{const db=await connection;db?.close();}catch{/* a failed open has no live connection */}finally{connection=null;}},
 };
}
