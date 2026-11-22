import { env } from "cloudflare:workers";
import { getAppConfig } from "@/lib/app/config";
import { isEmailAllowed } from "@/lib/app/app-config.mjs";
import { createAuthStore } from "@/lib/auth/auth-store.mjs";
import { clearCookie, FLOW_COOKIE, readCookie, serializeCookie, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/cookies.mjs";
import { constantTimeEqual, decodeFlowCookie, exchangeCodeForProfile } from "@/lib/auth/google-oauth.mjs";
import { googleOAuthEnv, redirectTo } from "../oauth-env";

export async function GET(request: Request) {
  const { clientId, clientSecret, origin, redirectUri } = googleOAuthEnv(request);
  const config = getAppConfig();
  const clearFlow = clearCookie(FLOW_COOKIE);
  const fail = (code: string) => redirectTo(origin, `/login?error=${code}`, [clearFlow]);

  if (!config.features.googleSignIn) return redirectTo(origin, "/");
  if (!clientId || !clientSecret) return fail("not_configured");
  if (!env.DB) return fail("storage_unavailable");

  const url = new URL(request.url);
  if (url.searchParams.get("error")) return fail("cancelled");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const flow = decodeFlowCookie(readCookie(request.headers.get("cookie"), FLOW_COOKIE));
  if (!code || !state || !flow || !constantTimeEqual(flow.state, state)) return fail("expired");

  const result = await exchangeCodeForProfile({
    clientId,
    clientSecret,
    code,
    codeVerifier: flow.verifier,
    redirectUri,
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  if (!result.ok || !result.profile) return fail(result.code === "email_unverified" ? "email_unverified" : "google_failed");
  if (!isEmailAllowed(config.allowedEmails, result.profile.email)) return fail("not_invited");

  try {
    const store = createAuthStore(env.DB);
    const now = new Date();
    const user = await store.upsertUser({ provider: "google", subject: result.profile.subject, email: result.profile.email, name: result.profile.name, now: now.toISOString() });
    const session = await store.createSession({ userId: user.id, now });
    await store.deleteExpiredSessions(now.toISOString()).catch(() => undefined);
    return redirectTo(origin, flow.returnTo, [clearFlow, serializeCookie(SESSION_COOKIE, session.token, SESSION_MAX_AGE_SECONDS)]);
  } catch (error) {
    console.error("Sign-in storage failed", error);
    return fail("storage_unavailable");
  }
}
