// UX-18 TEST-ONLY stand-in for Codex's GET/PUT /api/display-settings (docs/contracts/ux-18-home-projects.md) while that
// route is not in this branch. It runs inside Playwright (page.route) and is used only when the built Worker answers 404,
// so a real implementation always wins. Results with this mock are contract checks, never evidence of a saved account.
// Semantics copied from the contract: exact permutations, version CAS, reset, null presets = default, 400 on bad input.
export const SECTIONS=['today','next-actions','needs-attention'];
const ICONS=['folder','briefcase','book','flask','target'],COLORS=['blue','green','amber','violet','rose'];
const hash=id=>{let h=0;for(const c of id)h=(h*31+c.charCodeAt(0))>>>0;return h;};
export function createDisplaySettingsMock({projectIds,listIds}){
 const state={version:1,sectionOrder:[...SECTIONS],projectOrder:[...projectIds],appearance:{},failNext:null,puts:[]};
 const effective=()=>Object.fromEntries(state.projectOrder.map(id=>[id,{iconPreset:state.appearance[id]?.iconPreset??ICONS[hash(id)%5],colorPreset:state.appearance[id]?.colorPreset??COLORS[hash(id)%5]}]));
 const visible=()=>state.projectOrder.filter(id=>(state.live??projectIds).includes(id));
 const item=()=>({version:state.version,sectionOrder:state.sectionOrder,projectOrder:visible(),projectAppearance:Object.fromEntries(Object.entries(effective()).filter(([id])=>visible().includes(id)))});
 const perm=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&a.every(x=>b.includes(x));
 async function handle(route){
  // Contract: new projects join the end of the order on the server; archived ones leave the response but keep their slot.
  const live=listIds?await listIds():projectIds;for(const id of live)if(!state.projectOrder.includes(id))state.projectOrder.push(id);state.live=live;
  const r=route.request(),json=(status,body)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(r.method()==='GET')return json(200,{ok:true,item:item(),defaultSectionOrder:SECTIONS,iconPresets:ICONS,colorPresets:COLORS});
  if(r.method()!=='PUT')return json(405,{ok:false,code:'method_not_allowed'});
  const b=JSON.parse(r.postData()||'{}');state.puts.push(b);
  if(state.failNext){const f=state.failNext;state.failNext=null;return json(f.status,{ok:false,code:f.code});}
  if(b.expectedVersion!==state.version)return json(409,{ok:false,code:'version_conflict'});
  if(b.reset===true){state.sectionOrder=[...SECTIONS];state.projectOrder=[...projectIds,...state.projectOrder.filter(id=>!projectIds.includes(id))];state.version++;return json(200,{ok:true,item:item()});}
  if(!perm(b.sectionOrder,SECTIONS)||!perm(b.projectOrder,visible()))return json(400,{ok:false,code:'invalid_contract'});
  for(const [id,a] of Object.entries(b.projectAppearance??{})){if(!visible().includes(id)||a.iconPreset!==null&&!ICONS.includes(a.iconPreset)||a.colorPreset!==null&&!COLORS.includes(a.colorPreset))return json(400,{ok:false,code:'invalid_contract'});}
  state.sectionOrder=b.sectionOrder;const hidden=state.projectOrder.filter(id=>!visible().includes(id));state.projectOrder=[...b.projectOrder,...hidden];state.appearance={...state.appearance,...(b.projectAppearance??{})};state.version++;
  return json(200,{ok:true,item:item()});
 }
 /** Attach to a browser context; only answers when the real Worker route is missing (404). */
 async function attach(context){
  await context.route('**/api/display-settings',async route=>{
   const probe=await route.fetch().catch(()=>null);
   if(probe&&probe.status()!==404)return route.fulfill({response:probe});
   return handle(route);
  });
 }
 return {state,attach,item};
}
