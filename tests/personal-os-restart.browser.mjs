// First run the live browser suite, stop/restart Vinext with the same local D1 state, then run this.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const base = process.env.PERSONAL_OS_URL ?? 'http://localhost:5191';
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)) throw new Error('Local-only persistence verification.');
const evidence = JSON.parse(readFileSync('outputs/curlio/browser-results.json', 'utf8'));
const browser = await chromium.launch({ headless:true, ...(process.env.CHROMIUM_PATH ? { executablePath:process.env.CHROMIUM_PATH } : {}) });
try {
  const page = await browser.newPage();
  await page.goto(`${base}/signin-with-chatgpt?return_to=%2Flife%2Fexperiment`);
  await page.getByText('자동 말림 포장재 사업계획서 최종 완성', { exact:true }).waitFor();
  const response = await page.request.get(`${base}/api/life/projects/${evidence.projectId}/day`);
  assert.equal(response.status(), 200); const data = await response.json();
  assert.equal(data.tasks.find(t => t.id === evidence.taskId).status, 'completed');
  assert.equal(data.reflections[evidence.today].freeText, evidence.raw);
  await page.getByRole('tab', { name:'Reflection', exact:true }).click();
  assert.equal(await page.getByLabel('자유 일기', { exact:true }).inputValue(), evidence.raw);
  evidence.serverRestart = true;
  writeFileSync('outputs/curlio/browser-results.json', JSON.stringify(evidence, null, 2));
  console.log('PASS: new server process + new browser preserve completed task and verbatim reflection in local D1.');
} finally { await browser.close(); }
