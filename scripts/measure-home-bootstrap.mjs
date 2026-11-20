// Local synthetic D1 + built OIDC Worker. No production access or live providers.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { oidcWorkerFixture } from '../tests/oidc-worker-fixture.mjs';
import { createPersonalOsStore } from '../lib/personal-os/store.mjs';

let providers = 0;
const h = await oidcWorkerFixture({ outbound: async url => {
  if (!/accounts\.google\.com|oauth2\.googleapis\.com|www\.googleapis\.com\/oauth2/.test(url)) { providers++; throw Error('live provider forbidden'); }
  return null;
} });
try {
  assert.equal((await h.login()).status, 303);
  const owner = 'google:synthetic-google-owner';
  const { projectId } = await createPersonalOsStore(h.db(), owner).bootstrap({ clientMutationId: crypto.randomUUID() });
  // Use an experiment covering the host's current KST day, independent of when this benchmark runs.
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const weekDate = new Date(`${today}T00:00:00Z`);
  weekDate.setUTCDate(weekDate.getUTCDate() - (weekDate.getUTCDay() + 6) % 7);
  const week = weekDate.toISOString().slice(0, 10);
  const end = new Date(Date.parse(`${today}T00:00:00Z`) + 29 * 86400_000).toISOString().slice(0, 10);
  await h.db().prepare('UPDATE life_projects SET period_start=?,period_end=? WHERE user_id=? AND id=?').bind(today, end, owner, projectId).run();
  const remaining = ['/api/display-settings', `/api/calendar/events?from=${today}&to=${end}`, '/api/weather'];
  const independent = ['/api/life?view=home', '/api/tasks?status=open', '/api/gmail/attention?range=all&status=open&category=all&limit=5', `/api/weekly-concepts?weekStart=${week}`];
  const summarize = values => {
    const sorted = values.toSorted((a, b) => a - b);
    return { medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(2), p95Ms: +sorted[Math.ceil(sorted.length * .95) - 1].toFixed(2) };
  };
  const report = { fixture: 'isolated Miniflare D1 + built OIDC Worker, synthetic experiment, empty Gmail; Calendar/Weather unconnected', samples: 30, rows: [] };
  for (const rtt of [0, 20]) {
    const read = async path => {
      if (rtt) await new Promise(resolve => setTimeout(resolve, rtt)); // Explicit modeled client round trip, not production evidence.
      const response = await h.fetch(path), body = await response.json();
      return { status: response.status, body };
    };
    const oldData = () => Promise.all([
      ...independent.map(read),
      (async () => {
        const active = await read('/api/life/30days/active');
        assert.equal(active.status, 200);
        const day = await read(`/api/life/30days/projects/${active.body.experiment.id}/day?date=${today}`);
        assert.equal(day.status, 200);
        return { active, day };
      })(),
    ]);
    const bundled = async () => {
      const result = await read(`/api/home/bootstrap?date=${today}`);
      assert.equal(result.status, 200); assert.deepEqual(result.body.errors, {});
      assert.ok(result.body.thirtyDays.day);
    };
    const modes = { old6: oldData, bootstrap1: bundled,
      old9: () => Promise.all([oldData(), ...remaining.map(read)]),
      bootstrapPlus3: () => Promise.all([bundled(), ...remaining.map(read)]) };
    const times = Object.fromEntries(Object.keys(modes).map(key => [key, []]));
    for (let round = -3; round < report.samples; round++) {
      // Alternate order to reduce systematic warm/cache ordering bias.
      const entries = Object.entries(modes); if (round % 2) entries.reverse();
      for (const [name, run] of entries) {
        const start = performance.now(); await run();
        if (round >= 0) times[name].push(performance.now() - start);
      }
    }
    report.rows.push({ modeledRttMs: rtt, ...Object.fromEntries(Object.entries(times).map(([key, values]) => [key, summarize(values)])) });
  }
  report.providerCalls = providers; assert.equal(providers, 0);
  console.log(JSON.stringify(report, null, 2));
} finally { await h.close(); }
