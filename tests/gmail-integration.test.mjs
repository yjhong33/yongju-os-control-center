import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyGmailMessage,
  createGmailAuthorization,
  decryptSecret,
  encryptSecret,
  exchangeGmailCode,
  fetchGmailMessageIdentity,
  fetchGmailMessages,
  GMAIL_READ_SCOPE,
  isGmailConfigured,
} from "../lib/gmail/gmail-integration.mjs";

const env = {
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
  GMAIL_TOKEN_ENCRYPTION_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  GMAIL_REDIRECT_URI: "https://example.test/api/gmail/callback",
};

test("Gmail OAuth is unavailable until all server-only configuration is present", () => {
  assert.equal(isGmailConfigured(env), true);
  assert.equal(isGmailConfigured({ ...env, GOOGLE_CLIENT_SECRET: undefined }), false);
});

test("OAuth requests only Gmail readonly and uses random state plus S256 PKCE", async () => {
  const first = await createGmailAuthorization(env);
  const second = await createGmailAuthorization(env);
  const url = new URL(first.authorizationUrl);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("scope"), GMAIL_READ_SCOPE);
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.match(url.searchParams.get("code_challenge") ?? "", /^[A-Za-z0-9_-]{43}$/u);
  assert.equal(first.state.length, 43);
  assert.notEqual(first.state, second.state);
  assert.notEqual(first.verifier, second.verifier);
  assert.equal(url.searchParams.has("access_type"), true);
  assert.equal(url.searchParams.get("include_granted_scopes"), "false");
});

test("OAuth code exchange rejects missing or broader granted scopes", async () => {
  const valid = await exchangeGmailCode({ env, code: "one-time-code", verifier: "pkce-verifier", fetchImpl: async (_url, options) => {
    const body = new URLSearchParams(options.body);
    assert.equal(body.get("code_verifier"), "pkce-verifier");
    assert.equal(body.get("client_secret"), "client-secret");
    return Response.json({ scope: GMAIL_READ_SCOPE, refresh_token: "refresh-token", access_token: "access-token" });
  } });
  assert.deepEqual(valid.scopes, [GMAIL_READ_SCOPE]);
  assert.equal(valid.refreshToken, "refresh-token");
  await assert.rejects(exchangeGmailCode({ env, code: "x", verifier: "y", fetchImpl: async () => Response.json({ scope: `${GMAIL_READ_SCOPE} https://mail.google.com/`, refresh_token: "secret" }) }), /OAUTH_SCOPE_MISMATCH/);
  await assert.rejects(exchangeGmailCode({ env, code: "x", verifier: "y", fetchImpl: async () => Response.json({ scope: GMAIL_READ_SCOPE }) }), /OAUTH_REFRESH_TOKEN_MISSING/);
});

test("refresh token encryption authenticates ciphertext and never stores plaintext", async () => {
  const encrypted = await encryptSecret(env.GMAIL_TOKEN_ENCRYPTION_KEY, "private-refresh-token");
  assert.match(encrypted, /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u);
  assert.equal(encrypted.includes("private-refresh-token"), false);
  assert.equal(await decryptSecret(env.GMAIL_TOKEN_ENCRYPTION_KEY, encrypted), "private-refresh-token");
  const [version, iv, cipher] = encrypted.split(".");
  const tampered = `${version}.${iv}.${cipher[0] === "A" ? "B" : "A"}${cipher.slice(1)}`;
  await assert.rejects(decryptSecret(env.GMAIL_TOKEN_ENCRYPTION_KEY, tampered));
  await assert.rejects(encryptSecret("bad-key", "token"), /INVALID_ENCRYPTION_KEY/);
});

test("classification recognizes McKinsey newsletters as research, not action mail", () => {
  const mckinsey = classifyGmailMessage({
    from: "McKinsey Insights <insights@mckinsey.com>",
    subject: "Global outlook",
    snippet: "Read the latest analysis",
    labelIds: ["INBOX", "CATEGORY_PROMOTIONS"],
  });
  assert.equal(mckinsey.type, "research_insights");
  const action = classifyGmailMessage({ from: "colleague@example.test", subject: "Please approve", snippet: "Please approve the attached plan", labelIds: ["INBOX", "UNREAD"] });
  assert.equal(action.type, "action_required");
  const newsletter = classifyGmailMessage({ from: "weekly@industry.test", subject: "Weekly digest", snippet: "Read this week's stories", labelIds: ["INBOX", "CATEGORY_UPDATES"] });
  assert.equal(newsletter.type, "research_insights");
  const briefing = classifyGmailMessage({ from: "briefing@example.test", subject: "Curlio Daily Briefing", snippet: "Your daily summary", labelIds: ["INBOX"] });
  assert.equal(briefing.type, "daily_briefing");
  const starredPromo = classifyGmailMessage({ from: "updates@shop.test", subject: "New release", snippet: "Product announcement", labelIds: ["CATEGORY_PROMOTIONS", "STARRED"] });
  assert.equal(starredPromo.type, "important_information");
});

test("message retrieval paginates, uses metadata only, excludes spam/trash and collapses threads", async () => {
  const requests = [];
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(String(input));
    requests.push({ url, init });
    if (url.pathname.endsWith("/messages")) return Response.json({
      messages: [{ id: "msg-new", threadId: "thread-1" }, { id: "msg-old", threadId: "thread-1" }, { id: "msg-mck", threadId: "thread-2" }, { id: "msg-promo", threadId: "thread-3" }],
      nextPageToken: "page-2",
    });
    const id = decodeURIComponent(url.pathname.split("/").at(-1));
    const data = {
      "msg-new": { from: "coworker@example.test", subject: "Please reply", snippet: "Please reply today", labels: ["INBOX", "UNREAD"] },
      "msg-old": { from: "coworker@example.test", subject: "Earlier message", snippet: "Older message", labels: ["INBOX", "UNREAD"] },
      "msg-mck": { from: "McKinsey Insights <insights@mckinsey.com>", subject: "Outlook", snippet: "Research update", labels: ["INBOX", "CATEGORY_PROMOTIONS", "UNREAD"] },
      "msg-promo": { from: "offers@shop.test", subject: "Coupon sale", snippet: "Discount today", labels: ["INBOX", "CATEGORY_PROMOTIONS", "UNREAD"] },
    }[id];
    return Response.json({ id, threadId: id === "msg-new" || id === "msg-old" ? "thread-1" : id === "msg-mck" ? "thread-2" : "thread-3", internalDate: "1794000000000", snippet: data.snippet, labelIds: data.labels, payload: { headers: [{ name: "From", value: data.from }, { name: "Subject", value: data.subject }, { name: "Date", value: "Mon, 9 Nov 2026 10:00:00 +0900" }] } });
  };
  const result = await fetchGmailMessages({ accessToken: "ephemeral-token", pageToken: "prior-page", fetchImpl });
  assert.equal(result.nextPageToken, "page-2");
  assert.deepEqual(result.messages.map((message) => message.id), ["msg-new", "msg-mck"]);
  assert.equal(result.messages[0].classification.type, "action_required");
  assert.equal(result.messages[1].classification.type, "research_insights");
  assert.ok(requests[0].url.searchParams.get("q")?.includes("-in:spam -in:trash"));
  assert.equal(requests[0].url.searchParams.get("q")?.includes("in:inbox"), false);
  assert.equal(requests[0].url.searchParams.get("pageToken"), "prior-page");
  for (const request of requests.slice(1)) {
    assert.equal(request.url.searchParams.get("format"), "metadata");
    assert.deepEqual(request.url.searchParams.getAll("metadataHeaders"), ["From", "Subject", "Date", "List-Unsubscribe", "List-Id"]);
  }
  assert.ok(requests.every((request) => request.init.headers.authorization === "Bearer ephemeral-token"));
});

test("Curlio message state validates Gmail ownership with metadata-only lookup", async () => {
  let requested;
  const identity = await fetchGmailMessageIdentity({
    accessToken: "ephemeral-token",
    messageId: "owned-message",
    fetchImpl: async (url, options) => {
      requested = { url: new URL(String(url)), options };
      return Response.json({ id: "owned-message", threadId: "owned-thread" });
    },
  });
  assert.deepEqual(identity, { id: "owned-message", threadId: "owned-thread" });
  assert.equal(requested.url.searchParams.get("format"), "minimal");
  assert.equal(requested.options.headers.authorization, "Bearer ephemeral-token");
  await assert.rejects(fetchGmailMessageIdentity({ accessToken: "token", messageId: "missing", fetchImpl: async () => new Response("", { status: 404 }) }), /GMAIL_MESSAGE_NOT_FOUND/);
});
