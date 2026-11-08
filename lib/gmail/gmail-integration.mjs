const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const GMAIL_READ_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const MESSAGE_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
const ALLOWED_GRANTED_SCOPES = new Set([GMAIL_READ_SCOPE]);

export function isGmailConfigured(env) {
  if (!(
    env?.GOOGLE_CLIENT_ID &&
      env?.GOOGLE_CLIENT_SECRET &&
      env?.GMAIL_TOKEN_ENCRYPTION_KEY &&
      env?.GMAIL_REDIRECT_URI
  )) return false;
  try {
    const redirect = new URL(env.GMAIL_REDIRECT_URI);
    const secure = redirect.protocol === "https:" || (redirect.protocol === "http:" && ["localhost", "127.0.0.1"].includes(redirect.hostname));
    return fromBase64Url(env.GMAIL_TOKEN_ENCRYPTION_KEY).byteLength === 32 && secure && redirect.pathname === "/api/gmail/callback";
  }
  catch { return false; }
}

export async function createGmailAuthorization(env) {
  const state = randomBase64Url(32);
  const verifier = randomBase64Url(48);
  const challenge = await sha256Base64Url(verifier);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", env.GMAIL_REDIRECT_URI);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GMAIL_READ_SCOPE);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "false");
  return { state, verifier, authorizationUrl: url.toString() };
}

export async function exchangeGmailCode({ env, code, verifier, fetchImpl = fetch }) {
  const response = await fetchImpl(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GMAIL_REDIRECT_URI,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error("OAUTH_EXCHANGE_FAILED");
  const payload = await response.json();
  const scopes = String(payload.scope ?? "").split(/\s+/).filter(Boolean);
  if (
    !scopes.includes(GMAIL_READ_SCOPE) ||
    scopes.some((scope) => !ALLOWED_GRANTED_SCOPES.has(scope))
  ) {
    throw new Error("OAUTH_SCOPE_MISMATCH");
  }
  if (typeof payload.refresh_token !== "string" || !payload.refresh_token) {
    throw new Error("OAUTH_REFRESH_TOKEN_MISSING");
  }
  return {
    refreshToken: payload.refresh_token,
    scopes,
  };
}

export async function refreshGmailAccessToken({ env, encryptedRefreshToken, fetchImpl = fetch }) {
  let refreshToken;
  try {
    refreshToken = await decryptSecret(env.GMAIL_TOKEN_ENCRYPTION_KEY, encryptedRefreshToken);
  } catch {
    throw new Error("TOKEN_STORAGE_INVALID");
  }
  const response = await fetchImpl(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error === "invalid_grant" ? "TOKEN_REVOKED" : "TOKEN_REFRESH_FAILED");
  }
  const payload = await response.json();
  if (typeof payload.access_token !== "string" || !payload.access_token) {
    throw new Error("TOKEN_REFRESH_FAILED");
  }
  return { accessToken: payload.access_token, expiresIn: Number(payload.expires_in) || 3600 };
}

export async function encryptSecret(secret, value) {
  const key = await importAesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return `v1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(cipher))}`;
}

export async function decryptSecret(secret, encrypted) {
  const [version, encodedIv, encodedCipher, ...extra] = String(encrypted).split(".");
  if (version !== "v1" || !encodedIv || !encodedCipher || extra.length) throw new Error("INVALID_CIPHERTEXT");
  const key = await importAesKey(secret);
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64Url(encodedIv) },
    key,
    fromBase64Url(encodedCipher),
  );
  return decoder.decode(clear);
}

export function classifyGmailMessage(message) {
  const from = String(message.from ?? "").toLowerCase();
  const subject = String(message.subject ?? "");
  const snippet = String(message.snippet ?? "");
  const text = `${subject}\n${snippet}`.toLowerCase();
  const labels = new Set(message.labelIds ?? []);
  const newsletter = Boolean(message.isNewsletter) || /newsletter|weekly digest|insights/.test(`${from} ${subject.toLowerCase()}`);
  const research = /mckinsey|insights|research|industry report|시장 분석|산업 분석|리서치/.test(`${from} ${text}`);
  const action = !newsletter && /please (reply|respond|confirm|approve|review|submit)|action required|response requested|회신 (부탁|요청)|승인 요청|제출 요청|확인 부탁|답변 부탁/.test(text);

  if (action) return { type: "action_required", confidence: 0.78, reason: "제목 또는 미리보기에 회신·승인·제출 요청 표현이 있습니다." };
  if (/daily briefing|curlio daily|오늘 브리핑/.test(text)) return { type: "daily_briefing", confidence: 0.9, reason: "제목에 Daily 브리핑 표현이 있습니다." };
  if (research || /mckinsey/.test(from)) return { type: "research_insights", confidence: 0.72, reason: "발신자나 미리보기에서 리서치·인사이트 성격을 확인했습니다." };
  if (newsletter && !labels.has("CATEGORY_PROMOTIONS")) return { type: "research_insights", confidence: 0.56, reason: "뉴스레터 또는 업데이트 메일로 분류했습니다." };
  if (labels.has("IMPORTANT") || labels.has("STARRED")) return { type: "important_information", confidence: 0.65, reason: "Gmail에서 중요 또는 별표로 표시했습니다." };
  if (labels.has("CATEGORY_PROMOTIONS") || /sale|discount|coupon|세일|쿠폰/.test(text)) return { type: "low_priority", confidence: 0.7, reason: "프로모션 카테고리 또는 광고 표현이 있습니다." };
  return { type: "general", confidence: 0.4, reason: "자동 분류 근거가 제한적입니다." };
}

export async function fetchGmailMessages({ accessToken, pageToken, fetchImpl = fetch, limit = 30 }) {
  const listUrl = new URL(MESSAGE_ENDPOINT);
  listUrl.searchParams.set("maxResults", String(Math.min(Math.max(limit, 1), 30)));
  listUrl.searchParams.set("q", "-in:spam -in:trash {is:unread is:important is:starred}");
  if (pageToken) listUrl.searchParams.set("pageToken", pageToken);
  const listResponse = await fetchImpl(listUrl, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!listResponse.ok) throw new Error(listResponse.status === 401 ? "GMAIL_ACCESS_REVOKED" : listResponse.status === 403 ? "GMAIL_SCOPE_INSUFFICIENT" : "GMAIL_API_UNAVAILABLE");
  const list = await listResponse.json();
  const ids = (list.messages ?? []).filter((message) => typeof message.id === "string");
  const results = await Promise.all(ids.map(async ({ id }) => {
    const detailUrl = new URL(`${MESSAGE_ENDPOINT}/${encodeURIComponent(id)}`);
    detailUrl.searchParams.set("format", "metadata");
    for (const header of ["From", "Subject", "Date", "List-Unsubscribe", "List-Id"]) detailUrl.searchParams.append("metadataHeaders", header);
    const response = await fetchImpl(detailUrl, { headers: { authorization: `Bearer ${accessToken}` } });
    if (!response.ok) throw new Error(response.status === 401 ? "GMAIL_ACCESS_REVOKED" : response.status === 403 ? "GMAIL_SCOPE_INSUFFICIENT" : "GMAIL_API_UNAVAILABLE");
    const item = await response.json();
    const headers = new Map((item.payload?.headers ?? []).map((header) => [String(header.name).toLowerCase(), String(header.value)]));
    const labels = Array.isArray(item.labelIds) ? item.labelIds.filter((label) => typeof label === "string") : [];
    const message = {
      id: item.id,
      threadId: item.threadId,
      from: headers.get("from") ?? "보낸 사람 없음",
      subject: headers.get("subject") ?? "제목 없음",
      receivedAt: Number(item.internalDate) || null,
      snippet: typeof item.snippet === "string" ? item.snippet.slice(0, 500) : "",
      unread: labels.includes("UNREAD"),
      labels,
    };
    return { ...message, classification: classifyGmailMessage({ ...message, isNewsletter: headers.has("list-unsubscribe") || headers.has("list-id") }) };
  }));

  const seenThreads = new Set();
  const messages = results.filter((message) => {
    const key = message.threadId || message.id;
    if (seenThreads.has(key)) return false;
    seenThreads.add(key);
    return message.classification.type !== "low_priority";
  });
  return { messages, nextPageToken: typeof list.nextPageToken === "string" ? list.nextPageToken : null };
}

export async function fetchGmailMessageIdentity({ accessToken, messageId, fetchImpl = fetch }) {
  const url = new URL(`${MESSAGE_ENDPOINT}/${encodeURIComponent(messageId)}`);
  url.searchParams.set("format", "minimal");
  const response = await fetchImpl(url, { headers: { authorization: `Bearer ${accessToken}` } });
  if (!response.ok) {
    if (response.status === 401) throw new Error("GMAIL_ACCESS_REVOKED");
    if (response.status === 403) throw new Error("GMAIL_SCOPE_INSUFFICIENT");
    if (response.status === 404) throw new Error("GMAIL_MESSAGE_NOT_FOUND");
    throw new Error("GMAIL_API_UNAVAILABLE");
  }
  const message = await response.json();
  if (message.id !== messageId || typeof message.threadId !== "string") throw new Error("GMAIL_MESSAGE_NOT_FOUND");
  return { id: message.id, threadId: message.threadId };
}

export async function gmailStateHash(state) {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(state))));
}

function randomBase64Url(size) {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(size)));
}

async function sha256Base64Url(value) {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}

async function importAesKey(secret) {
  let raw;
  try { raw = fromBase64Url(secret); } catch { throw new Error("INVALID_ENCRYPTION_KEY"); }
  if (raw.byteLength !== 32) throw new Error("INVALID_ENCRYPTION_KEY");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function fromBase64Url(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
