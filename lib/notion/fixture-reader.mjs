import {scope,id,integer,fields,StoreError,storageError,fail} from './persistence-core.mjs';
/** Bounded fixture page runner. It has no outbox/patch dependency. */
export function createFixtureReader({store,mock}) {
 if(mock?.kind!=='local_mock'||typeof mock.readPage!=='function')fail('invalid_contract');
 return async a=>{
  let lease,version=1;
  const own=()=>({ownerId:a.ownerId,targetId:a.targetId,kind:'fixture_read',token:a.token,fence:lease.fence});
  try {
   scope(a,['ownerId','targetId','token','runId','upperBound','cursorVersion']);for(const k of ['targetId','token','runId'])id(a[k]);integer(a.upperBound);integer(a.cursorVersion);
   const base=store.cursor({ownerId:a.ownerId,targetId:a.targetId,kind:'fixture_read',expectedVersion:a.cursorVersion});
   lease=store.acquire({ownerId:a.ownerId,targetId:a.targetId,kind:'fixture_read',token:a.token,ttl:60000});
   store.start({...own(),runId:a.runId,upperBound:a.upperBound,cursorVersion:a.cursorVersion});
   let cursor=null;const seen=new Set();
   for(let page=0;page<100;page++){
    const result=await mock.readPage({ownerId:a.ownerId,targetId:a.targetId,cursor,lowerBound:base.watermark,upperBound:a.upperBound,source:'local_fixture'});
    fields(result,['items','cursor','done']);if(typeof result.done!=='boolean'||!Array.isArray(result.items))fail('invalid_contract');if(result.cursor!==null)id(result.cursor);
    if(!result.done&&(result.cursor===null||seen.has(result.cursor)))fail('invalid_contract');if(result.cursor!==null)seen.add(result.cursor);
    const saved=store.checkpoint({...own(),runId:a.runId,expectedVersion:version,cursor:result.cursor,items:result.items});version=saved.version;cursor=result.cursor;
    if(result.done){const done=store.finish({...own(),runId:a.runId,expectedVersion:version,success:true,cursorVersion:a.cursorVersion});return {ok:true,...done,source:'local_fixture',dispatched:0};}
   }
   fail('read_limit');
  }catch(e){const error=e instanceof StoreError?e:storageError(e);if(lease){try{store.finish({...own(),runId:a.runId,expectedVersion:version,success:false,cursorVersion:a.cursorVersion});}catch{}}
   return {ok:false,code:error.message,source:'local_fixture',dispatched:0};
  }finally{if(lease){try{store.release({...own(),expectedVersion:lease.version});}catch{}}}
 };
}
