import {scheduledGrants} from '../lib/projects/grant-sync.mjs';
import {runBizinfoDiscovery} from '../lib/projects/bizinfo-discovery.mjs';
import { createGoogleGateway } from '../lib/oidc/auth.mjs';
import { privateApi } from './private-api.mjs';
import { runProjectProgramSchedule } from '../lib/projects/program-api.mjs';
import { runScheduledLearningSync } from '../lib/gmail/scheduled-learning.mjs';
// Only data-free, build-generated shells are listed here. The gateway runs first
// for every HTML/RSC/API/asset path. No client-supplied identity is used.
const shells: Record<string,string> = { '/':'home', '/life':'life', '/projects':'projects', '/projects/30days':'thirty-days', '/attention':'attention', '/weekly':'weekly', '/settings':'settings', '/test-data':'test-data', '/onboarding':'onboarding' };
const guarded = createGoogleGateway({ appFetch: async (request: Request, env: {ASSETS?: Fetcher}, ctx: ExecutionContext, user: unknown) => {
  const url = new URL(request.url);
  if(url.pathname==='/life/experiment' && ['GET','HEAD'].includes(request.method)) {
    const target=new URL('/projects',url.origin);target.searchParams.set('view','experiment');
    for(const [from,to] of [['tab','pt'],['date','date']])if(url.searchParams.has(from))target.searchParams.set(to,url.searchParams.get(from)!);
    return Response.redirect(target.href,303);
  }
  if(url.pathname.startsWith('/api/')) {
    const api = await privateApi(request,env,user);
    if(api) return api;
  }
  if (['GET','HEAD'].includes(request.method) && env.ASSETS) {
    const shell = shells[url.pathname];
    if(shell) {
      const rsc = request.headers.get('accept')?.includes('text/x-component') || request.headers.get('rsc') === '1';
      const target = new URL('/_private_shell/'+shell+(rsc?'.rsc':'.shell'),url.origin);
      const asset = await env.ASSETS.fetch(new Request(target,{method:request.method}));
      if(asset.status!==200) {await asset.body?.cancel();return new Response('Private screen unavailable',{status:503});}
      const headers = new Headers(asset.headers);
      headers.set('Content-Type',rsc?'text/x-component; charset=utf-8':'text/html; charset=utf-8');
      headers.set('Vary','Accept, RSC');
      if(rsc) {
        // Preserve Vinext's build compatibility guard. Missing/mismatched IDs
        // must not be accepted by the client router as a compatible payload.
        const compatibility = process.env.__VINEXT_RSC_COMPATIBILITY_ID;
        if(!compatibility) {await asset.body?.cancel();return new Response('Private navigation unavailable',{status:503});}
        headers.set('X-Vinext-RSC-Compatibility-Id',compatibility);
      }
      return new Response(asset.body,{status:200,headers});
    }
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    await asset.body?.cancel();
  }
  // Never initialize the renderer just to answer unknown URLs/asset misses.
  // Keep the existing legacy routes; their UI/API implementations are unchanged.
  const legacyPage = ['/archive','/calendar','/lam-journal','/search','/workroom','/v2-preview/archive','/v2-preview/settings','/v2-preview/weekly'].includes(url.pathname) || /^\/library\/[^/]+$/.test(url.pathname);
  const legacyApi = ['/api/ai-requests','/api/lam-journal','/api/life/journal/archived'].includes(url.pathname) || /^\/api\/(?:ai-requests\/[^/]+(?:\/(?:run|review))?|life\/(?:domains|journal)\/[^/]+|library\/[^/]+|lam\/[^/]+\/insight-links)$/.test(url.pathname);
  if(!legacyPage && !legacyApi) return Response.json({code:'not_found'},{status:404});
  // Unchanged legacy routes only; API/main shell paths never initialize SSR.
  const {default:handler} = await import('vinext/server/fetch-handler');
  return handler.fetch(request, env, ctx);
} });
const worker = { fetch: guarded, scheduled(event: ScheduledController, env: {DB: D1Database;BIZINFO_API_KEY?:string;NOTION_API_TOKEN?:string;GMAIL_CLIENT_ID?:string;GMAIL_CLIENT_SECRET?:string;GMAIL_REDIRECT_URI?:string;GMAIL_TOKEN_KEY?:string;OIDC_OWNER_EMAIL?:string;OIDC_OWNER_SUB?:string}, ctx: ExecutionContext) {
  const weekly=event.cron==='0 1 * * 1',daily=event.cron==='0 15 * * *';
  if(!weekly&&!daily){console.warn('unrecognized schedule skipped');return;}
  if(daily)ctx.waitUntil(scheduledGrants({db:env.DB,token:env.NOTION_API_TOKEN}).then(result=>console.info('grant notion sync',JSON.stringify(result))).catch(()=>console.warn('grant notion sync failed')));
  if(daily)ctx.waitUntil(runScheduledLearningSync({db:env.DB,env}).then(result=>console.info('scheduled Gmail/LAM sync',JSON.stringify(result))).catch(()=>console.warn('scheduled Gmail/LAM sync failed')));
  if(weekly&&env.BIZINFO_API_KEY)ctx.waitUntil(runBizinfoDiscovery({db:env.DB,key:env.BIZINFO_API_KEY}).then(result=>console.info('official notice discovery',JSON.stringify(result))).catch(()=>console.warn('official notice discovery failed')));
  ctx.waitUntil(runProjectProgramSchedule({db:env.DB,source:'scheduled_remote',includeSources:weekly,includeDeadlines:daily}).then(result=>{console.info('project schedule completed',JSON.stringify({...result,mode:weekly?'weekly_sources':'daily_deadlines'}));}).catch(()=>{console.warn('project schedule failed');}));
} };
export default worker;
