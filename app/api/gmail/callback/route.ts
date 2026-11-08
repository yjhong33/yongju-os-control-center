import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { decryptSecret, encryptSecret, exchangeGmailCode, gmailStateHash, isGmailConfigured } from "@/lib/gmail/gmail-integration.mjs";
import { consumeOAuthState, saveGmailConnection } from "@/lib/gmail/gmail-store.mjs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  const runtime = env as unknown as Record<string, string | D1Database | undefined>;
  if (!user || !runtime.DB || !isGmailConfigured(runtime)) return finish(request, runtime.GMAIL_REDIRECT_URI, "connect_failed");
  const query = new URL(request.url).searchParams;
  if (query.has("error")) return finish(request, runtime.GMAIL_REDIRECT_URI, "consent_denied");
  const code = query.get("code");
  const state = query.get("state");
  if (!code || !state || code.length > 4096 || state.length > 256) return finish(request, runtime.GMAIL_REDIRECT_URI, "connect_failed");

  const now = Date.now();
  const database = runtime.DB as D1Database;
  const stored = await consumeOAuthState(database, {
    userId: user.userId,
    stateHash: await gmailStateHash(state),
    now,
  });
  if (!stored) return finish(request, runtime.GMAIL_REDIRECT_URI, "connect_failed");

  try {
    const verifier = await decryptSecret(runtime.GMAIL_TOKEN_ENCRYPTION_KEY as string, stored.verifier);
    const tokens = await exchangeGmailCode({ env: runtime, code, verifier });
    const refreshTokenEnc = await encryptSecret(runtime.GMAIL_TOKEN_ENCRYPTION_KEY as string, tokens.refreshToken);
    await saveGmailConnection(database, {
      userId: user.userId,
      refreshTokenEnc,
      grantedScopes: tokens.scopes,
      connectedEmail: null,
      now,
    });
    return finish(request, runtime.GMAIL_REDIRECT_URI, "connected");
  } catch (error) {
    const result = error instanceof Error && error.message === "OAUTH_SCOPE_MISMATCH" ? "scope_denied" : "connect_failed";
    return finish(request, runtime.GMAIL_REDIRECT_URI, result);
  }
}

function finish(request: Request, redirectUri: unknown, result: string) {
  let origin: string;
  try { origin = new URL(String(redirectUri)).origin; }
  catch { origin = new URL(request.url).origin; }
  const target = new URL("/life/experiment?section=today", origin);
  target.searchParams.set("gmail", result);
  const response = NextResponse.redirect(target, 303);
  response.headers.set("cache-control", "private, no-store");
  response.headers.set("referrer-policy", "no-referrer");
  return response;
}
