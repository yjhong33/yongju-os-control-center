// Real local /settings flow on the BE-8 app API (local D1, server transport disabled = not approved).
// Synthetic targets use random UUIDs for local_seedy and are soft-removed (records kept), never deleted.
// Mapping save needs an approved read, so the editor is exercised with browser-side injected contract responses only.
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
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const open = async (context, path = "/settings") => {
  const page = await context.newPage();
  page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
  await page.goto(`${base}/signin-with-chatgpt?return_to=${path}`);
  await page.waitForLoadState("networkidle");
  return page;
};
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const w = viewport.width;
    const context = await browser.newContext({ viewport });
    const page = await open(context);
    const errors = [];
    page.on("console", m => { if (m.type() === "error" && !/status of (4\d\d|503)/.test(m.text())) errors.push(m.text().slice(0, 160)); });

    // Connection state comes from the server: transport disabled → "서버 연결 설정 전", approval-gated actions disabled.
    await page.getByText("서버 연결 설정 전", { exact: true }).first().waitFor();
    await page.locator("#notion-pending-note").filter({ hasText: "대상 등록·목록·해제·기록 조회는 지금 사용할 수 있고" }).waitFor();
    assert.ok(await btn(page, "지금 읽어 오기").isDisabled());
    assert.ok(await page.getByRole("switch").isDisabled());
    assert.ok(await btn(page, "연결 해제…").isDisabled(), "connection-wide disconnect is not in the contract");

    // Register: invalid id → server error, then a synthetic UUID data source.
    await btn(page, "+ 대상 추가").focus();
    await page.keyboard.press("Enter");
    const idInput = page.getByLabel("대상 ID", { exact: false });
    await idInput.fill("not-a-uuid");
    await btn(page, "등록").click();
    await page.getByRole("alert").filter({ hasText: "입력 형식이 올바르지 않습니다" }).waitFor();
    const objectId = randomUUID();
    await idInput.fill(objectId);
    await idInput.press("Enter");
    await page.getByRole("status").filter({ hasText: "대상을 등록했습니다" }).waitFor();
    const name = `데이터 소스 ${objectId.slice(0, 8)}…`;
    const targetButton = btn(page, name);
    await targetButton.waitFor();
    await targetButton.click();
    await page.getByRole("heading", { name: `${name} · 권한과 속성 매핑` }).waitFor();
    await page.getByText(objectId, { exact: true }).waitFor();
    assert.ok(await btn(page, "읽기 확인").isDisabled(), "verify waits for approval");
    await page.getByText("읽기 확인은 실제 연결 승인 후 가능합니다", { exact: false }).waitFor();
    await page.getByText("연결 승인 후 속성 확인 가능", { exact: false }).waitFor();
    assert.equal(await page.locator(".v2-settings-map-field select").count(), 0, "no invented properties before approval");
    // Persisted: reload shows the same target from the server.
    await page.reload();
    await page.waitForLoadState("networkidle");
    await btn(page, name).waitFor();
    await noOverflow(page);
    await page.screenshot({ path: `${output}/settings-live-${w}.png`, fullPage: true });

    // Version conflict (real): another tab removes the target; this tab still holds the old version.
    const other = await open(context);
    await btn(other, name).click();
    await btn(other, "이 대상 연결 해제…").click();
    await other.getByRole("alertdialog").waitFor();
    assert.equal(await other.evaluate(() => document.activeElement?.textContent), "취소", "cancel is focused first");
    await btn(other, "연결 해제").click();
    await other.getByRole("status").filter({ hasText: "연결을 해제했습니다" }).waitFor();
    await other.close();
    await btn(page, name).click();
    await btn(page, "이 대상 연결 해제…").click();
    await btn(page, "연결 해제").click();
    await page.getByRole("alert").filter({ hasText: "다른 곳에서 먼저 바뀌었습니다" }).waitFor();
    await page.getByText("연결 해제됨 · 기록 보존").first().waitFor();

    // Mapping editor with an injected contract catalog (browser only): suggestion prefill, save → PUT body, reload, needs_remap.
    const objectId2 = randomUUID();
    await btn(page, "+ 대상 추가").click().catch(() => undefined);
    if (!(await page.getByLabel("대상 ID", { exact: false }).isVisible())) await btn(page, "+ 대상 추가").click();
    await page.getByLabel("대상 ID", { exact: false }).fill(objectId2);
    await btn(page, "등록").click();
    await page.getByRole("status").filter({ hasText: "대상을 등록했습니다" }).waitFor();
    const name2 = `데이터 소스 ${objectId2.slice(0, 8)}…`;
    let saved = null;
    let putStatus = 200;
    await page.route("**/api/notion/targets/*/mappings", async route => {
      if (route.request().method() === "PUT") {
        saved = JSON.parse(route.request().postData());
        return route.fulfill({ status: putStatus, contentType: "application/json", body: JSON.stringify(putStatus === 200 ? { ok: true, source: "unverified" } : { ok: false, code: "needs_remap", source: "unverified" }) });
      }
      const real = await (await route.fetch()).json();
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ...real, mappingRevision: saved ? 1 : 0, catalog: { s1: { name: "Status", type: "status", options: [{ id: "o1", name: "In progress" }, { id: "o2", name: "Paused" }, { id: "o3", name: "Done" }] }, r1: { name: "Next Quest", type: "rich_text" } }, suggestedMappings: [{ field: "status", propertyId: "s1", options: { active: "o1", completed: "o3" }, confirmed: false }], items: saved ? [{ app_field: saved.field, property_id: saved.propertyId, notion_type: "status", options: saved.options, confirmed: 1 }] : [] }) });
    });
    await page.reload();
    await page.waitForLoadState("networkidle");
    await btn(page, name2).click();
    await page.getByText("서버 제안 · 확인 필요").first().waitFor();
    const paused = page.getByRole("group", { name: "Status 선택지 대응" }).getByLabel("앱 “일시 중지”");
    await paused.selectOption("o2");
    await btn(page, "상태 매핑 저장").click();
    await page.getByRole("status").filter({ hasText: "매핑을 저장하고 다시 불러와" }).waitFor();
    assert.deepEqual(Object.keys(saved).sort(), ["confirmed", "expectedVersion", "field", "options", "propertyId"]);
    assert.deepEqual([saved.field, saved.propertyId, saved.options, saved.confirmed], ["status", "s1", { active: "o1", completed: "o3", paused: "o2" }, true]);
    await page.getByText("저장된 매핑").first().waitFor();
    putStatus = 409;
    await page.getByLabel("Notion 속성 (rich_text)").selectOption("r1");
    await btn(page, "다음 행동 매핑 저장").click();
    await page.getByRole("alert").filter({ hasText: "매핑한 속성이 사라졌거나" }).waitFor();
    await page.unroute("**/api/notion/targets/*/mappings");
    await noOverflow(page);
    await page.screenshot({ path: `${output}/settings-live-mapping-${w}.png`, fullPage: true });
    // Clean up: soft-remove the second synthetic target through the real API (records kept).
    await btn(page, name2).click();
    await btn(page, "이 대상 연결 해제…").click();
    await btn(page, "연결 해제").click();
    await page.getByRole("status").filter({ hasText: "연결을 해제했습니다" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`PASS ${w}px: server connection state, invalid/valid register, detail, approval-gated verify & editor notice, reload persistence, real version conflict, soft remove, injected-catalog mapping save/reload/needs_remap, no overflow.`);
    await context.close();
  }
  const api = requests.filter(r => new URL(r.url).pathname.startsWith("/api/"));
  const paths = [...new Set(api.map(r => `${r.method} ${new URL(r.url).pathname.replace(/[0-9a-f-]{36}/g, ":id")}`))].sort();
  const readOnly = r => r.method === "GET" && /^\/api\/(weather|calendar\/status)/.test(new URL(r.url).pathname);
  assert.ok(api.every(r => new URL(r.url).pathname.startsWith("/api/notion/") || readOnly(r)), `non-Notion API: ${paths}`);
  assert.ok(!paths.some(p => /pull|verify|preview|apply|retry|resolve/.test(p)), `approval-gated calls sent: ${paths}`);
  const external = [...new Set(requests.map(r => new URL(r.url).hostname))].filter(h => !["localhost", "127.0.0.1"].includes(h));
  assert.ok(external.every(h => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(h)), `external: ${external}`);
  console.log(`PASS request audit: ${requests.length} requests; API: ${paths.join(", ")}; external: ${external.join(", ")}; no Notion/Calendar/AI hosts.`);
} finally { await browser.close(); }
