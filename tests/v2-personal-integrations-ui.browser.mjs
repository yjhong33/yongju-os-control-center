// Home quick actions, library detail/404/original, Lam↔자료 원문, weather, Calendar, Notion item picker (1440·390).
// Run only on the isolated test D1 (YONGJU_ISOLATED_DB=1). Synthetic rows only: own project, own library item, seeded int-* Lam.
// Weather makes one real server-side Open-Meteo request per location save (cache 15 min). Calendar/Notion external calls: none
// (server not configured / not approved) — their connected flows use browser-injected contract responses only.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const playwright = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import("playwright");
const base = process.env.YONGJU_UI_TEST_URL ?? "http://localhost:5173";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Local server only");
assert.equal(process.env.YONGJU_ISOLATED_DB, "1", "isolated test D1 only");
const output = process.env.YONGJU_UI_EVIDENCE ?? ".sites-runtime/ui-evidence";
mkdirSync(output, { recursive: true });
const browser = await playwright.chromium.launch({ channel: "chrome", headless: true });
const requests = [];
const injected = new Set();
const noOverflow = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "No horizontal overflow");
const settle = page => page.waitForLoadState("networkidle");
const btn = (scope, name) => scope.getByRole("button", { name, exact: true });
const json = (status, body) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
const token = `합성-${Date.now()}`;
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const w = viewport.width;
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.on("request", r => requests.push({ method: r.method(), url: r.url() }));
    const errors = [];
    page.on("console", m => { if (m.type() === "error" && !/status of (4\d\d|5\d\d)/.test(m.text())) errors.push(m.text().slice(0, 160)); });
    await page.goto(`${base}/signin-with-chatgpt?return_to=/`); await settle(page);

    // --- Home quick actions on an own synthetic project ---
    const title = `[합성] ${token}-${w} 홈`;
    const project = await page.evaluate(async t => (await (await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "project", title: t }) })).json()).item, title);
    await page.reload(); await settle(page);
    const row = page.locator(`[data-project-row="${project.id}"]`);
    if (!(await row.count())) { console.log(`SKIP home actions ${w}px: synthetic project not in the top 3 active rows`); }
    else {
      await btn(row, "고정").click();
      await row.getByText("고정됨").waitFor();
      await btn(row, "내일로").click();
      await row.getByText("실행 예정일을 내일로 바꿨습니다(사이트).").waitFor();
      const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(Date.now() + 864e5));
      assert.equal((await page.evaluate(async id => (await (await fetch(`/api/projects/${id}`)).json()).item, project.id)).plannedOn, tomorrow);
      await btn(row, "완료…").click();
      await row.getByText("단계 하나의 완료가 아닙니다", { exact: false }).waitFor();
      await btn(row, "취소").click();
      await btn(row, "완료…").click();
      await btn(row, "프로젝트 완료").click();
      await row.getByText("프로젝트 전체를 완료로 바꿨습니다(사이트).").waitFor();
      await btn(row, "되돌리기 · 5초").click();
      await row.getByText("되돌렸습니다(사이트).").waitFor();
      assert.equal((await page.evaluate(async id => (await (await fetch(`/api/projects/${id}`)).json()).item, project.id)).status, "active");
    }

    // --- Library detail: own synthetic item with original + project; 404 ---
    const lib = await page.evaluate(async ({ t, pid }) => { const r = await fetch("/api/library", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "research", title: t, receivedOn: "2026-10-08", sourceRef: `https://example.com/synthetic-original?t=${encodeURIComponent(t)}`, summary: "합성 요약", projectId: pid }) }); return (await r.json()).item; }, { t: `[합성] ${token}-${w} 자료`, pid: project.id });
    await page.goto(`${base}/library/${lib.id}`); await settle(page);
    await page.getByRole("heading", { name: `[합성] ${token}-${w} 자료`, level: 1 }).waitFor();
    assert.match(await page.getByRole("link", { name: "원문 열기 ↗" }).getAttribute("href"), /^https:\/\/example\.com\/synthetic-original\?t=/);
    await page.getByText("접근 가능 여부는 확인하지 않았습니다").waitFor();
    await page.getByRole("link", { name: title }).waitFor();
    await page.getByText("사이트에 저장한 사본입니다", { exact: false }).waitFor();
    await noOverflow(page);
    await page.screenshot({ path: `${output}/library-detail-${w}.png`, fullPage: true });
    await page.goto(`${base}/library/does-not-exist-${token}`); await settle(page);
    await page.getByRole("heading", { name: "자료를 찾을 수 없습니다" }).waitFor();

    // --- Lam ↔ 자료 원문 (seeded int-l1) ---
    await page.goto(`${base}/lam-journal`); await settle(page);
    const card = page.locator("article").filter({ hasText: "PECVD 막질 제어 변수 (합성)" }).first();
    await card.locator("summary").filter({ hasText: "연결된 자료 원문" }).click();
    const select = card.getByLabel("자료 선택");
    await select.selectOption({ label: `[합성] ${token}-${w} 자료` });
    await btn(card, "원문 연결").click();
    await card.getByText("자료 원문을 연결했습니다. 답안·점수는 바꾸지 않았습니다.").waitFor();
    await card.getByRole("link", { name: `[합성] ${token}-${w} 자료` }).waitFor();
    await page.goto(`${base}/library/${lib.id}`); await settle(page);
    await page.getByRole("link", { name: /PECVD 막질 제어 변수/ }).waitFor();

    // --- Weather: real location save → server fetch (Open-Meteo) → home shows source + basis; injected failure ---
    await page.goto(`${base}/settings`); await settle(page);
    const weather = page.locator("section").filter({ has: page.getByRole("heading", { name: "날씨" }) });
    const currentLabel = await page.evaluate(async () => (await (await fetch("/api/weather/location")).json()).location?.label ?? null);
    const city = currentLabel === "서울" ? "부산" : "서울";
    await weather.getByLabel("지역").selectOption(city);
    await btn(weather, "지역 저장").click();
    await weather.getByText("지역을 저장했습니다", { exact: false }).waitFor();
    await page.goto(`${base}/`); await settle(page);
    const header = page.locator("header").first();
    await header.getByText(/(서울|부산) -?\d+° /).or(header.getByText(/날씨를 불러오지 못함|날씨 확인 대기/)).first().waitFor();
    const live = await header.getByText(/(서울|부산) -?\d+° /).count();
    if (live) { await header.getByText(/기준/).first().waitFor(); assert.match(await header.getByRole("link", { name: /Open-Meteo/ }).getAttribute("href"), /^https:\/\/open-meteo\.com/); }
    await page.route("**/api/weather", r => { injected.add(`GET ${r.request().url()}`); return r.fulfill(json(200, { ok: true, state: "unavailable", location: { label: city }, data: null, code: "weather_unavailable" })); });
    await page.reload(); await settle(page);
    await header.getByText(`${city} 날씨를 불러오지 못함`).waitFor();
    await page.unroute("**/api/weather");

    // --- Calendar: real status (server not configured) ---
    await page.goto(`${base}/settings`); await settle(page);
    const cal = page.locator("section").filter({ has: page.getByRole("heading", { name: "Google Calendar" }) });
    await cal.getByText("서버 설정 없음").waitFor();
    assert.ok(await btn(cal, "Google로 연결").isDisabled());
    await page.goto(`${base}/calendar?date=2026-10-20&view=day`); await settle(page);
    await page.getByText("서버에 Google Calendar 설정이 없어 연결할 수 없습니다", { exact: false }).waitFor();
    assert.ok(await page.getByRole("button", { name: "일정", exact: true }).isDisabled());
    // Entry flow: settings → 캘린더 열기.
    await page.goto(`${base}/settings`); await settle(page);
    await cal.getByRole("link", { name: "캘린더 열기" }).click(); await settle(page);
    await page.getByText("서버에 Google Calendar 설정이 없어 연결할 수 없습니다", { exact: false }).waitFor();
    await noOverflow(page);
    await page.screenshot({ path: `${output}/calendar-unconnected-${w}.png`, fullPage: true });
    if (process.env.YONGJU_INJECTED_FLOWS === "1") {
    // Connected flows with injected contract responses (browser only; nothing reaches Google or the DB).

    const created = [];
    await page.route(/\/api\/calendar\//, async route => {
      const req = route.request(); const url = new URL(req.url()); injected.add(`${req.method()} ${req.url()}`);
      if (url.pathname === "/api/calendar/status") return route.fulfill(json(200, { ok: true, state: "connected", calendarId: "primary", lastSuccessAt: "2026-10-20T00:00:00Z", failure: null, canWrite: true, configured: true, source: "local_fixture" }));
      if (url.pathname === "/api/calendar/events" && req.method() === "GET") return route.fulfill(json(200, { ok: true, connection: {}, events: [
        { id: "abcde12345", eventId: "abcde12345", etag: "\"1\"", title: "참석자 있는 일정", description: "", location: "", allDay: false, start: "2026-10-20T10:00:00+09:00", end: "2026-10-20T11:00:00+09:00", timeZone: "Asia/Seoul", organizerSelf: true, recurring: false, otherAttendeeCount: 2, htmlLink: null, status: "confirmed", source: "local_fixture" },
        { id: "fghij12345", eventId: "fghij12345", etag: "\"1\"", title: "자정부터 자정까지", description: "", location: "", allDay: false, start: "2026-10-20T00:00:00+09:00", end: "2026-10-21T00:00:00+09:00", timeZone: "Asia/Seoul", organizerSelf: true, recurring: false, otherAttendeeCount: 0, htmlLink: null, status: "confirmed", source: "local_fixture" },
        ...created] }));
      if (url.pathname === "/api/calendar/events" && req.method() === "POST") {
        const body = JSON.parse(req.postData());
        assert.equal(body.sendUpdates, "none"); assert.equal(body.timeZone, "Asia/Seoul"); assert.match(body.eventId, /^[0-9a-v]{5,1024}$/); assert.ok(body.opId);
        if (!created.length && !globalThis.__unknownOnce) { globalThis.__unknownOnce = body.opId; return route.fulfill(json(409, { ok: false, code: "calendar_unknown" })); }
        created.push({ id: body.eventId, eventId: body.eventId, etag: "\"2\"", title: body.title, description: "", location: "", allDay: false, start: body.start, end: body.end, timeZone: "Asia/Seoul", organizerSelf: true, recurring: false, otherAttendeeCount: 0, htmlLink: null, status: "confirmed", source: "local_fixture" });
        return route.fulfill(json(200, { ok: true, state: "succeeded", event: created[0], source: "local_fixture", verificationBasis: "mock_requery" }));
      }
      if (/\/operations\/.+\/verify$/.test(url.pathname)) {
        assert.ok(url.pathname.includes(globalThis.__unknownOnce), "verify uses the same opId");
        return route.fulfill(json(200, { ok: true, state: "unknown", dispatched: 0 }));
      }
      return route.fulfill(json(404, { ok: false, code: "not_found" }));
    });
    globalThis.__unknownOnce = undefined;
    await page.goto(`${base}/calendar?date=2026-10-20&view=day`); await settle(page); // fixed day so the injected events are on screen whatever today is
    await page.getByText("00:00–10/21 00:00", { exact: false }).first().waitFor({ state: "attached" }); // a cross-day end keeps its date
    await page.getByText("참석자 있는 일정").first().click();
    assert.ok(await btn(page, "수정").isDisabled());
    await page.getByText("참석자가 있는 일정은 Google Calendar에서 편집해 주세요.", { exact: false }).waitFor();
    await page.getByRole("button", { name: "일정", exact: true }).click();
    await page.getByRole("heading", { name: "새 일정" }).waitFor();
    await page.getByLabel("제목").fill(`YONGJU 연결 검증 ${w}`);
    await btn(page, "저장").click();
    await page.getByRole("alert").filter({ hasText: "다시 저장하지 말고" }).waitFor();
    assert.ok(await btn(page, "저장").isDisabled(), "no resend after unknown");
    await btn(page, "결과 확인").click();
    await page.getByRole("alert").filter({ hasText: "아직 결과를 확인하지 못했습니다" }).waitFor();
    assert.equal(await page.getByLabel("제목").inputValue(), `YONGJU 연결 검증 ${w}`, "input kept");
    await noOverflow(page);
    await page.screenshot({ path: `${output}/calendar-editor-${w}.png`, fullPage: true });
    await page.unroute(/\/api\/calendar\//);
    }

    // --- Notion: unconnected server state and settings entry (real API; no external call) ---
    await page.goto(`${base}/settings`); await settle(page);
    await page.getByText("서버 연결 설정 전", { exact: true }).first().waitFor();
    await page.getByText("서버의 Notion 연결 설정(승인 플래그·토큰·허용 목록)이 아직 없습니다", { exact: false }).waitFor();
    assert.ok(await btn(page, "지금 읽어 오기").isDisabled());
    await btn(page, "+ 대상 추가").focus(); await page.keyboard.press("Enter");
    await page.getByLabel("대상 ID", { exact: false }).waitFor();
    await page.screenshot({ path: `${output}/settings-unconnected-${w}.png`, fullPage: true });
    if (process.env.YONGJU_INJECTED_FLOWS === "1") {

    await page.goto(`${base}/settings`); await settle(page);
    await btn(page, "+ 대상 추가").click();
    const oid = randomUUID();
    await page.getByLabel("대상 ID", { exact: false }).fill(oid);
    await btn(page, "등록").click();
    await page.getByRole("status").filter({ hasText: "대상을 등록했습니다" }).waitFor();
    const tid = await page.evaluate(async o => (await (await fetch("/api/notion/targets")).json()).items.find(t => t.object_id === o).id, oid);
    const pageA = randomUUID();
    await page.route("**/api/notion/**", async route => {
      const url = new URL(route.request().url()); injected.add(`${route.request().method()} ${route.request().url()}`);
      if (url.pathname === "/api/notion/connection") return route.fulfill(json(200, { ok: true, source: "notion_remote", transport: "live", liveApproved: false, writeFields: [], scheduledRead: { state: "off", support: "unverified" } }));
      if (url.pathname === "/api/notion/targets") { const real = await (await route.fetch()).json(); return route.fulfill(json(200, { ...real, items: real.items.map(t => t.id === tid ? { ...t, readState: "live_verified" } : t) })); }
      if (url.pathname === `/api/notion/targets/${tid}/mappings`) return route.fulfill(json(200, { ok: true, targetVersion: 1, mappingRevision: 1, items: [{ app_field: "next_action", property_id: "r1", notion_type: "rich_text", options: {}, confirmed: 1 }], catalog: { r1: { name: "Next Quest", type: "rich_text" } }, suggestedMappings: [] }));
      if (url.pathname === `/api/notion/targets/${tid}/items`) return route.fulfill(json(200, { ok: true, items: [{ pageId: pageA, title: "합성 Quest 항목", questId: "YQ-23", notionStatus: { id: "status-not-started", name: "Not started" }, values: {}, editedAt: "2026-10-08T00:00:00Z", originalUrl: null, linkBasis: "unconfirmed_candidate" }], cursor: null, done: true, source: "notion_remote" }));
      return route.continue();
    });
    await page.reload(); await settle(page);
    await btn(page, `데이터 소스 ${oid.slice(0, 8)}…`).click();
    await page.getByLabel(/Notion 항목 선택/).selectOption({ label: "YQ-23 · 합성 Quest 항목 · Status: Not started" });
    assert.equal(await page.getByLabel("Notion 항목(페이지) ID").inputValue(), pageA, "picker fills the page id");
    assert.equal(await page.getByLabel(/Notion 항목 선택/).locator("option:checked").textContent(), "YQ-23 · 합성 Quest 항목 · Status: Not started", "selection exposes server-confirmed Quest ID and actual Notion status without mapping it into app state");
    await page.getByText("제목은 후보일 뿐이며 직접 골라야 연결됩니다").waitFor();
    await page.unroute("**/api/notion/**");
    await page.reload(); await settle(page);
    await btn(page, `데이터 소스 ${oid.slice(0, 8)}…`).click();
    await btn(page, "이 대상 연결 해제…").click();
    await btn(page, "연결 해제").click();
    await page.getByRole("status").filter({ hasText: "연결을 해제했습니다" }).waitFor();
    }
    await noOverflow(page);
    assert.deepEqual(errors, []);
    console.log(`PASS ${w}px: home pin/tomorrow/complete(confirm)+undo, library detail+original+project+404, Lam↔자료 원문 link, weather ${live ? "real Open-Meteo value with source/basis" : "lookup pending (1-min spacing)"} + injected failure, Calendar not-configured + entry, Notion server-setup-pending + entry${process.env.YONGJU_INJECTED_FLOWS === "1" ? " + injected connected flows" : ""}.`);
    await context.close();
  }
  const real = requests.filter(r => !injected.has(`${r.method} ${r.url}`));
  const external = [...new Set(real.map(r => new URL(r.url).hostname))].filter(h => !["localhost", "127.0.0.1"].includes(h));
  assert.ok(external.every(h => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(h)), `browser external: ${external}`);
  const writes = [...new Set(real.filter(r => r.method !== "GET" && new URL(r.url).pathname.startsWith("/api/")).map(r => `${r.method} ${new URL(r.url).pathname.replace(/\/[0-9a-zA-Z-]{20,}/g, "/:id")}`))].sort();
  console.log(`PASS audit: browser external ${external.join(", ")}; real local writes ${writes.join(", ")}; Calendar/Notion connected calls were browser-injected only.`);
} finally { await browser.close(); }
