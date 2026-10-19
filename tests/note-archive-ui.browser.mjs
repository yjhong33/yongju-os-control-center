// Real local API check for memo archive/restore on the v2 screens (IMPL-01 backend + FE-1 /archive).
// Run against pnpm dev and a migrated local D1 only. Synthetic records are kept, never deleted.
// Failures are injected in the browser (page.route) and never reach any service.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH
  ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href)
  : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
const { chromium } = playwright;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const requests = [];
const output = process.env.YONGJU_UI_EVIDENCE ?? ".sites-runtime/ui-evidence";
mkdirSync(output, { recursive: true });
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const token = `UI-${Date.now()}`;
const waitText = async (page, text) => page.getByText(text, { exact: true }).waitFor();
const absent = async (locator) => locator.waitFor({ state: "hidden" });
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
const journalPatch = "**/api/life/journal/*";
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
    await page.goto(`${base}/signin-with-chatgpt?return_to=/`);
    await page.getByRole("button", { name: "메모 남기기", exact: true }).click();
    await page.getByRole("heading", { name: "자유롭게 기록 남기기" }).waitFor();
    const title = `${token}-${viewport.width} 보존 메모`;
    await page.getByPlaceholder("오늘 남길 제목").fill(title);
    await page.getByPlaceholder("무엇을 했나요? 자유롭게 남겨 보세요.").fill("UI 검증 원문 · 삭제 없이 보관과 복원합니다.");
    await page.getByRole("button", { name: "오늘 날짜로 남기기" }).click();
    const archive = page.getByRole("button", { name: `${title} 메모 보관`, exact: true });
    await archive.waitFor();
    const box = await archive.boundingBox();
    assert.ok(box.height >= 44 && box.width >= 44, "44px touch target");
    await noOverflow(page);
    // A failed archive leaves the visible note and offers a clear retry.
    await page.route(journalPatch, route => route.request().method() === "PATCH" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"code":"STORE_UNAVAILABLE"}' }) : route.continue());
    await archive.click();
    await page.getByRole("alert").filter({ hasText: "보관하지 못했습니다" }).waitFor();
    assert.ok(await archive.isVisible());
    await page.unroute(journalPatch);
    await archive.click();
    await page.getByRole("button", { name: "되돌리기", exact: true }).waitFor();
    await absent(archive);
    await page.screenshot({ path: `${output}/home-archive-success-${viewport.width}.png` });
    // Home briefing and memo list exclude the archived note.
    assert.equal(await page.getByText(title, { exact: true }).count(), 0);
    await page.getByRole("button", { name: "되돌리기", exact: true }).click();
    await archive.waitFor();
    await archive.click();
    await absent(archive);
    await page.keyboard.press("Escape");
    // 나의 삶 발자취 excludes it too.
    await page.goto(`${base}/life`);
    await page.getByRole("heading", { name: "나의 발자취" }).waitFor();
    assert.equal(await page.getByText(title, { exact: true }).count(), 0, "archived note hidden from footsteps");
    await page.goto(`${base}/archive`);
    const restore = page.getByRole("button", { name: `${title} 메모 복원`, exact: true });
    await restore.waitFor();
    const restoreBox = await restore.boundingBox();
    assert.ok(restoreBox.height >= 44 && restoreBox.width >= 44, "Restore touch target");
    const contentBox = await page.locator(".v2-content").boundingBox();
    assert.ok(contentBox.width <= 1100, "Content respects desktop maximum width");
    if (viewport.width === 1440) assert.equal((await page.locator("nav.v2-sidebar").boundingBox()).width, 220);
    else assert.ok(await page.locator("nav.v2-tabs").isVisible(), "bottom tabs below 1024px");
    assert.equal(await page.getByText("영구 삭제").count(), 0, "no permanent delete UI");
    await noOverflow(page);
    await page.screenshot({ path: `${output}/archive-${viewport.width}.png`, fullPage: true });
    // Archived notes remain searchable and link to the archive.
    await page.goto(`${base}/search?q=${encodeURIComponent(title)}`);
    await page.getByText("보관됨 · 보관함에서 복원", { exact: true }).waitFor();
    await page.getByRole("link").filter({ hasText: title }).click();
    await restore.waitFor();
    // Restore failure keeps the note listed.
    await page.route(journalPatch, route => route.request().method() === "PATCH" ? route.fulfill({ status: 503, contentType: "application/json", body: '{}' }) : route.continue());
    await restore.click();
    await page.getByRole("alert").filter({ hasText: "복원하지 못했습니다" }).waitFor();
    assert.ok(await restore.isVisible());
    await page.screenshot({ path: `${output}/restore-error-${viewport.width}.png`, fullPage: true });
    // Target not found (contract 404) → explained and the list is reloaded from the real API.
    await page.unroute(journalPatch);
    await page.route(journalPatch, route => route.request().method() === "PATCH" ? route.fulfill({ status: 404, contentType: "application/json", body: '{"code":"NOT_FOUND"}' }) : route.continue());
    await restore.click();
    await page.getByRole("alert").filter({ hasText: "찾을 수 없는 메모" }).waitFor();
    await page.unroute(journalPatch);
    await restore.waitFor();
    // Duplicate clicks send a single PATCH.
    const before = requests.filter(r => r.method === "PATCH").length;
    await restore.dblclick();
    await page.getByRole("status").filter({ hasText: "복원했습니다" }).waitFor();
    await absent(restore);
    assert.equal(requests.filter(r => r.method === "PATCH").length - before, 1, "double click restores once");
    await page.screenshot({ path: `${output}/restore-success-${viewport.width}.png`, fullPage: true });
    // 5s undo from the archive re-archives through the real API.
    await page.getByRole("button", { name: "되돌리기", exact: true }).click();
    await restore.waitFor();
    await restore.click();
    await page.getByRole("status").filter({ hasText: "복원했습니다" }).waitFor();
    await page.getByRole("link", { name: "원래 위치 열기", exact: true }).click();
    await page.getByRole("button", { name: `${title} 메모 보관`, exact: true }).waitFor();
    // Archive from footsteps, then restore from the archive with a full page reload.
    await page.getByRole("button", { name: `${title} 메모 보관`, exact: true }).click();
    await absent(page.getByRole("button", { name: `${title} 메모 보관`, exact: true }));
    await page.goto(`${base}/archive`);
    await restore.click();
    await absent(restore);
    await page.reload();
    await waitText(page, "보관한 메모가 없습니다.");
    await noOverflow(page);
    await page.screenshot({ path: `${output}/empty-${viewport.width}.png`, fullPage: true });
    // List failure is distinguishable from an empty archive, and retry uses the real API.
    await page.route("**/api/life/journal/archived*", route => route.fulfill({ status: 503, contentType: "application/json", body: '{}' }));
    await page.reload();
    await page.getByRole("alert").filter({ hasText: "보관함을 불러오지 못했습니다" }).waitFor();
    assert.equal(await page.getByText("보관한 메모가 없습니다.", { exact: true }).count(), 0);
    await page.unroute("**/api/life/journal/archived*");
    await page.getByRole("button", { name: "다시 시도", exact: true }).click();
    await waitText(page, "보관한 메모가 없습니다.");
    console.log(`PASS ${viewport.width}px: archive failure/retry, real archive, undo, briefing+footsteps exclusion, search badge, restore failure, 404, double click, archive undo, reload persistence, empty/list failure, layout.`);
    await context.close();
  }
  // Pagination and relation preservation use actual local API requests, not mocked success.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
  await page.goto(`${base}/signin-with-chatgpt?return_to=/archive`);
  const created = await page.evaluate(async ({ token, today }) => {
    const post = async body => {
      const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`create failed ${response.status}`);
      return (await response.json()).item;
    };
    const goal = await post({ type: "goal", title: `${token} goal` });
    const project = await post({ type: "project", title: `${token} project`, goalId: goal.id });
    const ids = [];
    for (let i = 0; i < 31; i++) {
      const note = await post({ type: "journal", title: `${token} 페이지 ${i}`, body: "pagination preserved original", occurredAt: today, goalId: goal.id, projectId: project.id });
      const response = await fetch(`/api/life/journal/${note.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ archived: true }) });
      if (!response.ok) throw new Error("archive failed");
      ids.push(note.id);
    }
    return { ids, goalId: goal.id, projectId: project.id };
  }, { token, today });
  await page.reload();
  await page.getByRole("button", { name: "더 보기", exact: true }).waitFor();
  assert.equal(await page.locator("article").count(), 30);
  await page.getByRole("button", { name: "더 보기", exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll("article").length === 31);
  await noOverflow(page);
  await page.screenshot({ path: `${output}/archive-pagination-390.png`, fullPage: true });
  // Keep synthetic data; restore all through the same API instead of deleting anything.
  await page.evaluate(async ids => {
    for (const id of ids) {
      const response = await fetch(`/api/life/journal/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ archived: false }) });
      if (!response.ok) throw new Error("restore failed");
    }
  }, created.ids);
  console.log(`PASS pagination 30+1; preserved synthetic linked records: ${JSON.stringify(created)}`);
  await context.close();
  assert.ok(requests.every(r => r.method !== "DELETE"), "No DELETE requests");
  assert.ok(requests.every(r => !/\/api\/ai-requests.*\/(run|review)/.test(r.url)), "No AI execution requests");
  const external = [...new Set(requests.map(r => new URL(r.url).hostname))].filter(host => !["localhost", "127.0.0.1"].includes(host));
  assert.ok(external.every(host => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(host)), `Unexpected external hosts: ${external}`);
  console.log(`PASS request audit: ${requests.length} requests, no DELETE or AI run/review; external hosts: ${external.join(", ") || "none"} (font CSS/files only).`);
} finally { await browser.close(); }
