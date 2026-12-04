const json=(code,status)=>Response.json({ok:false,code},{status,headers:{'Cache-Control':'no-store'}});
// Separate public client namespace. Only built client code/styles; no app HTML, RSC, API, source map or user data.
const ASSET=/^\/guest-assets\/([a-zA-Z0-9_./-]+\.(?:js|css|woff2|woff|svg|png))$/;
export const GUEST_ENTRY="try{var p=JSON.parse(localStorage.getItem('yj-prefs')||'{}');if(p.reduceMotion===true)document.documentElement.dataset.motion='reduce';if(p.textSize==='large')document.documentElement.dataset.text='large';if(location.pathname==='/'&&localStorage.getItem('culio-guest-started')==='1')location.replace('/guest')}catch(e){}";
export const GUEST_SW=`const CACHE='culio-guest-public-v1';
const ok=u=>u.origin===self.location.origin&&(u.pathname==='/guest'||u.pathname.startsWith('/guest-assets/')||u.pathname.startsWith('/fonts/'));
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!ok(u)||r.headers.get('rsc')||r.headers.get('accept')?.includes('text/x-component'))return;
e.respondWith((async()=>{const c=await caches.open(CACHE),key=u.pathname==='/guest'?new Request(self.location.origin+'/guest'):r;
try{const response=await fetch(r);if(response.ok&&response.type!=='opaque'){await c.put(key,response.clone());const keys=await c.keys();if(keys.length>160)for(const old of keys.slice(0,keys.length-160))if(new URL(old.url).pathname!=='/guest')await c.delete(old);}return response;}catch(error){const cached=await c.match(key);if(cached)return cached;throw error;}})());});`;
export async function publicGuest(request,env){
 const u=new URL(request.url);if(!['GET','HEAD'].includes(request.method))return null;
 const common={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin'};
 if(u.pathname==='/guest-entry.js'||u.pathname==='/guest-sw.js')return new Response(request.method==='HEAD'?null:u.pathname==='/guest-entry.js'?GUEST_ENTRY:GUEST_SW,{headers:{...common,'Content-Type':'text/javascript; charset=utf-8',...(u.pathname==='/guest-sw.js'?{'Service-Worker-Allowed':'/guest'}:{})}});
 const match=ASSET.exec(u.pathname);
 if(u.pathname!=='/guest'&&!match)return null;
 if(u.pathname.includes('..')||u.pathname.includes('//'))return json('not_found',404);
 if(request.headers.get('rsc')||request.headers.get('accept')?.includes('text/x-component'))return json('not_found',404);
 if(!env.ASSETS?.fetch)return json('guest_unavailable',503);
 const target=match?`/_guest_public/${match[1]}`:'/_private_shell/guest.shell';
 const asset=await env.ASSETS.fetch(new Request(new URL(target,u.origin),{method:request.method}));
 if(asset.status!==200){await asset.body?.cancel();return json('guest_unavailable',asset.status===404?404:503);}
 const headers=new Headers(asset.headers);headers.delete('set-cookie');for(const [key,value]of Object.entries(common))headers.set(key,value);
 if(!match){headers.set('Content-Type','text/html; charset=utf-8');headers.set('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'");}
 if(match)headers.set('Cache-Control','public, max-age=31536000, immutable');
 return new Response(request.method==='HEAD'?null:asset.body,{status:200,headers});
}
