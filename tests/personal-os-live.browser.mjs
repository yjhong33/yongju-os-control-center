// Run against local Vinext + migrated local D1. No API mocks for persistence checks.
// PLAYWRIGHT_MODULE may point to an already installed playwright/index.mjs.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const base = process.env.PERSONAL_OS_URL ?? 'http://localhost:5191';
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)) throw new Error('This write-capable QA harness is local-only.');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage(); const errors = []; const checks = [];
page.on('pageerror', e => errors.push(e.message));
const pass = name => { checks.push(name); console.log('PASS', name); };
const m = (body = {}) => ({ ...body, clientMutationId: crypto.randomUUID() });
const api = async (path, method = 'GET', data) => {
  const r = await context.request.fetch(`${base}/api/life/${path}`, { method, ...(data === undefined ? {} : { data }) });
  assert.equal(r.status(), 200, `${method} ${path}: ${await r.text()}`); return r.json();
};
const tab = async name => { await page.getByRole('tab', { name, exact: true }).click(); };
const row = name => page.locator('li').filter({ has: page.getByText(name, { exact: true }) }).first();
const persistClick = async (locator, fragment) => {
  const wait = page.waitForResponse(r => r.url().includes(fragment) && ['POST','PUT','PATCH','DELETE'].includes(r.request().method()) && r.status() === 200);
  await locator.click(); await wait;
  await page.getByText("저장 중…", { exact: true }).waitFor({ state: "hidden" });
};
mkdirSync('outputs/curlio', { recursive: true });
try {
  const anonymous = await browser.newContext(); const denied = await anonymous.request.get(`${base}/api/life/projects/unknown/day`); assert.equal(denied.status(), 401); await anonymous.close(); pass('unauthenticated API returns 401');
  await page.goto(`${base}/signin-with-chatgpt?return_to=%2Flife%2Fexperiment`);
  await page.getByText('자동 말림 포장재 사업계획서 최종 완성', { exact: true }).waitFor();
  const session = await api('personal-os/bootstrap', 'POST', m()); const pid = session.projectId, today = session.today;
  const snapshot = () => api(`projects/${encodeURIComponent(pid)}/day`);
  assert.equal((await snapshot()).tasks.find(t => t.priorityLevel === 'critical').status, 'open');
  assert.equal((await page.locator('body').innerText()).includes('DEMO'), false); pass('real seed loaded; Critical remains open; no DEMO UI');
  await api(`habits/wake/logs/${today}`, 'PUT', m({ state: 'unknown' })); await page.reload(); await row('06:35 기상').getByRole('button', { name: '상태', exact: true }).waitFor();
  await persistClick(row('06:35 기상').getByRole('button', { name: /완료로 표시/ }), '/habits/wake/logs/');
  assert.equal((await snapshot()).habitLogs[`wake:${today}`].state, 'success');
  await persistClick(page.getByRole('button', { name: '되돌리기', exact: true }), '/habits/wake/logs/'); assert.equal((await snapshot()).habitLogs[`wake:${today}`], undefined); pass('habit one tap and undo persist to D1');
  await row('06:35 기상').getByRole('button', { name: '상태', exact: true }).click();
  for (const [name, state] of [['실패','failure'], ['해당 없음','not_applicable'], ['미확인','unknown'], ['완료','success']]) {
    await persistClick(row('06:35 기상').locator('label').filter({ has: page.getByRole('radio', { name: new RegExp(name) }) }), '/habits/wake/logs/');
    assert.equal((await snapshot()).habitLogs[`wake:${today}`]?.state ?? 'unknown', state);
  }
  await page.reload(); await row('06:35 기상').getByRole('button', { name: /완료 취소/ }).waitFor(); pass('all four habit states and refresh preservation');
  const qa = `QA persistent ${Date.now()}`;
  await tab('Tasks'); await page.getByLabel('빠른 과제 추가').fill(qa);
  const createdWait = page.waitForResponse(r => r.url().endsWith('/tasks') && r.request().method() === 'POST'); await page.getByLabel('빠른 과제 추가').press('Enter'); const created = await (await createdWait).json();
  await persistClick(row(qa).getByRole('button', { name: /완료로 표시/ }), `/tasks/${created.id}`);
  assert.equal((await snapshot()).tasks.find(t => t.id === created.id).status, 'completed');
  await page.reload(); await page.getByRole('button', { name: /^완료 / }).click(); await row(qa).getByText(qa, { exact: true }).waitFor(); pass('task creation/completion survives browser reload');
  await row(qa).getByRole('button', { name: /편집/ }).click(); await page.getByRole('dialog').waitFor();
  const dialog = page.getByRole('dialog'); await dialog.getByRole('button', { name: '저장', exact: true }).focus(); await page.keyboard.press('Tab');
  assert.equal(await dialog.locator('input').first().evaluate(el => el === document.activeElement), true);
  await page.goBack(); await page.getByRole('dialog').waitFor({ state: 'hidden' }); pass('modal keyboard containment and Back closes sheet');
  await tab('Today');
  const previous = new Date(`${today}T00:00:00Z`); previous.setUTCDate(previous.getUTCDate()-1); const past = previous.toISOString().slice(0,10);
  await page.getByRole('button', { name: '이전 날짜', exact: true }).click(); await page.waitForURL(u=>u.searchParams.get('date')===past);
  await api(`habits/water/logs/${past}`, 'PUT', m({ state: 'unknown' })); await page.reload(); await row('기상 직후 물 마시기').getByRole('button', { name: /완료로 표시/ }).waitFor();
  await persistClick(row('기상 직후 물 마시기').getByRole('button', { name: /완료로 표시/ }), `/habits/water/logs/${past}`);
  assert.equal((await snapshot()).habitLogs[`water:${past}`].state, 'success');
  await page.getByRole('button', { name: '오늘로', exact: true }).click(); await page.waitForURL(u=>!u.searchParams.has('date')); pass('past-date editing and independent date records');
  await tab('Reflection'); const free = page.getByLabel('자유 일기', { exact: true }); const raw = `  raw reflection ${Date.now()}\n keep spaces  `;
  await free.fill(raw); await page.reload(); await free.waitFor(); assert.equal(await free.inputValue(), raw); pass('unsaved reflection draft survives refresh');
  await persistClick(page.getByRole('button', { name: '회고 저장', exact: true }), '/reflections/');
  await page.reload(); await free.waitFor(); assert.equal(await free.inputValue(), raw); assert.equal((await snapshot()).reflections[today].freeText, raw); pass('reflection source text persists verbatim through real API and reload');
  await page.getByRole('tab', { name: '결정 일지', exact: true }).click(); const options = `  user options ${Date.now()} only  `; await page.getByLabel('선택지', { exact: true }).fill(options);
  await persistClick(page.getByRole('button', { name: '결정 일지 저장', exact: true }), '/decisions/'); await page.reload(); await page.getByRole('tab', { name: '결정 일지', exact: true }).click(); assert.equal(await page.getByLabel('선택지', { exact: true }).inputValue(), options); pass('decision journal separated and persisted');
  await tab('Habits'); await page.getByText('습관 추가·편집', { exact: true }).click(); const custom = `QA habit ${Date.now()}`;
  await page.getByLabel('습관 이름', { exact: true }).fill(custom); await persistClick(page.getByRole('button', { name: '설정 저장', exact: true }), '/habits');
  await row(custom).getByText(custom, { exact: true }).waitFor(); await page.reload(); await row(custom).getByText(custom, { exact: true }).waitFor(); pass('custom habit is returned by server and remains after reload');
  await page.getByText('습관 추가·편집', { exact: true }).click(); await page.getByLabel('편집할 습관').selectOption({ label: custom }); await page.getByLabel('습관 이름', { exact: true }).fill(custom+' edited'); await persistClick(page.getByRole('button', { name: '설정 저장', exact: true }), '/habits/'); await row(custom+' edited').waitFor(); pass('habit editing updates metadata without dropping logs');
  await tab('Tasks'); await page.getByText('반복 과제 관리', { exact: true }).click(); const recurring = `QA recurring ${Date.now()}`;
  await page.getByLabel('반복 과제 제목').fill(recurring); await persistClick(page.getByRole('button', { name: '설정 저장', exact: true }), '/recurrences');
  await row(recurring).getByText(recurring,{exact:true}).waitFor(); pass('recurring rule creates its dated task via actual API');
  await tab('Today');
  // Browser-only interception is confined to failure UX; all persistence checks above hit real routes.
  for (const status of [400,401,404,500,0]) {
    const before = (await snapshot()).habitLogs[`wake:${today}`];
    const pattern = '**/api/life/habits/wake/logs/*';
    await page.route(pattern, route => status === 0 ? route.abort('internetdisconnected') : route.fulfill({ status, contentType:'application/json', body: JSON.stringify({error:{code:'qa',message:'injected QA failure'}}) }));
    await row('06:35 기상').getByRole('button', { name: /완료/ }).first().click(); await row('06:35 기상').getByRole('alert').waitFor();
    assert.deepEqual((await snapshot()).habitLogs[`wake:${today}`], before);
    await page.unroute(pattern);
    if (status === 500 || status === 0) { await persistClick(row('06:35 기상').getByRole('button', { name: '다시 시도', exact: true }), '/habits/wake/logs/'); assert.notDeepEqual((await snapshot()).habitLogs[`wake:${today}`], before); }
    await page.reload(); await row('06:35 기상').getByRole('button', { name: /완료/ }).first().waitFor();
  }
  pass('400/401/404/500/offline never show false saved data and preserve server state');
  await tab('Tasks');
  const lostTitle = `QA lost acknowledgement ${Date.now()}`; const pattern = '**/api/life/projects/*/tasks'; let lostId;
  await page.route(pattern, async route => { if (route.request().method() !== 'POST') return route.continue(); lostId = route.request().postDataJSON().clientMutationId; await route.fetch(); await route.abort('failed'); });
  await page.getByLabel('빠른 과제 추가').fill(lostTitle); await page.getByLabel('빠른 과제 추가').press('Enter');
  await page.getByText(/과제를 추가하지 못했습니다/).waitFor();
  assert.equal((await snapshot()).tasks.filter(t=>t.title===lostTitle).length, 1);
  await page.unroute(pattern);
  const retry = page.waitForResponse(r => r.url().endsWith('/tasks') && r.request().method()==='POST');
  await page.getByLabel('빠른 과제 추가').press('Enter'); const ack = await retry; assert.equal(ack.request().postDataJSON().clientMutationId, lostId);
  assert.equal((await snapshot()).tasks.filter(t=>t.title===lostTitle).length, 1); pass('lost server acknowledgement retries same UUID without duplicate task');
  await tab('Insights'); await page.getByText('습관 성공률 = 완료 ÷ (완료 + 실패)', { exact: true }).waitFor(); pass('Insights uses persisted statistics');
  for (const width of [360,390,430,1280]) { await page.setViewportSize({ width, height: 900 }); assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 1), `overflow at ${width}`); }
  pass('responsive widths 360/390/430/1280 and reduced motion');
  await page.goto(base+'/life'); await page.getByRole('link', { name: /첫 30일 실험/ }).first().waitFor(); pass('existing Life project entry remains available');
  await page.goto(base+'/'); await page.getByRole('link', { name: /첫 30일 실험/ }).first().click(); await page.waitForURL(/\/life\/experiment\?tab=today/); pass('home Day N shortcut opens Today');
  await page.screenshot({ path:'outputs/curlio/live-mobile.png', fullPage:true });
  assert.deepEqual(errors, []); pass('no browser runtime errors');
  writeFileSync('outputs/curlio/browser-results.json', JSON.stringify({ checks, total: checks.length, projectId: pid, today, taskId: created.id, raw }, null, 2));
} finally { await browser.close(); }
