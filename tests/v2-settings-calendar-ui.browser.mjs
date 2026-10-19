// /calendar (real local page) and /v2-preview/settings (fixtures) at 1440·390.
// Checks: pending actions disabled, states rendered, keyboard use, empty/error, no overflow, no external/write/AI requests.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
const output = process.env.YONGJU_UI_EVIDENCE ?? ".sites-runtime/ui-evidence";
mkdirSync(output, { recursive: true });
const browser = await playwright.chromium.launch({ channel: "chrome", headless: true });
const requests = [];
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
const settle = page => page.waitForLoadState("networkidle");
const btn = (page, name) => page.getByRole("button", { name, exact: true });
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const w = viewport.width;
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
    const errors = [];
    page.on("console", m => { if (m.type() === "error" && !/status of (404|503)/.test(m.text())) errors.push(m.text().slice(0, 160)); });
    await page.goto(`${base}/signin-with-chatgpt?return_to=/settings`);

    // Real /settings flow (local API) is covered by tests/v2-settings-live-ui.browser.mjs.
    // Preview states (fixtures, dev only).
    const states = {
      "not-connected": ["미연결", "등록된 연결 대상이 없습니다"],
      connected: ["제한적 쓰기", "읽기 전용", "권한 미확인", "권한 부족", "수동 적용 대기 3", "Status 선택지 대응"],
      remap: ["속성 매핑 필요", "쓰기 중지 · 재매핑"],
      preview: ["미리보기", "적용 가능", "충돌 · 보류", "선택 필요 1"],
      "partial-failure": ["부분 실패", "성공", "재시도 대기", "결과 확인 필요", "자동으로 다시 보내지 않고"],
      "read-failed": ["읽기 실패", "저장본을 보여 줍니다"],
      "schedule-paused": ["무료 한도로 일시 중지", "요청 86%"],
    };
    for (const [scenario, texts] of Object.entries(states)) {
      await page.goto(`${base}/v2-preview/settings?scenario=${scenario}`);
      for (const text of texts) await page.getByText(text, { exact: false }).first().waitFor({ timeout: 5000 });
      await noOverflow(page);
      if (["connected", "partial-failure"].includes(scenario)) await page.screenshot({ path: `${output}/settings-${scenario}-${w}.png`, fullPage: true });
    }
    // Target selection is a frontend action; contract actions stay blocked.
    await page.goto(`${base}/v2-preview/settings?scenario=connected`);
    await settle(page);
    await btn(page, "그린카드 서류 DB (샘플)").click();
    await page.getByRole("heading", { name: "그린카드 서류 DB (샘플) · 권한과 속성 매핑" }).waitFor();
    assert.ok(await btn(page, "권한 다시 확인").isDisabled() && await btn(page, "읽기 전용으로 낮추기").isDisabled());

    // Calendar (real): app dates, Google not connected, navigation and keyboard.
    await page.goto(`${base}/calendar?date=2026-10-06&view=week`);
    await settle(page);
    await page.getByText("Calendar 연결 전", { exact: true }).waitFor();
    assert.ok(await page.getByRole("button", { name: "일정" }).isDisabled(), "+ 일정 disabled");
    await page.getByRole("heading", { name: "10월 5일 – 10월 11일", level: 1 }).waitFor();
    await btn(page, "다음 주").click();
    await page.getByRole("heading", { name: "10월 12일 – 10월 18일", level: 1 }).waitFor();
    await btn(page, "오늘").click();
    await btn(page, "월").click();
    const grid = page.getByRole("grid");
    await grid.waitFor();
    await btn(page, "다음 달").click();
    await btn(page, "이전 달").click();
    const focused = page.locator('[role="gridcell"][tabindex="0"]');
    await focused.focus();
    const before = await focused.getAttribute("data-date");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(b => document.activeElement?.getAttribute("data-date") > b, before);
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "일", exact: true, pressed: true }).waitFor();
    // Empty day shows the explained empty state.
    await page.goto(`${base}/calendar?date=2030-01-02&view=day`);
    await page.getByText("이 날은 앱에 저장된 날짜가 없습니다", { exact: false }).first().waitFor();
    // Synthetic goal date (seed int-g*) appears as an app date; selecting shows detail with blocked edit actions.
    await page.goto(`${base}/calendar?view=week`);
    await settle(page);
    const item = page.locator(w >= 1024 ? ".v2-cal-week .v2-cal-item" : ".v2-cal-day-row").first();
    if (await item.count()) {
      await item.click();
      await page.getByText("앱 날짜 · Google에 저장 안 됨").waitFor();
      assert.ok(await btn(page, "완료").isDisabled() && await btn(page, "보관").isDisabled());
    }
    // Filter chips toggle (frontend only).
    const learn = page.getByRole("button", { name: "학습", exact: true });
    await learn.click();
    assert.equal(await learn.getAttribute("aria-pressed"), "false");
    await noOverflow(page);
    await page.screenshot({ path: `${output}/calendar-${w}.png`, fullPage: true });
    if (w === 1440) assert.equal((await page.locator("nav.v2-sidebar").boundingBox()).width, 220);
    else assert.ok(await page.locator("nav.v2-tabs").isVisible());
    await page.getByRole("link", { name: "캘린더" }).first().waitFor();
    assert.deepEqual(errors, [], "no console errors besides the absent-route 404 and the injected 503");
    console.log(`PASS ${w}px: 7 preview states, calendar week/month/day nav, keyboard grid, empty, detail, filter, no overflow.`);
    await context.close();
  }
  const api = requests.filter(r => new URL(r.url).pathname.startsWith("/api/"));
  assert.ok(api.every(r => r.method === "GET"), `write requests: ${api.filter(r => r.method !== "GET").map(r => r.url)}`);
  assert.ok(api.every(r => r.method === "GET" && /^\/api\/(notion\/connection|calendar\/(status|events)|weather)/.test(new URL(r.url).pathname)), `unexpected API: ${[...new Set(api.map(r => new URL(r.url).pathname))]}`);
  assert.ok(requests.every(r => !/^\/api\/ai-requests/.test(new URL(r.url).pathname) && !(r.method !== "GET" && /^\/api\/calendar/.test(new URL(r.url).pathname))), "no AI requests and no Calendar writes");
  const external = [...new Set(requests.map(r => new URL(r.url).hostname))].filter(h => !["localhost", "127.0.0.1"].includes(h));
  assert.ok(external.every(h => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(h)), `external: ${external}`);
  console.log(`PASS request audit: ${requests.length} requests; API calls ${api.length}; external: ${external.join(", ")}.`);
} finally { await browser.close(); }
