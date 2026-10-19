import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/d1';
import { migrate } from 'drizzle-orm/d1/migrator';
import { accessFixture } from './cf-access-fixture.mjs';
const req=createRequire(import.meta.url),{Miniflare,createFetchMock}=createRequire(req.resolve('wrangler/package.json'))('miniflare');
export async function workerFixture({origin,port}={}) {
 const f=await accessFixture();if(origin)f.env.PUBLIC_ORIGIN=origin;const persist=mkdtempSync(join(tmpdir(),'yj-cf-trial-'));let mf;
 const open=async()=>{
  const mock=createFetchMock();mock.disableNetConnect();mock.get(f.env.ACCESS_TEAM_DOMAIN).intercept({path:'/cdn-cgi/access/certs'}).reply(200,JSON.stringify({keys:[f.jwk]}),{'content-type':'application/json'}).persist();
  const moduleRoot=new URL('../dist/server/',import.meta.url).pathname;
  const modules=readdirSync(moduleRoot,{recursive:true}).filter(p=>p.endsWith('.js')||p.endsWith('.mjs')).sort((a,b)=>(a==='index.js'?-1:b==='index.js'?1:a.localeCompare(b))).map(p=>({type:'ESModule',path:join(moduleRoot,p)}));
  mf=new Miniflare({...(port?{port,host:"127.0.0.1"}:{}),modules,scriptPath:new URL('../dist/server/index.js',import.meta.url).pathname,modulesRoot:new URL('../dist/server/',import.meta.url).pathname,modulesRules:[{type:'ESModule',include:['**/*.js','**/*.mjs'],fallthrough:true}],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],bindings:f.env,d1Databases:['DB'],d1Persist:persist,fetchMock:mock,assets:{directory:new URL('../dist/client/',import.meta.url).pathname,binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}}});try { await mf.ready; } catch (e) { await mf.dispose(); throw e; }
 };
 await open();let db=await mf.getD1Database('DB');try { await migrate(drizzle(db),{migrationsFolder:new URL('../drizzle/',import.meta.url).pathname}); } catch(e) {await mf.dispose();throw e;}
 const jwt=await f.token();
 return {...f,persist,jwt,db:()=>db,migrate:()=>migrate(drizzle(db),{migrationsFolder:new URL('../drizzle/',import.meta.url).pathname}),
  fetch:(path,options={})=>mf.dispatchFetch(f.env.PUBLIC_ORIGIN+path,{...options,headers:{'cf-access-jwt-assertion':jwt,origin:f.env.PUBLIC_ORIGIN,...options.headers}}),
  raw:(url,options)=>mf.dispatchFetch(url,options),
  async reopen(){await mf.dispose();await open();db=await mf.getD1Database('DB');},async close(){await mf.dispose();}};
}
