import {channel} from 'node:diagnostics_channel';

// Deliberately never read headers, bodies, query strings or arbitrary URLs.
export function safeCloudflareResponse({request, response}) {
  if (String(request?.origin) !== 'https://api.cloudflare.com') return null;
  const pathname = String(request?.path ?? '').split('?')[0];
  if (!/^\/client\/v4\/accounts\/[a-f0-9]{32}\/workers\/(?:services\/yongju-os-private-trial(?:\/environments\/production(?:\/(?:settings|bindings|content))?)?|scripts\/yongju-os-private-trial(?:\/(?:versions(?:\/[a-f0-9-]{36})?|deployments|settings|assets-upload-session|subdomain))?|assets\/upload)$/.test(pathname)) return null;
  const status = response?.statusCode;
  if (!Number.isInteger(status) || status < 100 || status > 599) return null;
  const method = request?.method;
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return null;
  return `CF_SAFE_HTTP ${method} ${pathname} HTTP ${status}`;
}

channel('undici:request:headers').subscribe(event => {
  const line = safeCloudflareResponse(event);
  if (line) process.stderr.write(`${line}\n`);
});
