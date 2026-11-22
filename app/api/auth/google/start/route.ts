import { getAppConfig } from "@/lib/app/config";
import { FLOW_COOKIE, FLOW_MAX_AGE_SECONDS, serializeCookie } from "@/lib/auth/cookies.mjs";
import { buildAuthorizeUrl, encodeFlowCookie, pkceChallenge, randomToken, safeReturnPath } from "@/lib/auth/google-oauth.mjs";
import { googleOAuthEnv, redirectTo } from "../oauth-env";

export async function GET(request: Request) {
  const { clientId, clientSecret, origin, redirectUri } = googleOAuthEnv(request);
  if (!getAppConfig().features.googleSignIn) return redirectTo(origin, "/");
  if (!clientId || !clientSecret) return redirectTo(origin, "/login?error=not_configured");

  const returnTo = safeReturnPath(new URL(request.url).searchParams.get("return_to"));
  const state = randomToken(24);
  const verifier = randomToken(48);
  const location = buildAuthorizeUrl({ clientId, redirectUri, state, codeChallenge: await pkceChallenge(verifier) });

  const response = new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
  response.headers.append("Set-Cookie", serializeCookie(FLOW_COOKIE, encodeFlowCookie({ state, verifier, returnTo }), FLOW_MAX_AGE_SECONDS));
  return response;
}
