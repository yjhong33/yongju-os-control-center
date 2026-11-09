import test from 'node:test';
import assert from 'node:assert/strict';
import { oidcWorkerFixture } from './oidc-worker-fixture.mjs';

test('built authenticated Worker exposes explicit confirm and whole attention summary without changing original/read/archive', async () => {
  const h = await oidcWorkerFixture();
  try {
    const send = (path, body) => h.fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await send('/api/library/missing/confirm', {})).status, 401);
    assert.equal((await h.login()).status, 303);
    const sourceRef = 'https://mail.google.com/mail/u/0/#all/synthetic-original-0001';
    const receivedOn = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
    const created = await send('/api/library', { kind: 'briefing', title: '[Synthetic] confirmation', receivedOn, sourceRef, body: 'Immutable synthetic body' });
    assert.equal(created.status, 201, await created.clone().text());
    const id = (await created.json()).item.id;
    const read = async path => {
      const r = await h.fetch(path); assert.equal(r.status, 200, await r.clone().text());
      assert.match(r.headers.get('cache-control'), /(?:^|,\s*)no-store(?:,|$)/); return r.json();
    };
    const list = await read('/api/library?view=attention&limit=3');
    assert.deepEqual(list.summary, { total: 1, unconfirmed: 1, confirmed: 0 });
    assert.equal(list.items[0].confirmed, false);
    const saved = await send(`/api/library/${id}/confirm`, {});
    assert.equal(saved.status, 200, await saved.clone().text());
    const confirmed = (await saved.json()).item;
    assert.equal(confirmed.confirmed, true); assert.ok(Number.isFinite(Date.parse(confirmed.confirmedAt)));
    assert.deepEqual((await (await send(`/api/library/${id}/confirm`, {})).json()).item, confirmed);
    const detail = await read(`/api/library/${id}`);
    assert.equal(detail.item.confirmedAt, confirmed.confirmedAt);
    assert.equal(detail.item.sourceRef, sourceRef);
    assert.equal(detail.item.body, 'Immutable synthetic body');
    assert.equal(detail.item.readAt, null); assert.equal(detail.item.archivedAt, null);
    assert.match(detail.original.url, /authuser=owner%40gmail.com/);
    assert.deepEqual((await read('/api/library?view=attention')).summary, { total: 1, unconfirmed: 0, confirmed: 1 });
    assert.equal((await h.fetch(`/api/library/${id}/confirm`, { method: 'POST', headers: { origin: 'https://other.example', 'content-type': 'application/json' }, body: '{}' })).status, 403);
    await h.reopen();
    assert.equal((await read('/api/library')).items[0].confirmedAt, confirmed.confirmedAt);
    assert.equal((await h.login()).status, 303);
    assert.equal((await read('/api/library')).items[0].confirmed, true);
    assert.equal((await h.dispatch(h.env.PUBLIC_ORIGIN + `/api/library/${id}/confirm`, { method: 'POST', headers: { origin: h.env.PUBLIC_ORIGIN, 'content-type': 'application/json' }, body: '{}' })).status, 401);
    await h.db().exec('ALTER TABLE library_items DROP COLUMN confirmed_at');
    const missingSchema = await send(`/api/library/${id}/confirm`, {});
    assert.equal(missingSchema.status, 503); assert.equal((await missingSchema.json()).code, 'schema_required');
  } finally { await h.close(); }
});
