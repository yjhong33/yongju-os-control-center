import { accessConfig, verifyAccessIdentity } from './identity.mjs';
const blockedHeaders = /^(oai-authenticated-user-|x-yongju-|x-access-)/i;
/** @param {{verify?: Function, appFetch: Function}} options */
export function createAccessGateway({ verify = verifyAccessIdentity, appFetch }) {
  return async (request, env, ctx) => {
    let config; try { config = accessConfig(env); } catch { return rejected(503, 'access_not_configured'); }
    const url = new URL(request.url);
    if (['NOTION_API_TOKEN', 'NOTION_DATA_SOURCE_ID', 'GOOGLE_CALENDAR_CLIENT_ID', 'GOOGLE_CALENDAR_CLIENT_SECRET', 'CALENDAR_TOKEN_KEY'].some(k => env[k])) return rejected(503, 'external_connections_forbidden_in_trial');
    // Exact origin also blocks unconfigured version/preview domains, even with a valid JWT.
    if (url.origin !== config.publicOrigin) return rejected(403, 'origin_denied');
    if (url.pathname === '/auth/signed-out') return new Response('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Signed out of the private trial</title><body><p>Private trial · Only verified test records are labeled synthetic; records without source evidence remain unclassified.</p><a href="/">Sign in again</a></body></html>', { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'" } });
    let user; try { user = await verify(request.headers, env); } catch { return rejected(403, 'access_denied'); }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.headers.get('origin') !== config.publicOrigin) return rejected(403, 'origin_denied');
    if (url.pathname === '/auth/logout') {
      if (request.method !== 'POST') return rejected(405, 'method_not_allowed');
      return Response.redirect(config.issuer + '/cdn-cgi/access/logout?redirect_url=' + encodeURIComponent(config.publicOrigin + '/auth/signed-out'), 303);
    }
    const headers = new Headers(request.headers);
    for (const name of [...headers.keys()]) if (blockedHeaders.test(name)) headers.delete(name);
    const clean = new Request(request, { headers });
    // This trial cannot activate external accounts by accidentally reusing local or Sites configuration.
    const isolated = { ...env, BE8_NOTION_ENABLED: 'disabled', NOTION_API_TOKEN: undefined, NOTION_DATA_SOURCE_ID: undefined,
      GOOGLE_CALENDAR_CLIENT_ID: undefined, GOOGLE_CALENDAR_CLIENT_SECRET: undefined, GOOGLE_CALENDAR_REDIRECT_URI: undefined, CALENDAR_TOKEN_KEY: undefined };
    const response = await appFetch(clean, isolated, ctx, user);
    const result = new Response(response.body, response);
    result.headers.set('cache-control', 'private, no-store'); result.headers.set('x-content-type-options', 'nosniff');
    return result;
  };
}
function rejected(status, code) { return Response.json({ ok: false, code }, { status, headers: { 'cache-control': 'no-store' } }); }
