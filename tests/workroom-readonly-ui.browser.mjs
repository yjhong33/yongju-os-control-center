// IMPL-04 read-only past AI requests on the real local API. No write, run, review or delete is possible or sent.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
const browser = await playwright.chromium.launch({ channel: "chrome", headless: true });
const requests = [];
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
    page.on("dialog", d => { throw new Error(`unexpected dialog ${d.message()}`); });
    await page.goto(`${base}/signin-with-chatgpt?return_to=/archive`);
    await page.getByRole("link", { name: "이전 AI 기록 ›" }).click();
    await page.getByRole("heading", { name: "이전 AI 요청", level: 1 }).waitFor();
    await page.getByText("사이트는 더 이상 AI를 실행하지 않습니다.", { exact: false }).waitFor();
    const records = page.locator("article");
    if (await records.count() === 0) { await page.getByText("이전 AI 요청 기록이 없습니다.").waitFor(); }
    else {
      // Stuck runs read as ended; stored status is not changed by viewing.
      assert.ok(await page.getByText("사이트 AI 실행 종료", { exact: true }).count() >= 1);
      assert.equal(await page.getByText("AI 생성 중").count(), 0);
      assert.equal(await page.getByText("검토 필요", { exact: true }).count(), 0);
      // Stored text renders as text, never markup.
      assert.equal(await page.locator("article script").count(), 0);
      const details = page.locator("article details summary").first();
      await details.focus();
      await page.keyboard.press("Enter");
      assert.ok(await page.locator("article details[open]").count() >= 1, "results open by keyboard");
    }
    assert.equal(await page.locator("main form, main textarea, main input").count(), 0, "no forms");
    for (const name of [/생성/, /실행/, /승인/, /삭제/, /수정 요청 보내/]) assert.equal(await page.getByRole("button", { name }).count(), 0, `no ${name} button`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
    const back = page.getByRole("link", { name: "‹ 보관함" });
    assert.ok(await back.isVisible());
    console.log(`PASS ${viewport.width}px: notice, ${await records.count()} records, frozen labels, plain text, keyboard details, no forms/actions, no overflow.`);
    await context.close();
  }
  const writes = requests.filter(r => r.method !== "GET" && new URL(r.url).pathname.startsWith("/api/"));
  assert.deepEqual(writes, [], "no write API requests");
  assert.ok(requests.every(r => !/\/api\/ai-requests/.test(r.url)), "no AI API requests");
  console.log(`PASS request audit: ${requests.length} requests, no API writes, no /api/ai-requests calls.`);
} finally { await browser.close(); }
