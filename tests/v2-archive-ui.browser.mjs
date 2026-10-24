// FE-0/FE-1 rendering check against the local dev preview only (/v2-preview/archive, contract-based mock).
// Run: YONGJU_UI_TEST_URL=http://localhost:5181 YONGJU_PLAYWRIGHT_PATH=<playwright/index.mjs> node tests/v2-archive-ui.browser.mjs
// No real data, no backend calls: the preview uses the in-memory mock and the test asserts no /api requests.
// Scope: list, restore, undo, empty/error/stale states. Permanent delete is out of scope and must not appear.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const playwright = process.env.YONGJU_PLAYWRIGHT_PATH
  ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href)
  : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5181";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
const output = ".sites-runtime/ui-evidence/v2";
mkdirSync(output, { recursive: true });

const { chromium } = playwright;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const viewports = [
  { name: "desktop-1440", width: 1440, height: 1000, sidebar: true },
  { name: "tablet-834", width: 834, height: 1112, sidebar: false },
  { name: "mobile-390", width: 390, height: 844, sidebar: false },
];
const results = [];

async function open(context, scenario = "normal") {
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", error => problems.push(`pageerror: ${error.message}`));
  page.on("console", message => { if (message.type() === "error") problems.push(`console: ${message.text().slice(0, 200)}`); });
  page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) problems.push(`api request: ${request.method()} ${request.url()}`); });
  await page.goto(`${base}/v2-preview/archive?scenario=${scenario}`);
  return { page, problems };
}

const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
async function touchTargets(page) {
  const small = await page.evaluate(() => [...document.querySelectorAll(".v2-root button:not([disabled]), .v2-root a.v2-btn, .v2-tab, .v2-nav, .v2-icon-link")]
    .filter(el => el.offsetParent !== null)
    .map(el => ({ text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }))
    .filter(box => box.h < 44 || box.w < 44));
  assert.deepEqual(small, [], `Touch targets under 44px: ${JSON.stringify(small)}`);
}

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: "reduce" });
    const { page, problems } = await open(context);
    const rows = page.locator("article.v2-archive-row");
    await rows.first().waitFor();
    assert.equal(await rows.count(), 3);

    // Shell: sidebar at ≥1024px, bottom tabs below (D-2). 보관함 is the current page.
    const sidebar = page.locator("nav.v2-sidebar");
    const tabs = page.locator("nav.v2-tabs");
    assert.equal(await sidebar.isVisible(), viewport.sidebar, "sidebar visibility");
    assert.equal(await tabs.isVisible(), !viewport.sidebar, "bottom tabs visibility");
    const activeNav = viewport.sidebar ? sidebar : tabs;
    assert.equal(await activeNav.locator('[aria-current="page"]').innerText(), "보관함");
    assert.equal(await activeNav.locator('[aria-disabled="true"]').first().getAttribute("href"), null, "pending menus are not links");
    assert.equal(await page.locator(".v2-badge-sample").first().isVisible(), true, "mock data is labelled as a sample");
    await noOverflow(page);
    await touchTargets(page);
    await page.screenshot({ path: `${output}/${viewport.name}-list.png`, fullPage: true });

    // Restore → toast with 원래 위치 열기·되돌리기 → undo puts the note back (D-9, IMPL-01 §9).
    const firstTitle = (await rows.first().locator("h2").innerText()).trim();
    await page.getByRole("button", { name: `${firstTitle} 메모 복원`, exact: true }).click();
    const toast = page.locator(".v2-toast");
    await toast.waitFor();
    assert.match(await toast.innerText(), /복원했습니다/);
    assert.equal(await toast.getByRole("link", { name: "원래 위치 열기" }).getAttribute("href"), "/life#footsteps");
    assert.equal(await rows.count(), 2);
    await page.screenshot({ path: `${output}/${viewport.name}-restored-toast.png` });
    await toast.getByRole("button", { name: "되돌리기" }).click();
    await page.getByRole("heading", { name: firstTitle }).waitFor();
    assert.equal(await rows.count(), 3);

    // Scope: archive and restore only — no permanent delete control anywhere.
    assert.equal(await page.getByText("영구 삭제").count(), 0, "no permanent delete UI");
    assert.equal(await page.getByRole("menu").count(), 0);
    await noOverflow(page);
    assert.deepEqual(problems, [], `Runtime problems: ${problems.join(" | ")}`);
    await page.close();

    // States: empty, load error (retry), restore error, stale restore (contract 404).
    {
      const { page: p, problems: pr } = await open(context, "empty");
      await p.getByText("보관한 메모가 없습니다.").waitFor();
      await p.screenshot({ path: `${output}/${viewport.name}-empty.png` });
      assert.deepEqual(pr, []);
      await p.close();
    }
    {
      const { page: p, problems: pr } = await open(context, "load-error");
      await p.getByText(/보관함을 불러오지 못했습니다/).waitFor();
      assert.equal(await p.getByRole("button", { name: "다시 시도" }).isVisible(), true);
      await p.screenshot({ path: `${output}/${viewport.name}-load-error.png` });
      assert.deepEqual(pr, []);
      await p.close();
    }
    {
      const { page: p, problems: pr } = await open(context, "restore-error");
      const r = p.locator("article.v2-archive-row");
      await r.first().waitFor();
      const t = (await r.first().locator("h2").innerText()).trim();
      await p.getByRole("button", { name: `${t} 메모 복원`, exact: true }).click();
      await p.getByText(/복원하지 못했습니다\. 메모는 보관함에 그대로 있습니다/).waitFor();
      assert.equal(await r.count(), 3, "failed restore keeps the note listed");
      assert.deepEqual(pr, []);
      await p.close();
    }
    {
      const { page: p, problems: pr } = await open(context, "restore-stale");
      const r = p.locator("article.v2-archive-row");
      await r.first().waitFor();
      const t = (await r.first().locator("h2").innerText()).trim();
      await p.getByRole("button", { name: `${t} 메모 복원`, exact: true }).click();
      await p.getByText(/찾을 수 없는 메모입니다\. 목록을 새로 불러왔습니다/).waitFor();
      await p.getByRole("heading", { name: t }).waitFor({ state: "detached" });
      assert.equal(await r.count(), 2, "list refreshes from the source after a 404");
      assert.deepEqual(pr, []);
      await p.close();
    }
    await context.close();
    results.push(`${viewport.name}: ok`);
  }
  console.log(results.join("\n"));
} finally {
  await browser.close();
}
