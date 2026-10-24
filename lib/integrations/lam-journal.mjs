/** Browser-safe adapter of the one LAM journal ledger. No client-invented revision or completion state. */
export class LamJournalApiError extends Error {
  constructor(code,status,body={}) {super(typeof body.error==='string'?body.error:'Could not process the learning record. Your input has been kept.');this.code=code;this.status=status;this.fields=body.fields??{};}
}
export function newLamJournalClientId(){return crypto.randomUUID();}
export function createLamJournalSource({fetchImpl=globalThis.fetch}={}){
 const base='/api/lam-journal';
 const query=(projectId,date)=>{const p=new URLSearchParams();if(projectId)p.set('projectId',projectId);if(date)p.set('date',date);return p.size?'?'+p:'';};
 const call=async(method,path,body)=>{
  const r=await fetchImpl(path,{method,cache:'no-store',credentials:'same-origin',redirect:'error',headers:{accept:'application/json',...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const payload=await r.json().catch(()=>null);
  if(!r.ok||payload?.ok!==true)throw new LamJournalApiError(payload?.code??(r.status===401?'unauthenticated':'request_failed'),r.status,payload??{});
  return payload;
 };
 return {
  list:(projectId,date)=>call('GET',base+query(projectId,date)),
  get:(id,projectId)=>call('GET',base+'/'+encodeURIComponent(id)+query(projectId)),
  create:({clientId,projectId,...entry})=>{if(typeof clientId!=='string'||!clientId.length||clientId.length>200)throw new LamJournalApiError('invalid_contract',400,{error:'Keep the draft request ID when retrying.'});return call('POST',base,{...entry,clientId,...(projectId?{projectId}:{})});},
  update:(id,expectedVersion,changes,projectId)=>call('PATCH',base+'/'+encodeURIComponent(id),{...changes,expectedVersion,...(projectId?{projectId}:{})}),
 };
}
