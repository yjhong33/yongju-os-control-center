// Cloudflare Access application JWTs only; no local/mock or arbitrary header identity.
const decoder = new TextDecoder('utf-8', { fatal: true });
export class AccessDenied extends Error { constructor(code = 'access_denied') { super(code); this.code = code; } }
const deny = code => { throw new AccessDenied(code); };
function origin(value, local = false) {
  let u; try { u = new URL(value); } catch { deny('access_not_configured'); }
  if (u.username || u.password || u.pathname !== '/' || u.search || u.hash ||
      !(u.protocol === 'https:' || local && u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname))) deny('access_not_configured');
  return u.origin;
}
export function accessConfig(env) {
  const issuer = origin(env.ACCESS_TEAM_DOMAIN);
  if (!/^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.cloudflareaccess\.com$/.test(issuer)) deny('access_not_configured');
  if (!/^[a-f0-9]{64}$/.test(env.ACCESS_AUD ?? '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.ACCESS_OWNER_EMAIL ?? '')) deny('access_not_configured');
  return { issuer, audience: env.ACCESS_AUD, email: env.ACCESS_OWNER_EMAIL.toLowerCase(), sub: env.ACCESS_OWNER_SUB || null,
    publicOrigin: origin(env.PUBLIC_ORIGIN, true) };
}
function decode64(s) {
  if (!/^[A-Za-z0-9_-]+$/.test(s)) deny();
  try { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { deny(); }
}
function parse(s) { try { const p = JSON.parse(decoder.decode(decode64(s))); if (!p || typeof p !== 'object' || Array.isArray(p)) deny(); return p; } catch { deny(); } }
// Cache only public keys, not users/tokens. Unknown keys cannot cause an unbounded fetch storm.
export function createAccessVerifier({ fetchImpl = globalThis.fetch, now = () => Date.now(), cryptoImpl = globalThis.crypto } = {}) {
  let keySet = null, keyUntil = 0, lastFetch = -Infinity, inFlight = null, keyIssuer = null;
  const imported = new Map();
  async function keys(issuer, kid) {
    if (keyIssuer !== issuer) { keySet = null; keyUntil = 0; lastFetch = -Infinity; keyIssuer = issuer; imported.clear(); }
    if (keySet && keyUntil > now() && keySet.some(k => k.kid === kid)) return keySet;
    if (!inFlight && now() - lastFetch >= 30_000) {
      lastFetch = now();
      inFlight = (async () => {
        const response = await fetchImpl(issuer + '/cdn-cgi/access/certs', { redirect: 'manual', signal: AbortSignal.timeout(4000) });
        if (!response.ok) deny();
        const text = await response.text(); if (text.length > 65536) deny();
        const body = JSON.parse(text);
        if (!Array.isArray(body.keys) || body.keys.length > 16) deny();
        keySet = body.keys.filter(k => k?.kty === 'RSA' && (!k.alg || k.alg === 'RS256') && (!k.use || k.use === 'sig') && typeof k.kid === 'string');
        keyUntil = now() + 300_000; imported.clear(); return keySet;
      })().finally(() => { inFlight = null; });
    }
    if (inFlight) await inFlight;
    if (!keySet || keyUntil <= now()) deny();
    return keySet;
  }
  return async function verify(headers, env) {
    const config = accessConfig(env), token = headers.get('cf-access-jwt-assertion');
    if (!token || token.length > 16384) deny();
    const parts = token.split('.'); if (parts.length !== 3) deny();
    const header = parse(parts[0]), claims = parse(parts[1]);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid.length > 256 || header.crit !== undefined || (header.typ !== undefined && header.typ !== 'JWT')) deny();
    const current = Math.floor(now() / 1000);
    if (claims.iss !== config.issuer || !(Array.isArray(claims.aud) ? claims.aud.includes(config.audience) : claims.aud === config.audience) ||
        !Number.isSafeInteger(claims.exp) || claims.exp <= current || !Number.isSafeInteger(claims.iat) || claims.iat > current || claims.iat >= claims.exp ||
        claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > current) ||
        claims.type !== 'app' || typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 256 ||
        typeof claims.email !== 'string' || claims.email.toLowerCase() !== config.email || config.sub && config.sub !== claims.sub) deny();
    try {
      const jwk = (await keys(config.issuer, header.kid)).find(k => k.kid === header.kid); if (!jwk) deny();
      let key = imported.get(header.kid);
      if (!key) { key = await cryptoImpl.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']); imported.set(header.kid, key); }
      if (!await cryptoImpl.subtle.verify('RSASSA-PKCS1-v1_5', key, decode64(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]))) deny();
    } catch { deny(); }
    return { userId: 'access:' + claims.sub, email: claims.email, displayName: claims.email, fullName: null };
  };
}
export const verifyAccessIdentity = createAccessVerifier();
export function safeReturnTo(value = '/') {
  try { const u = new URL(value, 'https://return.invalid'); return u.origin === 'https://return.invalid' && value.startsWith('/') && !value.startsWith('//') && !u.pathname.startsWith('/auth/') ? u.pathname + u.search + u.hash : '/'; } catch { return '/'; }
}
