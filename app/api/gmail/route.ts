import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { fetchGmailMessageIdentity, fetchGmailMessages, GMAIL_READ_SCOPE, isGmailConfigured, refreshGmailAccessToken } from "@/lib/gmail/gmail-integration.mjs";
import { getGmailConnection, getGmailMutation, getGmailStatuses, recordGmailSync, setGmailStatus } from "@/lib/gmail/gmail-store.mjs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "인증이 필요합니다.", code: "unauthorized" }, 401);
  const runtime = env as unknown as Record<string, string | D1Database | undefined>;
  const database = runtime.DB as D1Database | undefined;
  if (!database) return json({ error: "기록 저장소를 사용할 수 없습니다.", code: "storage_unavailable" }, 503);
  if (!isGmailConfigured(runtime)) return json({ status: "not_configured", messages: [], nextPageToken: null }, 200);

  const connection = await getGmailConnection(database, user.userId) as {
    refreshTokenEnc: string; grantedScopes: string; connectedEmail: string | null;
    lastSyncAt: number | null; syncFailure: string | null;
  } | null;
  if (!connection) return json({ status: "not_connected", messages: [], nextPageToken: null }, 200);
  let scopes: unknown;
  try { scopes = JSON.parse(connection.grantedScopes); } catch { scopes = []; }
  if (!Array.isArray(scopes) || scopes.length !== 1 || scopes[0] !== GMAIL_READ_SCOPE) {
    return json({ status: "reconnect_required", messages: [], code: "scope_insufficient" }, 403);
  }

  try {
    const token = await refreshGmailAccessToken({ env: runtime, encryptedRefreshToken: connection.refreshTokenEnc });
    const pageToken = new URL(request.url).searchParams.get("pageToken") ?? undefined;
    if (pageToken && pageToken.length > 2048) return json({ error: "페이지 토큰이 올바르지 않습니다.", code: "invalid_page_token" }, 400);
    const page = await fetchGmailMessages({ accessToken: token.accessToken, pageToken });
    const statuses = await getGmailStatuses(database, user.userId, page.messages.map((message) => message.id));
    const now = Date.now();
    await recordGmailSync(database, { userId: user.userId, syncedAt: now });
    const messages = page.messages.map((message) => ({
      ...message,
      status: statuses[message.id]?.status === "snoozed" && statuses[message.id]?.snoozedUntil !== null && (statuses[message.id]?.snoozedUntil ?? 0) <= now ? "open" : statuses[message.id]?.status ?? "open",
      snoozedUntil: statuses[message.id]?.snoozedUntil ?? null,
    }));
    return json({
      status: "connected",
      connectedEmail: connection.connectedEmail,
      lastSyncAt: now,
      messages,
      nextPageToken: page.nextPageToken,
    }, 200);
  } catch (error) {
    const code = error instanceof Error ? error.message : "GMAIL_API_UNAVAILABLE";
    if (code === "TOKEN_REVOKED" || code === "GMAIL_ACCESS_REVOKED") {
      await recordGmailSync(database, { userId: user.userId, failure: "token_revoked" });
      return json({ status: "reconnect_required", messages: [], code: "token_revoked" }, 401);
    }
    if (code === "GMAIL_SCOPE_INSUFFICIENT") {
      await recordGmailSync(database, { userId: user.userId, failure: "scope_insufficient" });
      return json({ status: "reconnect_required", messages: [], code: "scope_insufficient" }, 403);
    }
    await recordGmailSync(database, { userId: user.userId, failure: "sync_unavailable" });
    return json({ status: "sync_error", messages: [], code: code === "GMAIL_API_UNAVAILABLE" ? code : "sync_unavailable", lastSyncAt: connection.lastSyncAt }, 503);
  }
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({ error: "인증이 필요합니다.", code: "unauthorized" }, 401);
  const runtime = env as unknown as Record<string, string | D1Database | undefined>;
  const database = runtime.DB as D1Database | undefined;
  if (!database) return json({ error: "기록 저장소를 사용할 수 없습니다.", code: "storage_unavailable" }, 503);
  let body: unknown;
  try { body = await request.json(); }
  catch { return json({ error: "요청 형식을 확인해 주세요.", code: "invalid_json" }, 400); }
  if (!body || typeof body !== "object") return json({ error: "요청 형식을 확인해 주세요.", code: "invalid_input" }, 422);
  const input = body as Record<string, unknown>;
  const messageId = typeof input.messageId === "string" ? input.messageId : "";
  const threadId = typeof input.threadId === "string" ? input.threadId : "";
  const mutationId = typeof input.clientMutationId === "string" ? input.clientMutationId : "";
  const operationValues = ["done", "snooze", "reopen", "hide"] as const;
  const operation = operationValues.find((value) => value === input.operation);
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(messageId) || !/^[A-Za-z0-9_-]{1,256}$/.test(threadId) || !/^[A-Za-z0-9_-]{8,120}$/.test(mutationId) || !operation) {
    return json({ error: "입력값을 확인해 주세요.", code: "validation_error" }, 422);
  }
  const connection = await getGmailConnection(database, user.userId);
  if (!connection) return json({ error: "Gmail 연결이 필요합니다.", code: "gmail_not_connected" }, 409);
  const replay = await getGmailMutation(database, user.userId, mutationId);
  if (replay) return json({ result: replay }, 200);
  if (!isGmailConfigured(runtime)) return json({ error: "Gmail 연결 설정을 사용할 수 없습니다.", code: "gmail_not_configured" }, 503);
  let scopes: unknown;
  try { scopes = JSON.parse(connection.grantedScopes); } catch { scopes = []; }
  if (!Array.isArray(scopes) || scopes.length !== 1 || scopes[0] !== GMAIL_READ_SCOPE) {
    return json({ error: "Gmail 읽기 권한이 필요합니다. 다시 연결해 주세요.", code: "scope_insufficient" }, 403);
  }
  const now = Date.now();
  let snoozedUntil: number | null = null;
  let status: string = operation === "hide" ? "hidden" : operation === "reopen" ? "open" : operation;
  if (operation === "snooze") {
    const requested = typeof input.snoozedUntil === "number" ? input.snoozedUntil : NaN;
    if (!Number.isFinite(requested) || requested <= now || requested > now + 30 * 86400_000) return json({ error: "다시 볼 시각을 확인해 주세요.", code: "invalid_snooze" }, 422);
    status = "snoozed";
    snoozedUntil = requested;
  }
  try {
    const token = await refreshGmailAccessToken({ env: runtime, encryptedRefreshToken: connection.refreshTokenEnc });
    const identity = await fetchGmailMessageIdentity({ accessToken: token.accessToken, messageId });
    if (identity.threadId !== threadId) return json({ error: "Gmail 메시지를 찾을 수 없습니다. 목록을 새로고침해 주세요.", code: "message_not_found" }, 404);
    const result = await setGmailStatus(database, {
      userId: user.userId,
      messageId,
      threadId,
      status,
      snoozedUntil,
      clientMutationId: mutationId,
      now,
    });
    return json({ result }, 200);
  } catch (error) {
    if (error instanceof Error && error.message === "GMAIL_MESSAGE_NOT_FOUND") return json({ error: "Gmail 메시지를 찾을 수 없습니다. 목록을 새로고침해 주세요.", code: "message_not_found" }, 404);
    if (error instanceof Error && (error.message === "TOKEN_REVOKED" || error.message === "GMAIL_ACCESS_REVOKED")) return json({ error: "Google 연결이 만료되었습니다. 다시 연결해 주세요.", code: "token_revoked" }, 401);
    if (error instanceof Error && error.message === "GMAIL_SCOPE_INSUFFICIENT") return json({ error: "Gmail 읽기 권한이 필요합니다. 다시 연결해 주세요.", code: "scope_insufficient" }, 403);
    return json({ error: "상태를 저장하지 못했습니다. 다시 시도해 주세요.", code: "save_failed" }, 503);
  }
}

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status, headers: { "cache-control": "private, no-store" } });
}
