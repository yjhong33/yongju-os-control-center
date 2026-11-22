import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { buildAppConfig, isEmailAllowed } from "../lib/app/app-config.mjs";
import { buildAssetLinks, buildWebManifest } from "../lib/app/web-manifest.mjs";
import { dateInZone, formatCalendarDate, isValidTimeZone } from "../lib/time/zoned-date.mjs";
import {
  buildAuthorizeUrl, constantTimeEqual, decodeFlowCookie, encodeFlowCookie, exchangeCodeForProfile,
  pkceChallenge, safeReturnPath, validateIdTokenClaims,
} from "../lib/auth/google-oauth.mjs";
import { clearCookie, readCookie, serializeCookie, SESSION_COOKIE } from "../lib/auth/cookies.mjs";
import { createAuthStore, hashToken } from "../lib/auth/auth-store.mjs";
import { createUserSettingsStore, validateSettingsInput } from "../lib/settings/user-settings-store.mjs";
import { deleteAccountData, USER_SCOPED_TABLES } from "../lib/account/account-deletion.mjs";

function createFullDb() {
  const migrated = createMigratedD1();
  const files = readdirSync(new URL("../drizzle/", import.meta.url)).filter((name) => /^\d{4}_.+\.sql$/.test(name) && !name.startsWith("0000_")).sort();
  for (const name of files) applySqlFile(migrated.sqlite, new URL(`../drizzle/${name}`, import.meta.url));
  return migrated;
}

const CLIENT_ID = "client-123.apps.googleusercontent.com";
const NOW = 1_800_000_000;

function idToken(claims) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "RS256" })}.${encode(claims)}.signature`;
}

function googleClaims(overrides = {}) {
  return { iss: "https://accounts.google.com", aud: CLIENT_ID, sub: "1100", email: "Friend@Gmail.com", email_verified: true, name: "친구", exp: NOW + 600, ...overrides };
}

// ---------- edition config ----------

test("defaults to the personal edition so the existing deployment is unchanged", () => {
  const config = buildAppConfig({});
  assert.equal(config.edition, "personal");
  assert.equal(config.appName, "YONGJU OS");
  assert.equal(config.learningLabel, "Lam 학습일지");
  assert.deepEqual(config.features, { workroom: true, roadmap: true, systemDiagnostics: true, googleSignIn: false, accountDeletion: false, offlineApp: false });
});

test("service edition turns on Google sign-in and hides personal tools", () => {
  const config = buildAppConfig({ APP_EDITION: " Service ", APP_NAME: "Daily OS", ALLOWED_EMAILS: "a@gmail.com, B@Gmail.com\nc@x.io" });
  assert.equal(config.edition, "service");
  assert.equal(config.appName, "Daily OS");
  assert.equal(config.learningLabel, "학습일지");
  assert.equal(config.features.workroom, false);
  assert.equal(config.features.googleSignIn, true);
  assert.equal(config.features.accountDeletion, true);
  assert.deepEqual(config.allowedEmails, ["a@gmail.com", "b@gmail.com", "c@x.io"]);
  assert.equal(isEmailAllowed(config.allowedEmails, "b@gmail.com"), true);
  assert.equal(isEmailAllowed(config.allowedEmails, "stranger@gmail.com"), false);
  assert.equal(isEmailAllowed([], "anyone@gmail.com"), true);
});

// ---------- time zones ----------

test("computes today in the user's own time zone", () => {
  const instant = new Date("2026-11-22T20:00:00Z");
  assert.equal(dateInZone(instant, "Asia/Seoul"), "2026-11-23");
  assert.equal(dateInZone(instant, "America/Los_Angeles"), "2026-11-22");
  assert.equal(formatCalendarDate("2026-11-23", { month: "numeric", day: "numeric" }, "en-US"), "11/23");
  assert.equal(isValidTimeZone("Europe/London"), true);
  assert.equal(isValidTimeZone("Mars/Base"), false);
  assert.equal(isValidTimeZone(""), false);
});

// ---------- Google OAuth ----------

test("builds the Google authorize URL with PKCE and basic scopes only", async () => {
  assert.equal(await pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  const url = new URL(buildAuthorizeUrl({ clientId: CLIENT_ID, redirectUri: "https://app.test/api/auth/google/callback", state: "s1", codeChallenge: "c1" }));
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("scope"), "openid email profile");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("state"), "s1");
  assert.equal(url.searchParams.get("response_type"), "code");
});

test("only allows in-app return paths after sign-in", () => {
  assert.equal(safeReturnPath("/life#goals"), "/life#goals");
  assert.equal(safeReturnPath("/search?q=a"), "/search?q=a");
  for (const unsafe of ["https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", "", null, undefined]) assert.equal(safeReturnPath(unsafe), "/");
});

test("validates Google ID token claims", () => {
  const ok = validateIdTokenClaims(googleClaims(), { clientId: CLIENT_ID, nowSeconds: NOW });
  assert.deepEqual(ok, { ok: true, profile: { subject: "1100", email: "friend@gmail.com", name: "친구" } });
  assert.equal(validateIdTokenClaims(googleClaims({ aud: "other" }), { clientId: CLIENT_ID, nowSeconds: NOW }).code, "invalid_token");
  assert.equal(validateIdTokenClaims(googleClaims({ iss: "https://evil.test" }), { clientId: CLIENT_ID, nowSeconds: NOW }).code, "invalid_token");
  assert.equal(validateIdTokenClaims(googleClaims({ exp: NOW - 1 }), { clientId: CLIENT_ID, nowSeconds: NOW }).code, "expired_token");
  assert.equal(validateIdTokenClaims(googleClaims({ email_verified: false }), { clientId: CLIENT_ID, nowSeconds: NOW }).code, "email_unverified");
  assert.equal(validateIdTokenClaims(googleClaims({ email: undefined }), { clientId: CLIENT_ID, nowSeconds: NOW }).code, "email_missing");
});

test("exchanges the code and handles Google failures without throwing", async () => {
  let sentBody = "";
  const success = await exchangeCodeForProfile({
    fetchImpl: async (_url, init) => { sentBody = String(init.body); return new Response(JSON.stringify({ id_token: idToken(googleClaims()) }), { status: 200 }); },
    clientId: CLIENT_ID, clientSecret: "secret", code: "code-1", codeVerifier: "verifier-1", redirectUri: "https://app.test/cb", nowSeconds: NOW,
  });
  assert.equal(success.ok, true);
  assert.match(sentBody, /code_verifier=verifier-1/);
  assert.match(sentBody, /grant_type=authorization_code/);

  const base = { clientId: CLIENT_ID, clientSecret: "secret", code: "c", codeVerifier: "v", redirectUri: "https://app.test/cb", nowSeconds: NOW };
  assert.equal((await exchangeCodeForProfile({ ...base, fetchImpl: async () => new Response("bad", { status: 400 }) })).code, "token_exchange_failed");
  assert.equal((await exchangeCodeForProfile({ ...base, fetchImpl: async () => { throw new Error("offline"); } })).code, "network_error");
  assert.equal((await exchangeCodeForProfile({ ...base, fetchImpl: async () => new Response(JSON.stringify({ id_token: "not-a-jwt" })) })).code, "invalid_token");
});

test("round-trips the sign-in flow cookie and rejects tampering", () => {
  const value = encodeFlowCookie({ state: "abc", verifier: "def", returnTo: "https://evil.test" });
  assert.deepEqual(decodeFlowCookie(value), { state: "abc", verifier: "def", returnTo: "/" });
  assert.equal(decodeFlowCookie("%%%"), null);
  assert.equal(decodeFlowCookie(null), null);
  assert.equal(constantTimeEqual("abc", "abc"), true);
  assert.equal(constantTimeEqual("abc", "abd"), false);
  assert.equal(constantTimeEqual("abc", "ab"), false);
});

test("reads and writes secure session cookies", () => {
  assert.equal(readCookie(`a=1; ${SESSION_COOKIE}=tok; b=2`, SESSION_COOKIE), "tok");
  assert.equal(readCookie("a=1", SESSION_COOKIE), null);
  const cookie = serializeCookie(SESSION_COOKIE, "tok", 60);
  for (const part of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age=60"]) assert.match(cookie, new RegExp(part));
  assert.match(clearCookie(SESSION_COOKIE), /Max-Age=0/);
});

// ---------- accounts and sessions ----------

test("creates one account per Google subject and keeps sessions hashed", async () => {
  const { sqlite, binding } = createFullDb();
  const store = createAuthStore(binding);
  const first = await store.upsertUser({ provider: "google", subject: "1100", email: "a@gmail.com", name: "A", now: "2026-11-22T00:00:00Z" });
  const again = await store.upsertUser({ provider: "google", subject: "1100", email: "a2@gmail.com", name: "A2", now: "2026-11-23T00:00:00Z" });
  assert.equal(first.created, true);
  assert.equal(again.created, false);
  assert.equal(again.id, first.id);
  assert.match(first.id, /^usr_/);

  const now = new Date("2026-11-22T00:00:00Z");
  const session = await store.createSession({ userId: first.id, now });
  const stored = sqlite.prepare("SELECT token_hash FROM auth_sessions").all();
  assert.equal(stored.length, 1);
  assert.notEqual(stored[0].token_hash, session.token);
  assert.equal(stored[0].token_hash, await hashToken(session.token));

  assert.deepEqual(await store.getSessionUser(session.token, "2026-11-22T01:00:00Z"), { userId: first.id, email: "a2@gmail.com", name: "A2" });
  assert.equal(await store.getSessionUser(session.token, "2027-01-01T00:00:00Z"), null, "expired after 30 days");
  assert.equal(await store.getSessionUser("wrong-token", "2026-11-22T01:00:00Z"), null);

  await store.deleteSession(session.token);
  assert.equal(await store.getSessionUser(session.token, "2026-11-22T01:00:00Z"), null);
});

// ---------- settings ----------

test("validates and saves per-user settings, keeping the first onboarding time", async () => {
  assert.deepEqual(validateSettingsInput({ displayName: " ", timeZone: "Nowhere/City" }).errors, { displayName: "이름을 입력해 주세요.", timeZone: "시간대를 목록에서 골라 주세요." });
  assert.equal(validateSettingsInput({ displayName: "가".repeat(41), timeZone: "Asia/Seoul" }).ok, false);
  const parsed = validateSettingsInput({ displayName: " 친구 ", timeZone: "America/New_York", completeOnboarding: true });
  assert.deepEqual(parsed, { ok: true, value: { displayName: "친구", timeZone: "America/New_York", completeOnboarding: true } });

  const { binding } = createFullDb();
  const store = createUserSettingsStore(binding);
  assert.equal(await store.get("usr_a"), null);
  const saved = await store.save({ userId: "usr_a", ...parsed.value, now: "2026-11-22T00:00:00Z" });
  assert.equal(saved.onboardedAt, "2026-11-22T00:00:00Z");
  const updated = await store.save({ userId: "usr_a", displayName: "새 이름", timeZone: "Asia/Seoul", completeOnboarding: true, now: "2026-11-25T00:00:00Z" });
  assert.equal(updated.displayName, "새 이름");
  assert.equal(updated.timeZone, "Asia/Seoul");
  assert.equal(updated.onboardedAt, "2026-11-22T00:00:00Z");
  assert.equal(await store.get("usr_b"), null, "other users are not affected");
});

// ---------- account deletion ----------

test("account deletion covers every user-scoped table", () => {
  const { sqlite } = createFullDb();
  const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((row) => row.name);
  const withUserId = tables.filter((name) => sqlite.prepare(`PRAGMA table_info(${name})`).all().some((column) => column.name === "user_id"));
  assert.deepEqual([...withUserId].sort(), [...USER_SCOPED_TABLES].sort(), "add new user_id tables to USER_SCOPED_TABLES");
});

test("deleting an account removes only that user's rows", async () => {
  const { sqlite, binding } = createFullDb();
  const auth = createAuthStore(binding);
  const a = await auth.upsertUser({ provider: "google", subject: "a", email: "a@gmail.com", name: "A", now: "t" });
  const b = await auth.upsertUser({ provider: "google", subject: "b", email: "b@gmail.com", name: "B", now: "t" });
  for (const user of [a, b]) {
    await auth.createSession({ userId: user.id, now: new Date("2026-11-22T00:00:00Z") });
    sqlite.prepare("INSERT INTO lam_journal_entries (id, user_id, study_date, topic, answer, created_at) VALUES (?, ?, '2026-11-22', 't', 'a', 'now')").run(`lam-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO life_domains (id, user_id, name, created_at, updated_at) VALUES (?, ?, 'd', 'now', 'now')").run(`dom-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO life_goals (id, user_id, title, status, created_at, updated_at) VALUES (?, ?, 'g', 'active', 'now', 'now')").run(`goal-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO life_projects (id, user_id, title, status, created_at, updated_at) VALUES (?, ?, 'p', 'active', 'now', 'now')").run(`proj-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO life_journal_entries (id, user_id, occurred_at, title, body, source_type, created_at) VALUES (?, ?, '2026-11-22', 'm', 'b', 'user_entry', 'now')").run(`memo-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO ai_requests (id, user_id, request_text, requested_role, status, created_at, updated_at) VALUES (?, ?, 'r', 'auto', 'draft', 'now', 'now')").run(`req-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO ai_runs (id, user_id, request_id, execution_mode, status, output_text, created_at, updated_at) VALUES (?, ?, 'r', 'internal', 'done', 'o', 'now', 'now')").run(`run-${user.id}`, user.id);
    sqlite.prepare("INSERT INTO ai_reviews (id, user_id, run_id, decision, created_at) VALUES (?, ?, 'r', 'approved', 'now')").run(`rev-${user.id}`, user.id);
    await createUserSettingsStore(binding).save({ userId: user.id, displayName: "x", timeZone: "Asia/Seoul", completeOnboarding: true, now: "now" });
  }

  await deleteAccountData(binding, a.id);

  for (const table of USER_SCOPED_TABLES) {
    const count = (userId) => sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`).get(userId).n;
    assert.equal(count(a.id), 0, `${table} cleared for A`);
    assert.equal(count(b.id), 1, `${table} kept for B`);
  }
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM auth_users WHERE id = ?").get(a.id).n, 0);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM auth_users WHERE id = ?").get(b.id).n, 1);
  await assert.rejects(deleteAccountData(binding, ""), /INVALID_USER/);
});

// ---------- installable app ----------

test("builds the web manifest and Android asset links", () => {
  const manifest = buildWebManifest({ appName: "YONGJU OS" });
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.icons.some((icon) => icon.purpose === "maskable"), true);
  const fingerprint = Array.from({ length: 32 }, () => "ab").join(":");
  assert.deepEqual(buildAssetLinks({ packageName: "app.yongjuos.twa", fingerprints: fingerprint })[0].target, { namespace: "android_app", package_name: "app.yongjuos.twa", sha256_cert_fingerprints: [fingerprint.toUpperCase()] });
  assert.deepEqual(buildAssetLinks({ packageName: "", fingerprints: fingerprint }), []);
  assert.deepEqual(buildAssetLinks({ packageName: "app.yongjuos.twa", fingerprints: "not-a-fingerprint" }), []);
});
