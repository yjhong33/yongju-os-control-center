import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { createGmailAuthorization, encryptSecret, gmailStateHash, isGmailConfigured } from "@/lib/gmail/gmail-integration.mjs";
import { insertOAuthState } from "@/lib/gmail/gmail-store.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return NextResponse.json({ error: "인증이 필요합니다.", code: "unauthorized" }, { status: 401 });
  const runtime = env as unknown as Record<string, string | D1Database | undefined>;
  if (!runtime.DB) return NextResponse.json({ error: "기록 저장소를 사용할 수 없습니다.", code: "storage_unavailable" }, { status: 503 });
  if (!isGmailConfigured(runtime)) return NextResponse.json({ error: "Gmail OAuth 설정이 완료되지 않았습니다.", code: "gmail_not_configured" }, { status: 503 });

  const authorization = await createGmailAuthorization(runtime);
  const now = Date.now();
  await insertOAuthState(runtime.DB as D1Database, {
    userId: user.userId,
    stateHash: await gmailStateHash(authorization.state),
    verifier: await encryptSecret(runtime.GMAIL_TOKEN_ENCRYPTION_KEY as string, authorization.verifier),
    expiresAt: now + 10 * 60 * 1000,
    now,
  });
  const response = NextResponse.redirect(authorization.authorizationUrl, 302);
  response.headers.set("cache-control", "private, no-store");
  response.headers.set("referrer-policy", "no-referrer");
  return response;
}
