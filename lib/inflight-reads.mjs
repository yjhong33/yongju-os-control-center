/** Request-lifetime sharing only: no settled data, timers, storage or cross-user server cache. */
export function createInflightReads(){
 const pending=new Map();
 return {
  run(key,read){
   const existing=pending.get(key);if(existing)return existing;
   const task=Promise.resolve().then(read).finally(()=>{if(pending.get(key)===task)pending.delete(key);});
   pending.set(key,task);return task;
  },
  invalidate(){pending.clear();},
 };
}
