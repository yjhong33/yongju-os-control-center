# AUTH-01 — rolling OIDC session

The site's encrypted session uses SESSION_IDLE_TTL=1800 seconds (30 min) and SESSION_ABSOLUTE_TTL=43200 (12h), defined once in lib/oidc/auth.mjs.
These values implement the user-approved policy: tolerate a short mobile background interval while limiting repeated renewal to the original sign-in window. There is no Google refresh token or new OAuth scope.

New logins seal integer auth_at in seconds. Legacy sessions use their original iat when auth_at is absent; malformed/null/future auth_at is rejected. Owner email/sub/provider and encryption issuer/audience/purpose/key checks are unchanged. exp-iat may not exceed 1800.
Authenticated API/page requests, including GET/HEAD/POST and authenticated sign-in redirects, renew only when remaining exp-now <=900 and now-auth_at <=43200. Renewal preserves sub/email/provider/auth_at; it sets a new iat/exp and one __Host-yj_oidc_session Set-Cookie with Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=1800. Existing unrelated OAuth-flow cookies remain intact. Callback/login and logout retain their existing flow-cookie creation/cleanup; the single-cookie rule applies to one renewal cookie, not removal of required flow cleanup.
Public install files, /_next/* and other non-API file paths never renew. Invalid-origin or unauthenticated requests do not renew. No cookies, tokens or claim values are logged.

After >12h, renewal stops and the current cookie follows its already-issued exp. Per the requested rule this is **not** a hard rejection exactly at 12h: the final valid idle window can extend access by up to 30 min. Then API returns 401 and pages use the existing sign-in redirect. Stolen/replayed cookies cannot extend beyond that original anchor; logout still clears only this browser's stateless cookie, not copies. Longer idle TTL and background authenticated calls increase the useful lifetime of a stolen cookie within that bound. Server revocation is unchanged and not implemented.

No DB/schema, frontend or provider changes. Tests: oidc-renewal.test.mjs plus existing oidc-auth.test.mjs (its excessive-lifetime rejection now tests >1800 instead of >900).
