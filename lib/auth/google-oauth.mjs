// Google sign-in (OpenID Connect authorization code flow with PKCE).
// Only the basic scopes are requested, so the Google app needs no verification.

export const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_SCOPES = "openid email profile";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

/** @param {Uint8Array} bytes */
export function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** @param {string} value */
export function base64UrlDecodeToString(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function randomToken(byteLength = 32) {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(byteLength)));
}

/** @param {string} verifier */
export async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64UrlEncode(new Uint8Array(digest));
}

/**
 * @param {{ clientId: string, redirectUri: string, state: string, codeChallenge: string }} options
 */
export function buildAuthorizeUrl({ clientId, redirectUri, state, codeChallenge }) {
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_SCOPES);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

/** Relative in-app paths only; anything else falls back to "/". */
export function safeReturnPath(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  try {
    const parsed = new URL(value, "https://app.invalid");
    if (parsed.origin !== "https://app.invalid") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}

/** Timing-safe-enough equality for short random strings. */
export function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

/**
 * The ID token arrives directly from Google's token endpoint over TLS in exchange
 * for our client secret, so its signature check may be skipped (OIDC Core 3.1.3.7);
 * the issuer, audience, expiry and email verification are still enforced here.
 * @param {unknown} claims
 * @param {{ clientId: string, nowSeconds: number }} options
 */
export function validateIdTokenClaims(claims, { clientId, nowSeconds }) {
  if (!claims || typeof claims !== "object") return { ok: false, code: "invalid_token" };
  const c = /** @type {Record<string, unknown>} */ (claims);
  if (!GOOGLE_ISSUERS.has(String(c.iss))) return { ok: false, code: "invalid_token" };
  const audience = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!audience.includes(clientId)) return { ok: false, code: "invalid_token" };
  if (typeof c.exp !== "number" || c.exp <= nowSeconds) return { ok: false, code: "expired_token" };
  if (typeof c.sub !== "string" || !c.sub) return { ok: false, code: "invalid_token" };
  if (typeof c.email !== "string" || !c.email) return { ok: false, code: "email_missing" };
  if (c.email_verified !== true && c.email_verified !== "true") return { ok: false, code: "email_unverified" };
  return {
    ok: true,
    profile: {
      subject: c.sub,
      email: c.email.toLowerCase(),
      name: typeof c.name === "string" && c.name.trim() ? c.name.trim().slice(0, 80) : null,
    },
  };
}

/** @param {string} idToken */
export function decodeIdTokenPayload(idToken) {
  const parts = typeof idToken === "string" ? idToken.split(".") : [];
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(base64UrlDecodeToString(parts[1]));
  } catch {
    return null;
  }
}

/**
 * @param {{ fetchImpl?: typeof fetch, clientId: string, clientSecret: string, code: string, codeVerifier: string, redirectUri: string, nowSeconds: number }} options
 */
export async function exchangeCodeForProfile({ fetchImpl = fetch, clientId, clientSecret, code, codeVerifier, redirectUri, nowSeconds }) {
  let response;
  try {
    response = await fetchImpl(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }).toString(),
    });
  } catch {
    return { ok: false, code: "network_error" };
  }
  if (!response.ok) return { ok: false, code: "token_exchange_failed" };
  let body;
  try {
    body = await response.json();
  } catch {
    return { ok: false, code: "token_exchange_failed" };
  }
  const claims = decodeIdTokenPayload(body?.id_token);
  if (!claims) return { ok: false, code: "invalid_token" };
  return validateIdTokenClaims(claims, { clientId, nowSeconds });
}

/** Short-lived cookie that carries the state and PKCE verifier across the redirect. */
export function encodeFlowCookie(flow) {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(flow)));
}

export function decodeFlowCookie(value) {
  if (!value) return null;
  try {
    const flow = JSON.parse(base64UrlDecodeToString(value));
    if (typeof flow?.state !== "string" || typeof flow?.verifier !== "string") return null;
    return { state: flow.state, verifier: flow.verifier, returnTo: safeReturnPath(flow.returnTo) };
  } catch {
    return null;
  }
}
