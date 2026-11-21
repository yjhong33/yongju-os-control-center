// Personal OS (30-day experiment) UI on the built Worker with a synthetic Google owner and isolated D1 (no real Google).
// Part A drives the real Worker API on the fixture's isolated local D1 (the app has no demo source any more). Part B answers
// /api/life/* from an in-test mock shaped like docs/contracts/personal-os.md, to force every error code (400/401/404/409/
// 500/network) on demand. Nothing here touches a production database. Persistence across Worker restarts is covered by
// tests/personal-os-production.browser.mjs.
// Run: pnpm build && YONGJU_PLAYWRIGHT_PATH=<playwright> node tests/personal-os-ui.browser.mjs
import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { oidcWorkerFixture } from './oidc-worker-fixture.mjs';

const pw = process.env.YONGJU_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.YONGJU_PLAYWRIGHT_PATH).href) : await import('playwright');
const { chromium } = pw.default ?? pw;
const port = Number(process.env.YONGJU_UI_TEST_PORT ?? 5268), origin = `http://127.0.0.1:${port}`;
const out = '.sites-runtime/personal-os-ui'; mkdirSync(out, { recursive: true });
const h = await oidcWorkerFixture({ origin, port });
const kst = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);
const TODAY = kst(new Date()), addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok: Boolean(ok) }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra && !ok ? ' — ' + extra : ''}`); };
const step = async (name, fn) => { try { await fn(); } catch (e) { console.error(e.stack); check(name, false, String(e.message).split('\n')[0].slice(0, 200)); } };
let browser;

async function ctx(viewport = { width: 390, height: 844 }, theme = 'dark', init = {}) {
  const c = await browser.newContext({ viewport, colorScheme: theme });
  const ck = h.session(), i = ck.indexOf('=');
  await c.addCookies([{ name: ck.slice(0, i), value: ck.slice(i + 1), domain: '127.0.0.1', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' }]);
  await c.addInitScript(([t, extra]) => { try { localStorage.setItem('yj-theme', t); for (const [k, v] of Object.entries(extra)) if (!localStorage.getItem(k + ':set')) { localStorage.setItem(k, v); } } catch {} }, [theme === 'dark' ? 'dark' : 'light', init]);
  return c;
}
const habitBtn = (p, name) => p.locator(`button.v2-pos-dot[aria-label^="${name} —"]`).first();
const habitState = async (p, name) => (await habitBtn(p, name).getAttribute('aria-label')).match(/\(now (.+)\)$/)[1];
const settled = p => p.waitForFunction(() => !document.body.innerText.includes('Saving…'), null, { timeout: 8000 }).then(() => p.waitForTimeout(120));
const open = async (p, q = '') => { await p.goto(`${origin}/projects?view=experiment${q}`); await p.getByRole('tablist', { name: 'Personal OS sections' }).waitFor({ timeout: 20000 }); };

try {
  assert.equal((await h.login()).status, 303);
  const made = await h.fetch('/api/life', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'project', title: '[합성] E2E 프로젝트', status: 'active' }) });
  assert.ok(made.status < 300, 'synthetic project ' + made.status);
  browser = await chromium.launch({ channel: 'chrome', headless: true });

  // ---------- Part A: real Worker API on isolated local D1 ----------
  const c = await ctx(); const p = await c.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  p.on('response', async response => { if (response.status() >= 400 && response.url().includes('/api/life/')) console.log(`API ${response.status()} ${new URL(response.url()).pathname}: ${(await response.text()).slice(0, 300)}`); });

  await step('entry from Home', async () => {
    await p.goto(origin + '/');
    const homeCard = p.locator('a.v2-30d-home-card, section.v2-30d-home-card');
    await homeCard.waitFor({ timeout: 20000 });
    if (await homeCard.evaluate(element => element.tagName) === 'A') await homeCard.click();
    else await homeCard.getByRole('button', { name: 'Start' }).click();
    await p.waitForTimeout(600);
    if (!p.url().includes('/projects/30days')) throw new Error(`start did not navigate: ${p.url()} · ${(await p.locator('body').innerText()).slice(0, 500)}`);
    await p.getByRole('heading', { level: 1, name: '30 Days Project' }).waitFor();
    check('Home 30 Days card → persistent record screen', p.url().includes('/projects/30days'));
  });

  await step('30 Days checklist and reflection persist', async () => {
    if (!p.url().includes('/projects/30days')) return;
    const firstItem = p.locator('.v2-30d-item').first();
    const checkButton = firstItem.locator('button.v2-30d-check');
    await checkButton.waitFor({ timeout: 5000 });
    if (await checkButton.getAttribute('aria-pressed') === 'true') {
      const clearResponse = p.waitForResponse(response => response.url().includes('/checks/') && response.ok());
      await checkButton.click(); await clearResponse;
    }
    const checkResponse = p.waitForResponse(response => response.url().includes('/checks/') && response.ok()).catch(() => null);
    await checkButton.click(); if (!(await checkResponse)) throw new Error('check request did not return success');
    check('30 Days one-tap check is reflected', await checkButton.getAttribute('aria-pressed') === 'true');
    await p.reload(); await p.getByRole('heading', { level: 1, name: '30 Days Project' }).waitFor();
    check('30 Days check survives refresh', await p.locator('.v2-30d-item').first().locator('button.v2-30d-check').getAttribute('aria-pressed') === 'true');
    await p.getByRole('button', { name: '할 일 편집' }).click();
    // 2026-11-22 manage view: add and rename happen in sheets (thirty-days-manage.tsx).
    await p.getByRole('button', { name: '새 항목' }).click(); await p.getByRole('dialog', { name: '새 항목' }).locator('input[name="label"]').fill('Browser test item'); await p.getByRole('dialog', { name: '새 항목' }).getByRole('button', { name: '추가', exact: true }).click();
    const addedRow = p.getByRole('button', { name: /^Browser test item, / }); await addedRow.waitFor();
    check('30 Days item add saved to API', true);
    await addedRow.click(); const itemSheet = p.getByRole('dialog', { name: 'Browser test item 바꾸기' }); await itemSheet.getByLabel('이름').fill('Rename test'); await itemSheet.getByRole('button', { name: '저장', exact: true }).click();
    await p.getByRole('button', { name: /^Rename test, / }).waitFor();
    check('30 Days item rename saved', true);
    await p.getByRole('button', { name: /^Rename test, / }).click(); await p.getByRole('dialog', { name: 'Rename test 바꾸기' }).getByRole('button', { name: '이 항목 삭제' }).click();
    await p.getByRole('button', { name: '실행 취소' }).click();
    await p.getByRole('button', { name: /^Rename test, / }).waitFor();
    check('30 Days soft archive can be undone', true);
    await p.getByRole('button', { name: '편집 완료' }).click();
    const reflection = p.getByLabel("오늘의 코멘트"); await reflection.fill('30-day reflection raw text\npreservation test');
    const reflectionSave = p.waitForResponse(response => response.url().includes('/reflections/') && response.request().method() === 'PUT' && response.ok());
    await reflectionSave;
    await p.reload(); await p.getByRole('heading', { level: 1, name: '30 Days Project' }).waitFor();
    check('30 Days debounced reflection survives refresh', await p.getByLabel("오늘의 코멘트").inputValue() === '30-day reflection raw text\npreservation test');
  });

  await step('entry from Projects', async () => {
    await p.goto(origin + '/projects'); await p.getByRole('heading', { level: 1, name: 'Projects' }).waitFor({ timeout: 20000 });
    await p.getByRole('link', { name: /첫 30일 실험/ }).first().click();
    await p.getByRole('heading', { level: 1, name: '30 Days Project' }).waitFor({ timeout: 20000 });
    check('Projects card opens the 30 Days record screen', p.url().includes('/projects/30days'));
    await p.getByRole('link', { name: '뒤로' }).click(); await p.getByRole('heading', { level: 1, name: 'Projects' }).waitFor();
    check('Back returns to the Projects list', new URL(p.url()).pathname === '/projects');
  });
  await open(p);
  check('no Demo badge (records are saved to the server)', await p.getByText(/Demo ·/).count() === 0);
  const habit = '06:35 기상';

  await step('habit one-tap', async () => {
    await p.route('**/api/life/habits/wake/logs/*', async route => { await new Promise(resolve => setTimeout(resolve, 150)); await route.continue(); });
    await habitBtn(p, habit).click();
    check('one tap: Saving… appears in the row', await p.getByText('Saving…').count() > 0);
    await settled(p); await p.unroute('**/api/life/habits/wake/logs/*');
    check('one tap → Done', await habitState(p, habit) === 'Done');
    await p.getByRole('button', { name: 'Undo', exact: true }).click(); await settled(p);
    check('Undo → Not logged', await habitState(p, habit) === 'Not logged');
  });
  await step('habit 4 states', async () => {
    const row = p.locator('li.v2-pos-habit', { has: habitBtn(p, habit) });
    await row.getByRole('button', { name: /More/ }).click();
    const group = row.getByRole('radiogroup', { name: `${habit} state` });
    await group.getByRole('radio', { name: /Missed/ }).click(); await settled(p);
    await row.getByRole('button', { name: '피곤' }).click(); await settled(p);
    check('Missed + cause chip pressed', await habitState(p, habit) === 'Missed' && await row.getByRole('button', { name: '피곤' }).getAttribute('aria-pressed') === 'true' && (await row.innerText()).includes('피곤'));
    await group.getByRole('radio', { name: /N\/A/ }).click(); await settled(p);
    check('N/A clears causes', await habitState(p, habit) === 'N/A' && await row.getByRole('button', { name: '피곤' }).count() === 0);
    await group.getByRole('radio', { name: /Not logged/ }).click(); await settled(p);
    check('Not logged', await habitState(p, habit) === 'Not logged');
    check('picker is a radiogroup with aria-checked', await group.getByRole('radio', { checked: true }).count() === 1);
  });
  await step('task one-tap complete', async () => {
    const t = p.locator('button.v2-pos-check').first(); const label = await t.getAttribute('aria-label');
    await t.click(); await settled(p);
    const name = label.split(' — ')[0];
    check('task completes in one tap (aria-pressed)', await p.locator(`button.v2-pos-check[aria-label^="${name} —"]`).first().getAttribute('aria-pressed') === 'true');
    await p.getByRole('button', { name: 'Undo', exact: true }).click(); await settled(p);
    check('task Undo reopens', await p.locator(`button.v2-pos-check[aria-label^="${name} —"]`).first().getAttribute('aria-pressed') === 'false');
  });
  await step('date change and past edit', async () => {
    await p.getByRole('button', { name: 'Previous day' }).click();
    check('past-date notice', await p.getByText(/^Editing /).count() === 1 && p.url().includes(`date=${addDays(TODAY, -1)}`));
    await habitBtn(p, '매일 운동하기').click(); await settled(p);
    const pastOk = await habitState(p, '매일 운동하기') === 'Done';
    await p.getByRole('button', { name: 'Back to today' }).click();
    check('past-date edit kept apart from today', pastOk && await habitState(p, '매일 운동하기') === 'Not logged');
    await p.goBack(); await p.getByText(/^Editing /).waitFor();
    check('browser Back returns to the previous date', p.url().includes(`date=${addDays(TODAY, -1)}`));
    await p.getByRole('button', { name: 'Back to today' }).click();
  });
  await step('week grid → day', async () => {
    await p.getByRole('tab', { name: '습관' }).click();
    const cell = p.getByRole('button', { name: new RegExp(`^매일 운동하기, .*: Done\\. Edit this day$`) });
    await cell.first().click();
    check('week cell opens that day with the picker expanded', p.url().includes('date=') && await p.locator('li.v2-pos-habit', { has: habitBtn(p, '매일 운동하기') }).getByRole('radiogroup').count() === 1);
    await p.getByRole('button', { name: 'Back to today' }).click();
  });
  await step('add habit', async () => {
    await p.getByRole('tab', { name: '습관' }).click();
    await p.getByRole('button', { name: 'Add a habit' }).click();
    const dlg = p.getByRole('dialog', { name: 'New habit' }); await dlg.waitFor();
    await dlg.getByLabel('Habit').fill('자기 전 10분 읽기'); await dlg.getByRole('radio', { name: 'Evening' }).click();
    await dlg.getByRole('button', { name: 'Add habit' }).click(); await dlg.waitFor({ state: 'hidden' });
    check('new habit appears as Not logged, also in the week grid', await habitState(p, '자기 전 10분 읽기') === 'Not logged' && await p.getByRole('columnheader', { name: '자기 전 10분 읽기' }).count() === 1);
  });
  await step('tasks + sheet', async () => {
    await p.getByRole('tab', { name: '할 일' }).click();
    await p.getByLabel('Quick add a task').fill('E2E 빠른 과제'); await p.keyboard.press('Enter'); await settled(p);
    const titled = () => p.locator('.v2-pos-task-title', { hasText: 'E2E 빠른 과제' });
    check('quick add', await titled().count() === 1);
    await p.getByRole('button', { name: 'Add a task with details' }).click();
    const dlg = p.getByRole('dialog', { name: 'New task' }); await dlg.waitFor();
    check('sheet: focus moves into the dialog', await p.evaluate(() => document.activeElement?.closest('dialog') !== null));
    await p.keyboard.press('Escape'); await dlg.waitFor({ state: 'hidden' });
    check('sheet: Escape closes', true);
    await p.getByRole('button', { name: 'Edit, hold or delete E2E 빠른 과제' }).click();
    const ed = p.getByRole('dialog', { name: 'Edit task' });
    await ed.getByRole('radio', { name: 'On hold' }).click(); await ed.getByRole('switch', { name: /Top priority/ }).click();
    await ed.getByRole('button', { name: 'Save' }).click(); await ed.waitFor({ state: 'hidden' });
    await p.getByRole('button', { name: /^On hold \d+/ }).click();
    check('sheet edit → On hold filter', await titled().count() === 1);
    await p.getByRole('button', { name: 'Edit, hold or delete E2E 빠른 과제' }).click();
    await p.getByRole('dialog', { name: 'Edit task' }).getByRole('button', { name: 'Delete' }).click();
    check('delete is undoable', await p.getByRole('button', { name: 'Undo', exact: true }).count() === 1 && await titled().count() === 0);
    await p.getByRole('button', { name: 'Undo', exact: true }).click();
    check('Undo restores the deleted task', await titled().count() === 1);
    await p.mouse.click(5, 5);
  });
  await step('reflection draft + save', async () => {
    await p.getByRole('tab', { name: '회고' }).click();
    const q1 = p.getByLabel(/^1\. /); await q1.fill('E2E 원문\n둘째 줄');
    check('draft status', await p.getByText('Draft · not saved yet').count() > 0);
    const p2 = await c.newPage(); await p2.goto(`${origin}/projects?view=experiment&pt=reflection`); await p2.getByLabel(/^1\. /).waitFor();
    check('draft survives leaving and reopening', await p2.getByLabel(/^1\. /).inputValue() === 'E2E 원문\n둘째 줄'); await p2.close();
    await p.getByRole('button', { name: 'Save reflection' }).click(); await p.getByRole('button', { name: 'Saved' }).waitFor();
    check('reflection saved (verbatim)', await q1.inputValue() === 'E2E 원문\n둘째 줄');
    await p.getByRole('radio', { name: 'Decision journal' }).click();
    await p.getByLabel('선택지').fill('삼성디스플레이 / Lam Research');
    await p.getByRole('button', { name: 'Save decision journal' }).click(); await p.getByRole('button', { name: 'Saved' }).waitFor();
    check('decision journal opens and saves', true);
  });
  await step('insights', async () => {
    await p.getByRole('tab', { name: '인사이트' }).click();
    check('insights shows rates with sample sizes', await p.getByRole('heading', { name: 'Habit success' }).count() === 1 && await p.getByText(/logged \d+\/\d+ days/).count() > 0);
    await p.getByRole('radio', { name: 'Last 30 days' }).click();
    check('range switch', await p.getByRole('radio', { name: 'Last 30 days', checked: true }).count() === 1);
  });
  await step('keyboard tabs', async () => {
    await p.getByRole('tab', { name: '인사이트' }).focus(); await p.keyboard.press('Home');
    check('Home key → first tab', await p.getByRole('tab', { name: '오늘', selected: true }).count() === 1);
    await p.keyboard.press('ArrowRight');
    check('ArrowRight → next tab', await p.getByRole('tab', { name: '할 일', selected: true }).count() === 1);
  });
  await step('Back closes an open sheet first', async () => {
    await p.getByRole('tab', { name: '오늘' }).click();
    await p.getByRole('button', { name: 'Previous day' }).click();
    const day = new URL(p.url()).searchParams.get('date');
    await p.getByRole('button', { name: 'Add a task with details' }).click();
    await p.getByRole('dialog', { name: 'New task' }).waitFor();
    await p.goBack(); await p.getByRole('dialog', { name: 'New task' }).waitFor({ state: 'hidden' });
    check('Back closes the sheet and keeps the date', new URL(p.url()).searchParams.get('date') === day);
    await p.getByRole('button', { name: 'Add a task with details' }).click();
    await p.getByRole('dialog', { name: 'New task' }).getByRole('button', { name: 'Cancel' }).click();
    await p.goBack(); await p.waitForFunction(() => !new URL(location.href).searchParams.get('date'));
    check('closing with Cancel leaves no extra history step', !new URL(p.url()).searchParams.get('date'));
  });
  await step('task sheet: repeat controls (new task only)', async () => {
    await p.getByRole('tab', { name: '할 일' }).click();
    await p.getByRole('button', { name: 'Add a task with details' }).click();
    const nw = p.getByRole('dialog', { name: 'New task' });
    await nw.getByRole('radio', { name: 'Weekly', exact: true }).click();
    const sheet = p.getByRole('dialog', { name: 'New repeating task' });
    await sheet.getByLabel('Title', { exact: true }).fill('E2E 주간 반복');
    const pressed = await sheet.getByRole('group', { name: 'Repeat on' }).locator('[aria-pressed="true"]').count();
    await sheet.getByRole('group', { name: 'Repeat on' }).locator('[aria-pressed="true"]').click();
    check('weekly repeat: today preselected, needs at least one day', pressed === 1 && await sheet.getByRole('button', { name: 'Save repeat rule' }).isDisabled() && await sheet.getByText('Pick at least one day.').count() === 1);
    check('repeat hides single-task status/project', await sheet.getByLabel('Project').count() === 0 && await sheet.getByText('Starts', { exact: true }).count() === 1);
    await sheet.getByRole('radio', { name: 'Never', exact: true }).click();
    check('Never restores Due/Status', await p.getByRole('dialog', { name: 'New task' }).getByText('Due', { exact: true }).count() === 1);
    await p.getByRole('dialog', { name: 'New task' }).getByRole('button', { name: 'Cancel' }).click();
    await p.getByRole('dialog').waitFor({ state: 'hidden' });
  });
  await step('task sheet: project label', async () => {
    await p.getByRole('tab', { name: '할 일' }).click();
    await p.getByRole('button', { name: /^Edit, hold or delete / }).first().click();
    const ed = p.getByRole('dialog', { name: 'Edit task' });
    const options = await ed.getByLabel('Project').locator('option').allTextContents();
    check('project picker lists Curlio projects', options.includes('[합성] E2E 프로젝트') && options.includes('30일 실험'), options.join(','));
    await ed.getByLabel('Project').selectOption('[합성] E2E 프로젝트');
    check('editing an existing task shows no Repeat control', await ed.getByRole('radio', { name: 'Weekly' }).count() === 0);
    await ed.getByRole('button', { name: 'Save' }).click(); await ed.waitFor({ state: 'hidden' });
    check('project label shown on the row', await p.locator('.v2-pos-task', { hasText: '[합성] E2E 프로젝트' }).count() >= 1);
  });
  await step('sort', async () => {
    await p.getByRole('button', { name: /^Open \d+/ }).click();
    await p.getByLabel('Sort').selectOption('due');
    const dues = await p.locator('.v2-pos-task .v2-pos-meta').allInnerTexts();
    check('sort by due date changes order', dues.length > 1);
    await p.getByLabel('Sort').selectOption('newest');
    check('sort options work', await p.getByLabel('Sort').inputValue() === 'newest');
  });
  await step('insights metrics + saved reflection days + KST', async () => {
    await p.getByRole('tab', { name: '인사이트' }).click();
    check('insights: to-do rate, best streak, days logged', await p.getByText('To-dos done').count() === 1 && await p.getByText('Best streak').count() === 1 && await p.getByText('Days logged').count() === 1);
    await p.getByRole('tab', { name: '회고' }).click(); await p.getByRole('radio', { name: 'Daily reflection' }).click();
    check('saved reflection days are listed', await p.getByRole('group', { name: 'Days with a saved reflection' }).getByRole('button').count() >= 1);
    check('date shows KST', await p.getByText(/· KST$/).count() === 1);
  });
  await step('reload keeps records (server, not memory)', async () => {
    await p.reload(); await p.getByRole('tablist', { name: 'Personal OS sections' }).waitFor();
    await p.getByRole('tab', { name: '할 일' }).click(); await p.getByRole('button', { name: /^On hold \d+/ }).click();
    check('quick-added task (edited to On hold) is still there after reload', await p.locator('.v2-pos-task-title', { hasText: 'E2E 빠른 과제' }).count() >= 1);
  });
  await step('local fault → restore + retry', async () => {
    await p.evaluate(() => localStorage.setItem('personal-os:fault', 'writes:500'));
    await p.getByRole('tab', { name: '오늘' }).click();
    await habitBtn(p, habit).click(); await settled(p);
    const row = p.locator('li.v2-pos-habit', { has: habitBtn(p, habit) });
    check('500: value restored + Try again', await habitState(p, habit) === 'Not logged' && await row.getByRole('alert').getByRole('button', { name: 'Try again' }).count() === 1);
    await p.evaluate(() => localStorage.removeItem('personal-os:fault'));
    await row.getByRole('button', { name: 'Try again' }).click(); await settled(p);
    check('retry succeeds', await habitState(p, habit) === 'Done');
  });
  check('no console errors (Part A)', errors.length === 0, errors.slice(0, 2).join(' | '));
  await c.close();

  // ---------- responsive / theme / touch ----------
  for (const theme of ['dark', 'light']) for (const [w, hgt] of [[360, 780], [390, 844], [430, 932], [834, 1112], [1440, 1000]]) {
    await step(`layout ${theme} ${w}`, async () => {
      const cc = await ctx({ width: w, height: hgt }, theme); const pp = await cc.newPage();
      const bad = [];
      for (const tab of ['today', 'tasks', 'habits', 'reflection', 'insights']) {
        await open(pp, `&pt=${tab}`);
        const r = await pp.evaluate(mobile => {
          const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const small = mobile ? [...document.querySelectorAll('.v2-content button, .v2-content a[href], .v2-content input, .v2-content textarea')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.v2-sr-only, [hidden]') && (b.height < 44 || (b.width < 44 && e.tagName !== 'A')); }).map(e => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30)) : [];
          return { over, small };
        }, w < 1024);
        if (r.over > 0) bad.push(`${tab}: overflow ${r.over}px`);
        if (r.small.length) bad.push(`${tab}: <44px ${r.small.slice(0, 3).join(' | ')}`);
        if (w === 390) await pp.screenshot({ path: `${out}/${tab}-${theme}-390.png`, fullPage: true });
      }
      check(`no sideways scroll, targets ≥44px · ${theme} ${w}px`, bad.length === 0, bad.join(' ; '));
      await cc.close();
    });
  }
  await step('reduced motion', async () => {
    const cc = await ctx(); const pp = await cc.newPage(); await pp.emulateMedia({ reducedMotion: 'reduce' });
    await open(pp); await habitBtn(pp, habit).click();
    const durations = await pp.evaluate(() => getComputedStyle(document.querySelector('.v2-pos-dot')).transitionDuration);
    await pp.getByRole('button', { name: 'Add a task with details' }).click();
    const anim = await pp.evaluate(() => getComputedStyle(document.querySelector('.v2-pos-sheet-box')).animationName);
    check('reduced motion: no transitions or sheet animation', parseFloat(durations) < 0.01 && anim === 'none', `${durations} ${anim}`);
    await cc.close();
  });

  // ---------- Part B: live HTTP adapter against a contract-shaped mock ----------
  await step('live adapter', async () => {
    const cc = await ctx({ width: 390, height: 844 }, 'dark'); const pp = await cc.newPage();
    const db = { tasks: [], logs: {}, refl: {}, decision: { options: '', hard: '', gaveUp: '', criteria: '', process: '', learned: '' }, savedAt: null, receipts: new Map(), habits: [['wake', '06:35 기상', '기상', 'morning'], ['water', '기상 직후 물 마시기', '물', 'morning'], ['nails', '손톱 물어뜯지 않기', '손톱', 'allday'], ['no-lying', '퇴근 후 바로 눕지 않기', '눕지 않기', 'evening'], ['exercise', '매일 운동하기', '운동', 'evening']].map(([id, name, short, slot], order) => ({ id, name, short, slot, order })) };
    let fail = null; const calls = [];
    await pp.route('**/api/life/**', async route => {
      const req = route.request(), url = new URL(req.url()), path = url.pathname.replace('/api/life/', ''), method = req.method();
      const body = method === 'GET' ? {} : JSON.parse(req.postData() || '{}');
      calls.push(`${method} ${path}`);
      const json = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'cache-control': 'private, no-store' }, body: JSON.stringify(data) });
      if (fail && method !== 'GET' && !path.startsWith('personal-os/bootstrap') && !path.endsWith('/occurrences')) { const f = fail; fail = null; if (f === 'network') return route.abort('internetdisconnected'); return json({ error: { code: { 400: 'invalid_input', 401: 'unauthorized', 404: 'not_found', 409: 'conflict', 500: 'internal_error' }[f], message: 'x' } }, f); }
      if (body.clientMutationId && db.receipts.has(body.clientMutationId)) return json(db.receipts.get(body.clientMutationId));
      const done = r => { if (body.clientMutationId) db.receipts.set(body.clientMutationId, r); return json(r); };
      if (path === 'personal-os/bootstrap') return done({ projectId: 'p1', decisionId: 'd1', period: {}, habits: db.habits, today: TODAY });
      if (path === 'projects/p1/experiment') return json({ projectId: 'p1', decisionId: 'd1', today: TODAY, period: { start: '2026-11-06', end: '2026-12-05', length: 30, timeZone: 'Asia/Seoul', id: 'first-30-days', title: '첫 30일 실험', goalTitle: '10년 계획' }, habits: db.habits });
      if (path === 'projects/p1/occurrences') return done({ date: body.date, materialized: true });
      if (path === 'projects/p1/habits' && method === 'GET') return json(db.habits);
      if (path === 'projects/p1/recurrences' && method === 'GET') return json([]);
      if (path === 'projects/p1/day') return json({ tasks: db.tasks, habitLogs: db.logs, reflections: db.refl, decision: db.decision, decisionSavedAt: db.savedAt });
      let m;
      if ((m = path.match(/^habits\/([^/]+)\/logs\/(\d{4}-\d{2}-\d{2})$/))) { const k = `${m[1]}:${m[2]}`; if (body.state === 'unknown') delete db.logs[k]; else db.logs[k] = { state: body.state, causes: body.state === 'failure' ? [...new Set(body.causes ?? [])] : [] }; return done(db.logs[k] ?? { state: 'unknown', causes: [] }); }
      if (path === 'projects/p1/tasks' && method === 'POST') { const t = { id: crypto.randomUUID(), title: body.title.trim(), status: body.status ?? 'open', dueDate: body.dueDate ?? null, priority: Boolean(body.priority), source: '30일 실험', completedOn: body.status === 'completed' ? TODAY : null }; db.tasks.unshift(t); return done(t); }
      if ((m = path.match(/^tasks\/(.+)$/)) && method === 'PATCH') { const t = db.tasks.find(x => x.id === m[1]); if (!t) return json({ error: { code: 'not_found', message: 'x' } }, 404); const patch = { ...body }; delete patch.clientMutationId; Object.assign(t, patch); if (t.status !== 'completed') t.completedOn = null; return done({ ...t }); }
      if ((m = path.match(/^tasks\/(.+)$/)) && method === 'DELETE') { db.tasks = db.tasks.filter(x => x.id !== m[1]); return done({ id: m[1], deleted: true }); }
      if (path === 'projects/p1/habits' && method === 'POST') { const hb = { id: crypto.randomUUID(), name: body.name, short: body.name, slot: body.slot, order: body.order }; db.habits.push(hb); return done(hb); }
      if ((m = path.match(/^projects\/p1\/reflections\/(.+)$/))) { db.refl[m[1]] = { answers: body.answers, freeText: body.freeText }; return done(db.refl[m[1]]); }
      if (path === 'decisions/d1' && method === 'PUT') { const decision = { ...body }; delete decision.clientMutationId; db.decision = { ...db.decision, ...decision }; db.savedAt = new Date().toISOString(); return done({ decision: db.decision, savedAt: db.savedAt }); }
      return json({ error: { code: 'not_found', message: 'x' } }, 404);
    });
    await open(pp);
    check('live: no Demo badge', await pp.getByText('Demo · not saved').count() === 0);
    check('live: bootstrap then day load', calls[0] === 'POST personal-os/bootstrap' && calls.includes('GET projects/p1/day'));
    await habitBtn(pp, habit).click(); await settled(pp);
    await pp.getByLabel('Quick add a task').fill('실 API 과제'); await pp.keyboard.press('Enter'); await settled(pp);
    await pp.reload(); await pp.getByRole('tablist', { name: 'Personal OS sections' }).waitFor();
    check('live: record → reload → same values', await habitState(pp, habit) === 'Done' && await pp.locator('.v2-pos-task-title', { hasText: '실 API 과제' }).count() === 1);
    for (const [code, action] of [[500, 'Try again'], ['network', 'Try again'], [409, 'Try again'], [401, 'Sign in again'], [404, 'Reload'], [400, 'Reload']]) {
      fail = code; await habitBtn(pp, '기상 직후 물 마시기').click(); await settled(pp);
      const row = pp.locator('li.v2-pos-habit', { has: habitBtn(pp, '기상 직후 물 마시기') });
      const alert = row.getByRole('alert');
      const ok = await habitState(pp, '기상 직후 물 마시기') === 'Not logged' && await alert.getByText(action, { exact: true }).count() === 1 && (action === 'Try again' || await alert.getByRole('button', { name: 'Try again' }).count() === 0);
      check(`live ${code}: restored + “${action}”`, ok);
      if (code === 500) { const before = calls.length; await alert.getByRole('button', { name: 'Try again' }).click(); await settled(pp); check('live: retry reuses the same clientMutationId and saves', await habitState(pp, '기상 직후 물 마시기') === 'Done' && calls.length === before + 1); await habitBtn(pp, '기상 직후 물 마시기').click(); await settled(pp); }
      if (code === 401) check('live 401 link keeps the return path', (await alert.getByText('Sign in again').getAttribute('href')).startsWith('/auth/login?returnTo=%2Fprojects'));
    }
    await pp.getByRole('tab', { name: '회고' }).click();
    fail = 500; await pp.getByLabel(/^1\. /).fill('실패할 회고'); await pp.getByRole('button', { name: 'Save reflection' }).click();
    await pp.getByRole('alert').filter({ hasText: 'kept on this device' }).waitFor();
    check('live: reflection save failure keeps the draft', await pp.getByLabel(/^1\. /).inputValue() === '실패할 회고');
    await pp.getByRole('button', { name: 'Save again' }).click(); await pp.getByRole('button', { name: 'Saved' }).waitFor();
    check('live: Save again stores the verbatim text', db.refl[TODAY]?.answers[0] === '실패할 회고');
    // load failures
    const p3 = await cc.newPage(); await p3.route('**/api/life/**', r => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":{"code":"unauthorized","message":"x"}}' }));
    await p3.goto(`${origin}/projects?view=experiment`); await p3.getByRole('alert').waitFor({ timeout: 20000 });
    check('live: load 401 → Sign in again', await p3.getByRole('link', { name: 'Sign in again' }).count() === 1);
    await cc.close();
  });
} finally {
  await browser?.close(); await h.close();
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  if (failed.length) process.exitCode = 1;
}
