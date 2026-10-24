import {createRequire} from 'node:module';import {mkdtempSync,readdirSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {drizzle} from 'drizzle-orm/d1';import {migrate} from 'drizzle-orm/d1/migrator';
import {oidcFixture,responseCookies} from './oidc-fixture.mjs';
const req=createRequire(import.meta.url),{Miniflare}=createRequire(req.resolve('wrangler/package.json'))('miniflare');
export async function oidcWorkerFixture({origin,port,inspectorPort,bindings={},outbound}={}){
 const f=await oidcFixture();Object.assign(f.env,bindings);if(origin)f.env.PUBLIC_ORIGIN=origin;const persist=mkdtempSync(join(tmpdir(),'yj-oidc-'));let mf,db,session='';
 const open=async()=>{const root=new URL('../dist/server/',import.meta.url).pathname,modules=readdirSync(root,{recursive:true}).filter(x=>x.endsWith('.js')||x.endsWith('.mjs')).sort((a,b)=>a==='index.js'?-1:b==='index.js'?1:a.localeCompare(b)).map(x=>({type:'ESModule',path:join(root,x)}));
 mf=new Miniflare({...(inspectorPort?{inspectorPort}:{}),...(port?{port,host:'127.0.0.1'}:{}),modules,modulesRoot:root,compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],bindings:f.env,d1Databases:['DB'],d1Persist:persist,
 outboundService:async r=>{const body=!['GET','HEAD'].includes(r.method)?await r.text():undefined;const local=outbound&&await outbound(r.url,{method:r.method,headers:r.headers,body});return local??f.fetchImpl(r.url,{method:r.method,headers:r.headers,...(body!==undefined?{body}:{})});},
 assets:{directory:new URL('../dist/client/',import.meta.url).pathname,binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}}});
 try{await mf.ready;db=await mf.getD1Database('DB');}catch(e){await mf.dispose();throw e;}};
 await open();try{await migrate(drizzle(db),{migrationsFolder:new URL('../drizzle/',import.meta.url).pathname});}catch(e){await mf.dispose();throw e;}
 const call=(path,opts={})=>mf.dispatchFetch(new URL(path,f.env.PUBLIC_ORIGIN).href,{redirect:'manual',...opts,headers:{origin:f.env.PUBLIC_ORIGIN,...(session?{cookie:session}:{}),...opts.headers}});
 async function login(options){const s=await call('/auth/login',{method:'POST',body:'returnTo=%2Flife%23projects'});const cb=await f.issue(s.headers.get('location'),options),r=await call(cb,{headers:{cookie:responseCookies(s)}});if(r.status===303)session=responseCookies(r);return r;}
 return {...f,fetch:call,dispatch:(url,init)=>mf.dispatchFetch(url,{redirect:'manual',...init}),login,session:()=>session,db:()=>db,migrate:()=>migrate(drizzle(db),{migrationsFolder:new URL('../drizzle/',import.meta.url).pathname}),async reopen(){await mf.dispose();await open();},async close(){await mf.dispose();}};
}
