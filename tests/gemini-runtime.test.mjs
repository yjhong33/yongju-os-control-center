import test from "node:test";
import assert from "node:assert/strict";
import { generateAiDraft, AI_MODEL } from "../lib/ai/gemini-runtime.mjs";
import { createAiRequestStore, validateAiRequestInput } from "../lib/ai/ai-request-store.mjs";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";

const now = "2026-10-02T00:00:00.000Z";
async function setup() {
  const { sqlite, binding } = createMigratedD1();
  for (const name of ["0001_material_mysterio", "0002_robust_colossus", "0003_freezing_black_panther", "0004_free_madame_masque"]) {
    applySqlFile(sqlite, new URL(`../drizzle/${name}.sql`, import.meta.url));
  }
  const store = createAiRequestStore(binding);
  await store.create({ id: "q", userId: "u", now, input: validateAiRequestInput({ requestText: "CVD 학습 요약" }).value });
  return { sqlite, store };
}

test("server request has bounded output, no tools, no key in the URL, and extracts text", async () => {
  const result = await generateAiDraft({ apiKey: "test-only", request: { requestText: "요약" }, revisionNote: "짧게", fetchImpl: async (url, options) => {
    assert.equal(url, `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`);
    assert.equal(options.headers["x-goog-api-key"], "test-only");
    assert.ok(!url.includes("test-only"));
    const body = JSON.parse(options.body);
    assert.equal(body.generationConfig.maxOutputTokens, 2000);
    assert.equal(body.generationConfig.thinkingConfig.thinkingBudget, 0);
    assert.equal(body.tools, undefined);
    assert.match(body.contents[0].parts[0].text, /짧게/);
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "초안" }] } }] });
  } });
  assert.equal(result.outputText, "초안");
});

test("missing config, provider auth, timeout, and incomplete output fail without raw errors", async () => {
  await assert.rejects(generateAiDraft({ request: {} }), /RUNTIME_NOT_CONFIGURED/);
  await assert.rejects(generateAiDraft({ apiKey: "test", request: {}, fetchImpl: async () => new Response("private details", { status: 401 }) }), /^Error: PROVIDER_AUTH$/);
  await assert.rejects(generateAiDraft({ apiKey: "test", request: {}, fetchImpl: async () => { throw new Error("private details"); } }), /^Error: PROVIDER_UNAVAILABLE$/);
  await assert.rejects(generateAiDraft({ apiKey: "test", request: {}, fetchImpl: async () => Response.json({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "잘림" }] } }] }) }), /INCOMPLETE_OUTPUT/);
  await assert.rejects(generateAiDraft({ apiKey: "test", request: {}, fetchImpl: async () => Response.json({ candidates: [] }) }), /INCOMPLETE_OUTPUT/);
});

test("persists model output and revision while enforcing ownership and review", async () => {
  const { store } = await setup();
  await assert.rejects(store.startModelRun({ id: "bad", userId: "other", requestId: "q", now, generate: () => assert.fail() }), /NOT_FOUND/);
  const run = await store.startModelRun({ id: "r", userId: "u", requestId: "q", now, generate: async () => ({ outputText: "CVD 초안" }) });
  assert.equal(run.executionMode, `gemini:${AI_MODEL}`);
  assert.equal((await store.listByUser("u"))[0].outputText, "CVD 초안");
  await assert.rejects(store.startModelRun({ id: "duplicate", userId: "u", requestId: "q", now, generate: () => assert.fail() }), /REVIEW_PENDING/);
  await store.reviewRun({ id: "v", userId: "u", requestId: "q", now, input: { decision: "revise", note: "플라즈마 추가" } });
  await store.startModelRun({ id: "r2", userId: "u", requestId: "q", now: "2026-10-02T00:01:00.000Z", generate: async ({ revisionNote }) => { assert.equal(revisionNote, "플라즈마 추가"); return { outputText: "수정 초안" }; } });
});

test("concurrent execution creates one paid call and failures persist", async () => {
  const { store, sqlite } = await setup();
  let release;
  const paused = new Promise(resolve => { release = resolve; });
  let entered;
  const started = new Promise(resolve => { entered = resolve; });
  const first = store.startModelRun({ id: "r", userId: "u", requestId: "q", now, generate: async () => { entered(); await paused; throw new Error("PROVIDER_UNAVAILABLE"); } });
  await started;
  await assert.rejects(store.startModelRun({ id: "r2", userId: "u", requestId: "q", now, generate: () => assert.fail() }), /RUN_LIMIT_OR_PENDING/);
  release();
  await assert.rejects(first, /PROVIDER_UNAVAILABLE/);
  assert.equal(sqlite.prepare("SELECT status FROM ai_runs").get().status, "failed");
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM ai_runs").get().n, 1);
});

test("daily limit counts failed calls and resets next UTC day", async () => {
  const { store } = await setup();
  for (let i = 0; i < 10; i++) {
    await assert.rejects(store.startModelRun({ id: `r${i}`, userId: "u", requestId: "q", now, generate: async () => { throw new Error("PROVIDER_LIMIT"); } }), /PROVIDER_LIMIT/);
  }
  await assert.rejects(store.startModelRun({ id: "over", userId: "u", requestId: "q", now, generate: () => assert.fail() }), /RUN_LIMIT_OR_PENDING/);
  await store.startModelRun({ id: "tomorrow", userId: "u", requestId: "q", now: "2026-10-03T00:00:00.000Z", generate: async () => ({ outputText: "초안" }) });
});
