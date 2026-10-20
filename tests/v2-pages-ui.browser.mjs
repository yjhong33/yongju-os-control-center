// v2 shell/design check for every v2 screen on the local dev server (menus, light theme, overflow, 44px, keyboard focus).
// Read-only: navigates and inspects; creates no records. Local server only.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
const output = process.env.YONGJU_UI_EVIDENCE ?? ".sites-runtime/ui-evidence/v2-pages";
mkdirSync(output, { recursive: true });
const pages = [
  { name: "home", path: "/", current: "홈", heading: /월 \d+일/ },
  { name: "life", path: "/life", current: "프로젝트", heading: "프로젝트 · 나의 삶" },
  { name: "lam", path: "/lam-journal", current: "프로젝트", heading: "Lam 학습일지" },
  { name: "search", path: `/search?q=${encodeURIComponent("합성")}`, current: null, heading: "검색" },
  { name: "archive", path: "/archive", current: "설정", heading: "메모 보관함" },
  { name: "workroom", path: "/workroom", current: "설정", heading: "이전 AI 요청" },
  { name: "calendar", path: "/calendar", current: "캘린더", heading: /\d+월/ },
  { name: "settings", path: "/settings", current: { desktop: "설정 · 연결", mobile: null }, heading: "설정 · 연결" },
  { name: "weekly", path: "/weekly", current: "홈", heading: "주간 컨셉" },
  { name: "library", path: "/library/int-lib1", current: "설정", heading: /PECVD 막질 제어 변수/ },
];
const browser = await chromium().launch({ channel: "chrome", headless: true });
function chromium() { return playwright.chromium; }
const results = [];
try {
  for (const [width, height] of [[1440, 1000], [834, 1112], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: "dark" });
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", error => problems.push(`pageerror ${error.message}`));
    page.on("console", message => { if (message.type() === "error") problems.push(`console ${message.text().slice(0, 160)}`); });
    page.on("request", request => { if (request.method() === "DELETE") problems.push(`DELETE ${request.url()}`); });
    await page.goto(`${base}/signin-with-chatgpt?return_to=/`);
    for (const spec of pages) {
      await page.goto(base + spec.path);
      await page.getByRole("heading", { level: 1, name: spec.heading }).waitFor();
      const desktop = width >= 1024;
      assert.equal(await page.locator("nav.v2-sidebar").isVisible(), desktop, `${spec.name}@${width} sidebar`);
      assert.equal(await page.locator("nav.v2-tabs").isVisible(), !desktop, `${spec.name}@${width} tabs`);
      const nav = page.locator(desktop ? "nav.v2-sidebar" : "nav.v2-tabs");
      const current = nav.locator('[aria-current="page"]');
      const expected = spec.current && typeof spec.current === "object" ? spec.current[desktop ? "desktop" : "mobile"] : spec.current;
      if (expected) assert.equal((await current.innerText()).trim(), expected, `${spec.name} current menu`);
      else assert.equal(await current.count(), 0, `${spec.name} has no current menu`);
      await page.waitForLoadState("networkidle");
      // Light theme even when the OS prefers dark (decision D-8).
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".v2-root")).backgroundColor), "rgb(245, 247, 246)");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${spec.name}@${width} horizontal overflow`);
      const small = await page.evaluate(() => [...document.querySelectorAll(".v2-root :is(button, .v2-btn, .v2-tab, .v2-nav, .v2-icon-link, .v2-chip, a.v2-row, .v2-section-head a, summary, .v2-control)")]
        .filter(el => el.offsetParent !== null && !el.closest("dialog:not([open])"))
        .map(el => ({ t: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) }))
        .filter(b => b.h < 44 || b.w < 44));
      assert.deepEqual(small, [], `${spec.name}@${width} touch targets: ${JSON.stringify(small)}`);
      // Keyboard: the first focus stops are visible and outlined.
      await page.locator("body").focus();
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press("Tab");
        const focus = await page.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return null; const ring = el.closest(".v2-input") ?? el; const s = getComputedStyle(ring); const r = el.getBoundingClientRect(); return { tag: el.tagName, outline: s.outlineStyle, visible: r.width > 0 && r.height > 0 }; });
        assert.ok(focus && focus.visible && focus.outline !== "none", `${spec.name}@${width} focus ring at tab ${i + 1}: ${JSON.stringify(focus)}`);
      }
      await page.screenshot({ path: `${output}/${spec.name}-${width}.png`, fullPage: true });
    }
    // Empty and no-result states.
    await page.goto(`${base}/search`);
    await page.getByText("검색어를 입력하면 기록을 찾아 보여 줍니다.").waitFor();
    await page.goto(`${base}/search?q=${encodeURIComponent("존재하지않는검색어zz")}`);
    await page.getByText(/에 대한 결과가 없습니다/).waitFor();
    // External data is real or explicitly unavailable, never a sample; the focus card has no step actions.
    await page.goto(`${base}/`); await page.waitForLoadState("networkidle");
    const weather = await page.locator("header").first().innerText();
    assert.ok(/\d+° .*기준|날씨 미연결|날씨를 불러오지 못함|날씨 확인 대기/.test(weather), `weather line: ${weather.slice(0, 120)}`);
    assert.equal(await page.locator(".v2-focus").getByRole("button", { name: /완료|내일로|고정/ }).count(), 0, "focus card has no step actions");
    assert.deepEqual(problems, [], problems.join(" | "));
    await context.close();
    results.push(`${width}: ok`);
  }
  console.log(results.join("\n"));
} finally { await browser.close(); }
