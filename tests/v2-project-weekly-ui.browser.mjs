// Project ↔ Notion link (settings) and weekly dev-preview states at 1440·390.
// Real local API where the contract allows it before approval (target register/list/remove, links list). Link creation
// needs an approved read, so its success/409/428 paths use browser-injected contract responses only (never reach the server).
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
const output = process.env.YONGJU_UI_EVIDENCE ?? ".sites-runtime/ui-evidence";
mkdirSync(output, { recursive: true });
const browser = await playwright.chromium.launch({ channel: "chrome", headless: true });
const requests = [];
const injectedRequests = new Set();
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const settle = page => page.waitForLoadState("networkidle");
const json = body => ({ contentType: "application/json", body: JSON.stringify(body) });
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const w = viewport.width;
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("request", r => requests.push({ method: r.method(), url: r.url(), injected: false }));
    const errors = [];
    page.on("console", m => { if (m.type() === "error" && !/status of (4\d\d|5\d\d)/.test(m.text())) errors.push(m.text().slice(0, 160)); });
    await page.goto(`${base}/signin-with-chatgpt?return_to=/settings`);
    await settle(page);

    // 1) Project link — real: synthetic target, not approved → save locked with the server-derived reason.
    await btn(page, "+ 대상 추가").click();
    const objectId = randomUUID();
    await page.getByLabel("대상 ID", { exact: false }).fill(objectId);
    await btn(page, "등록").click();
    await page.getByRole("status").filter({ hasText: "대상을 등록했습니다" }).waitFor();
    const name = `데이터 소스 ${objectId.slice(0, 8)}…`;
    await btn(page, name).click();
    await page.getByText("프로젝트 연결", { exact: false }).first().waitFor();
    await page.getByText("사이트 기준 · 충돌 시 수동 선택").first().waitFor();
    await page.getByText("이 대상에 연결된 프로젝트가 없습니다.").waitFor();
    const projectSelect = page.getByLabel("앱 프로젝트");
    assert.ok(await projectSelect.locator("option").count() > 1, "real app projects listed");
    await projectSelect.selectOption({ index: 1 });
    await page.getByLabel("Notion 항목(페이지) ID").fill(randomUUID());
    assert.ok(await btn(page, "연결 저장").isDisabled(), "link creation locked before approval");
    await page.getByText("실제 연결 승인 후 가능합니다. 서버가 Notion 항목을 읽어 확인해야", { exact: false }).waitFor();
    await page.getByLabel("Notion 항목(페이지) ID").fill("not-a-uuid");
    await page.getByText("페이지 ID 형식이 아닙니다", { exact: false }).waitFor();
    await noOverflow(page);
    await page.screenshot({ path: `${output}/settings-project-link-${w}.png`, fullPage: true });
    const targetId = await page.evaluate(async oid => (await (await fetch("/api/notion/targets")).json()).items.find(t => t.object_id === oid).id, objectId);

    // 1b) Link save flow with injected approved-state responses (browser only).
    const pageId = randomUUID();
    const injected = { links: [], post: 201 };
    const projectId = await projectSelect.locator("option").nth(1).getAttribute("value");
    await page.route("**/api/notion/**", async route => {
      const url = new URL(route.request().url()); const method = route.request().method();
      if (url.pathname === "/api/notion/connection") return route.fulfill(json({ ok: true, source: "notion_remote", transport: "live", liveApproved: false, writeFields: [], scheduledRead: { state: "off", support: "unverified" } }));
      if (url.pathname === "/api/notion/targets" && method === "GET") {
        const real = await (await route.fetch()).json();
        return route.fulfill(json({ ...real, items: real.items.map(t => (t.id === targetId ? { ...t, readState: "live_verified", source: "notion_remote" } : t)) }));
      }
      if (url.pathname === `/api/notion/targets/${targetId}/mappings`) return route.fulfill(json({ ok: true, source: "notion_remote", targetVersion: 1, mappingRevision: 1, items: [{ app_field: "status", property_id: "s1", notion_type: "status", options: { active: "o1" }, confirmed: 1 }], catalog: { s1: { name: "Status", type: "status", options: [{ id: "o1", name: "In progress" }] } }, suggestedMappings: [] }));
      if (url.pathname === `/api/notion/targets/${targetId}/links` && method === "GET") return route.fulfill(json({ ok: true, source: "mixed", items: injected.links }));
      if (url.pathname === `/api/notion/targets/${targetId}/links` && method === "POST") {
        injectedRequests.add(`POST ${route.request().url()}`);
        const body = JSON.parse(route.request().postData());
        assert.deepEqual(Object.keys(body).sort(), ["confirmed", "expectedVersion", "pageId", "projectId"]);
        if (injected.post === 409) return route.fulfill({ status: 409, ...json({ ok: false, code: "version_conflict", source: "unverified" }) });
        injected.links = [{ id: "l1", target_id: targetId, project_id: body.projectId, page_id: body.pageId, version: 1, source: "notion_remote" }];
        return route.fulfill({ status: 201, ...json({ ok: true, source: "notion_remote", item: injected.links[0] }) });
      }
      return route.continue();
    });
    await page.reload(); await settle(page);
    await btn(page, name).click();
    await page.getByLabel("앱 프로젝트").selectOption(projectId);
    await page.getByLabel("Notion 항목(페이지) ID").fill(pageId);
    injected.post = 409;
    await btn(page, "연결 저장").click();
    await page.getByRole("alert").filter({ hasText: "다른 곳에서 먼저 바뀌었습니다" }).waitFor();
    injected.post = 201;
    await btn(page, name).click();
    await page.getByLabel("앱 프로젝트").selectOption(projectId);
    await page.getByLabel("Notion 항목(페이지) ID").fill(pageId);
    await btn(page, "연결 저장").click();
    await page.getByRole("status").filter({ hasText: "프로젝트 연결을 저장했습니다" }).waitFor();
    const current = page.getByRole("list", { name: "현재 프로젝트 연결" });
    await current.getByText(`페이지 ${pageId.slice(0, 8)}…`, { exact: false }).waitFor();
    assert.equal(await current.getByRole("link", { name: "Notion 원문 열기 ↗" }).getAttribute("href"), `https://www.notion.so/${pageId.replaceAll("-", "")}`);
    assert.ok(await page.getByLabel("앱 프로젝트").locator(`option[value="${projectId}"]`).evaluate(o => o.disabled), "1 project ↔ 1 page");
    await page.screenshot({ path: `${output}/settings-project-link-saved-${w}.png`, fullPage: true });
    await page.unroute("**/api/notion/**");

    // /life execution panel and /weekly real saves: tests/v2-execution-weekly-live-ui.browser.mjs (isolated DB).
    // 4) Weekly states with the in-memory preview source (dev only).
    await page.goto(`${base}/v2-preview/weekly?scenario=normal`); await settle(page);
    await page.getByText("이 주의 컨셉이 아직 없습니다", { exact: false }).waitFor();
    await page.getByRole("link", { name: /기본 흐름을 정리하는 한 주/ }).waitFor();
    await btn(page, "사이트에 저장").click();
    await page.getByText("제목을 입력해 주세요.").waitFor();
    await page.getByLabel("제목").fill("핵심 원리를 익히기");
    await page.getByRole("group", { name: "관련 프로젝트" }).getByRole("button").first().click();
    await btn(page, "사이트에 저장").click();
    await page.getByText("저장 중…").first().waitFor();
    await page.getByRole("status").filter({ hasText: "사이트에 저장했습니다" }).waitFor();
    await page.getByText("마지막 저장", { exact: false }).waitFor();
    await page.screenshot({ path: `${output}/weekly-preview-saved-${w}.png`, fullPage: true });
    for (const [scenario, text] of [["save-error", "저장하지 못했습니다"], ["conflict", "다른 곳에서 먼저 바뀌었습니다"]]) {
      await page.goto(`${base}/v2-preview/weekly?scenario=${scenario}`); await settle(page);
      await page.getByLabel("제목").fill("보존될 입력");
      await btn(page, "사이트에 저장").click();
      await page.getByRole("alert").filter({ hasText: text }).waitFor();
      assert.equal(await page.getByLabel("제목").inputValue(), "보존될 입력", "input preserved on failure");
    }
    await page.goto(`${base}/v2-preview/weekly?scenario=load-error`); await settle(page);
    await page.getByRole("alert").filter({ hasText: "주간 컨셉을 불러오지 못했습니다" }).waitFor();
    await btn(page, "다시 시도").waitFor();
    await page.goto(`${base}/v2-preview/weekly?scenario=empty`); await settle(page);
    await page.getByText("지난 주 기록이 없습니다.").waitFor();
    await noOverflow(page);

    // Clean up the synthetic target (soft remove, records kept).
    await page.goto(`${base}/settings`); await settle(page);
    await btn(page, name).click();
    await btn(page, "이 대상 연결 해제…").click();
    await btn(page, "연결 해제").click();
    await page.getByRole("status").filter({ hasText: "연결을 해제했습니다" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`PASS ${w}px: project link (real locked + injected save/409/reload/1:1/원문 link), preview states save/validation/save-error/conflict/load-error/empty, no overflow.`);
    await context.close();
  }
  const real = requests.filter(r => !injectedRequests.has(`${r.method} ${r.url}`) && new URL(r.url).pathname.startsWith("/api/"));
  const paths = [...new Set(real.map(r => `${r.method} ${new URL(r.url).pathname.replace(/[0-9a-f-]{36}/g, ":id")}`))].sort();
  assert.ok(real.every(r => new URL(r.url).pathname.startsWith("/api/notion/") || (r.method === "GET" && /^\/api\/(weather|calendar\/status)/.test(new URL(r.url).pathname))), `non-Notion API: ${paths}`);
  assert.ok(!paths.some(p => /links$|pull|verify|preview|apply|retry|resolve|mappings/.test(p) && !p.startsWith("GET")), `gated writes reached the server: ${paths}`);
  const external = [...new Set(requests.map(r => new URL(r.url).hostname))].filter(h => !["localhost", "127.0.0.1"].includes(h));
  assert.ok(external.every(h => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(h)), `external: ${external}`);
  console.log(`PASS request audit: real API ${paths.join(", ")}; external: ${external.join(", ")}; no Notion/Calendar/AI hosts.`);
} finally { await browser.close(); }
