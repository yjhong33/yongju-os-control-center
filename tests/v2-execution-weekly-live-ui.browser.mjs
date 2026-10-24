// Real local saves on project-execution-weekly.md: /life ExecutionPanel and /weekly (1440·390).
// Run ONLY against a dev server whose D1 is an isolated test copy (YONGJU_ISOLATED_DB=1), never the working dev DB.
// It creates its own synthetic project through the existing POST /api/life and never edits other projects.
// Weekly rows go to weeks verified empty first. A before/after snapshot proves other rows were not changed.
// Failures (503) are injected in the browser; version conflicts are real (a second request bumps the version first).
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
assert.equal(process.env.YONGJU_ISOLATED_DB, "1", "Set YONGJU_ISOLATED_DB=1 only when the server uses an isolated test D1");
const snapshot = page => page.evaluate(async () => {
  const projects = (await (await fetch("/api/projects")).json()).items;
  const weeks = (await (await fetch("/api/weekly-concepts?history=1")).json()).items;
  return { projects: Object.fromEntries(projects.map(p => [p.id, [p.status, p.nextAction, p.plannedOn, p.version]])), weeks: Object.fromEntries(weeks.map(w => [w.weekStart, [w.title, w.version]])) };
});
const freeWeek = async (page, from) => page.evaluate(async start => {
  const taken = new Set((await (await fetch("/api/weekly-concepts?history=1")).json()).items.map(w => w.weekStart));
  let d = new Date(start + "T00:00:00Z");
  while (taken.has(d.toISOString().slice(0, 10))) d = new Date(d.getTime() + 7 * 864e5);
  return d.toISOString().slice(0, 10);
}, from);
const output = process.env.YONGJU_UI_EVIDENCE ?? ".sites-runtime/ui-evidence";
mkdirSync(output, { recursive: true });
const browser = await playwright.chromium.launch({ channel: "chrome", headless: true });
const requests = [];
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
const settle = page => page.waitForLoadState("networkidle");
const btn = (scope, name) => scope.getByRole("button", { name, exact: true });
const token = `합성-${Date.now()}`;
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const w = viewport.width;
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
    const errors = [];
    page.on("console", m => { if (m.type() === "error" && !/status of (4\d\d|5\d\d)/.test(m.text())) errors.push(m.text().slice(0, 160)); });
    await page.goto(`${base}/signin-with-chatgpt?return_to=/life`);
    await settle(page);

    // --- Project execution (site ledger) ---
    const before = await snapshot(page);
    const created = await page.evaluate(async t => { const r = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "project", title: t }) }); return (await r.json()).item; }, `[합성] ${token}-${w} 프로젝트`);
    await page.reload(); await settle(page);
    const original = (await page.evaluate(async id => (await (await fetch(`/api/projects/${id}`)).json()).item, created.id));
    const row = page.locator("#projects article").filter({ hasText: original.title }).first();
    const open = async () => { await row.locator("summary").filter({ hasText: "실행 상태 · Notion 반영" }).click(); await row.getByLabel("다음 행동").waitFor(); };
    await open();
    await row.getByText("Notion 미연결 · 사이트에만 저장").waitFor();
    const next = `${token}-${w} 다음 행동`;
    await row.getByLabel("다음 행동").fill(next);
    await row.getByLabel("실행 예정일", { exact: false }).fill("2026-10-20");
    await row.getByLabel("상태").selectOption("paused");
    await btn(row, "사이트에 저장").click();
    await row.getByRole("status").filter({ hasText: "사이트에 저장하고 다시 불러와 확인했습니다. Notion에는 보내지 않았습니다." }).waitFor();
    await row.getByText("사이트에 저장됨").waitFor();
    assert.equal(await row.getByText(/Notion.*(반영 확인|성공)/).count(), 0, "site save is not shown as Notion success");
    // Undo within 5 s restores the previous site values through the same PATCH contract.
    await btn(row, "되돌리기 · 5초").click();
    await row.getByRole("status").filter({ hasText: "되돌렸습니다" }).waitFor();
    assert.equal(await row.getByLabel("다음 행동").inputValue(), original.nextAction ?? "");
    // Save again, then reload: persisted and shown in the row summary.
    await row.getByLabel("다음 행동").fill(next);
    await row.getByLabel("실행 예정일", { exact: false }).fill("2026-10-20");
    await btn(row, "사이트에 저장").click();
    await row.getByText("사이트에 저장됨").waitFor();
    await page.reload(); await settle(page);
    await row.getByText(`다음 행동: ${next} · 실행 예정 2026-10-20`).waitFor();
    await open();
    assert.equal(await row.getByLabel("다음 행동").inputValue(), next);
    // Real version conflict: another request saves first; the stale panel keeps the user's input.
    await page.evaluate(async id => { const p = (await (await fetch(`/api/projects/${id}`)).json()).item; await fetch(`/api/projects/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedVersion: p.version, nextAction: p.nextAction + " (다른 탭)" }) }); }, original.id);
    await row.getByLabel("다음 행동").fill(`${next} 충돌 입력`);
    await btn(row, "사이트에 저장").click();
    await row.getByRole("alert").filter({ hasText: "다른 곳에서 먼저 바뀌었습니다" }).waitFor();
    assert.equal(await row.getByLabel("다음 행동").inputValue(), `${next} 충돌 입력`, "input kept on conflict");
    // Injected save failure keeps the input.
    await page.route(`**/api/projects/${original.id}`, route => route.request().method() === "PATCH" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"ok":false,"code":"storage_unavailable"}' }) : route.continue());
    await btn(row, "사이트에 저장").click();
    await row.getByRole("alert").filter({ hasText: "사이트에 저장하지 못했습니다" }).waitFor();
    assert.equal(await row.getByLabel("다음 행동").inputValue(), `${next} 충돌 입력`);
    await page.unroute(`**/api/projects/${original.id}`);
    await noOverflow(page);
    await page.screenshot({ path: `${output}/life-execution-live-${w}.png`, fullPage: true });

    // --- Weekly concept (site ledger) ---
    const week = await freeWeek(page, "2030-01-07"); // first week with no record, checked against existing rows
    await page.goto(`${base}/weekly?week=${week}`);
    await settle(page);
    assert.equal(await page.getByText("검토용 화면", { exact: false }).count(), 0, "review notice gone when the API is live");
    assert.equal(await page.getByText("현재 저장 API는 제목과 내용만 저장합니다", { exact: false }).count(), 0, "projects/retrospective supported");
    const title = `[합성] ${token} ${w}`;
    await page.getByLabel("제목").fill(title);
    await page.getByLabel("내용").fill("합성 주간 내용");
    const chip = page.getByRole("group", { name: "관련 프로젝트" }).getByRole("button", { name: `[합성] ${token}-${w} 프로젝트` });
    await chip.click();
    await page.locator("summary").filter({ hasText: "주간 회고" }).click();
    await page.getByLabel("주간 회고").fill("합성 회고");
    await btn(page, "사이트에 저장").click();
    await page.getByRole("status").filter({ hasText: "사이트에 저장했습니다. 새로고침해도 유지됩니다." }).waitFor();
    await page.reload(); await settle(page);
    await page.getByText(/· 버전 1/).waitFor();
    assert.equal(await page.getByLabel("제목").inputValue(), title, "persists after reload");
    assert.equal(await chip.getAttribute("aria-pressed"), "true", "related project persists");
    assert.equal(await page.getByLabel("주간 회고").inputValue(), "합성 회고", "retrospective persists");
    await page.getByLabel("내용").fill("합성 주간 내용 · 수정");
    await btn(page, "사이트에 저장").click();
    await page.getByText(/버전 2/).waitFor();
    // Real conflict on the weekly row.
    await page.evaluate(async ws => { const it = (await (await fetch(`/api/weekly-concepts?weekStart=${ws}`)).json()).item; await fetch("/api/weekly-concepts", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekStart: ws, title: it.title, body: it.body + " (다른 탭)", expectedVersion: it.version }) }); }, week);
    await page.getByLabel("내용").fill("충돌 입력 보존");
    await btn(page, "사이트에 저장").click();
    await page.getByRole("alert").filter({ hasText: "다른 곳에서 먼저 바뀌었습니다" }).waitFor();
    assert.equal(await page.getByLabel("내용").inputValue(), "충돌 입력 보존");
    // Injected failure keeps input.
    await page.route("**/api/weekly-concepts", route => route.request().method() === "PUT" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"ok":false,"code":"storage_unavailable"}' }) : route.continue());
    await btn(page, "사이트에 저장").click();
    await page.getByRole("alert").filter({ hasText: "저장하지 못했습니다" }).waitFor();
    assert.equal(await page.getByLabel("내용").inputValue(), "충돌 입력 보존");
    await page.unroute("**/api/weekly-concepts");
    // Next week → past list contains this week → open its detail.
    await page.getByRole("link", { name: "다음 주 ›" }).click(); await settle(page);
    const past = page.getByRole("link").filter({ hasText: title });
    await past.waitFor();
    await past.click(); await settle(page);
    await page.getByText(/· 버전 \d/).waitFor();
    assert.equal(await page.getByLabel("제목").inputValue(), title);
    await noOverflow(page);
    await page.screenshot({ path: `${output}/weekly-live-${w}.png`, fullPage: true });
    // Evidence: every row that existed before is unchanged; only the synthetic project and the chosen empty week were written.
    const after = await snapshot(page);
    for (const [id, value] of Object.entries(before.projects)) assert.deepEqual(after.projects[id], value, `project ${id} unchanged`);
    for (const [ws, value] of Object.entries(before.weeks)) assert.deepEqual(after.weeks[ws], value, `week ${ws} unchanged`);
    assert.ok(!(week in before.weeks), "weekly test week was empty before");
    console.log(`EVIDENCE ${w}px: ${Object.keys(before.projects).length} existing projects and ${Object.keys(before.weeks).length} existing weeks unchanged; wrote synthetic project ${created.id} and week ${week}.`);
    assert.deepEqual(errors, []);
    console.log(`PASS ${w}px: project save→re-read→undo→reload, real conflict, injected failure (input kept), Notion line separate; weekly write→reload→edit (v2)→real conflict→injected failure→past list→detail; no overflow.`);
    await context.close();
  }
  const api = [...new Set(requests.filter(r => new URL(r.url).pathname.startsWith("/api/")).map(r => `${r.method} ${new URL(r.url).pathname.replace(/\/api\/projects\/[^/]+/, "/api/projects/:id")}`))].sort();
  assert.ok(api.every(p => /\/api\/(projects|weekly-concepts|notion)/.test(p) || p === "POST /api/life"), `unexpected API: ${api}`);
  assert.ok(!api.some(p => /notion\/(outbox\/(preview|apply)|targets\/.*\/(pull|verify))|notion-pending/.test(p)), `Notion send/read calls: ${api}`);
  const external = [...new Set(requests.map(r => new URL(r.url).hostname))].filter(h => !["localhost", "127.0.0.1"].includes(h));
  assert.ok(external.every(h => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(h)), `external: ${external}`);
  console.log(`PASS request audit: ${api.join(", ")}; external: ${external.join(", ")}.`);
} finally { await browser.close(); }
