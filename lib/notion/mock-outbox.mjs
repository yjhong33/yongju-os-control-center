import { createHash } from 'node:crypto';
import { buildNotionRequest, createLocalPreview, judgeAfterPreview, retryNotionPolicy } from './local-contract.mjs';

const SOURCE = 'local_fixture';
const TTL = 600000;
const entryKeys = ['id', 'targetId', 'itemId', 'input', 'base', 'appVersion', 'baseVersion', 'permissionVersion', 'confirmationVersion', 'baseRevisions','projectVersion'];
const safeCodes = new Set(['invalid_contract', 'not_found', 'version_conflict', 'duplicate_id', 'preview_expired', 'preview_invalidated', 'idempotency_conflict', 'busy', 'invalid_state', 'permission_error', 'read_failed', 'storage_unavailable', 'lease_lost', 'preview_invalidated', 'needs_remap']);
class ContractError extends Error {}
function reject(code = 'invalid_contract') { throw new ContractError(code); }
function json(v, depth = 0) {
  if (depth > 16) reject();
  if (v === null || ['string', 'boolean'].includes(typeof v) || (typeof v === 'number' && Number.isFinite(v))) return;
  if (!v || typeof v !== 'object' || Object.getOwnPropertySymbols(v).length) reject();
  if (!Array.isArray(v) && Object.getPrototypeOf(v) !== Object.prototype) reject();
  if (Array.isArray(v) && (Object.keys(v).length !== v.length || Object.keys(v).some((k, i) => k !== String(i)))) reject();
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(v))) {
    if (['__proto__', 'constructor', 'prototype'].includes(k) || !('value' in d) || (!d.enumerable && !(Array.isArray(v) && k === 'length'))) reject();
    json(d.value, depth + 1);
  }
}
function keys(v, names) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !names.includes(k))) reject();
}
function str(v) { if (typeof v !== 'string' || !v.length || v.length > 200) reject(); }
function version(v) { if (!Number.isSafeInteger(v) || v < 0) reject(); }
function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
const digest = v => createHash('sha256').update(canonical(v)).digest('hex');
const copy = v => structuredClone(v);

// Private repository. Public operations return detached snapshots only.
class MemoryRepository {
  rows = new Map();
  revisions = new Map();
  key(owner, id) { return JSON.stringify([owner, id]); }
  revision(owner) { return this.revisions.get(owner) ?? 0; }
  bump(owner) { this.revisions.set(owner, this.revision(owner) + 1); }
  read(owner, id, expected) {
    const row = this.rows.get(this.key(owner, id));
    if (!row) reject('not_found');
    if (expected !== undefined && row.version !== expected) reject('version_conflict');
    return row;
  }
  insert(owner, row, expected) {
    if (this.revision(owner) !== expected) reject('version_conflict');
    if (this.rows.has(this.key(owner, row.id))) reject('duplicate_id');
    this.rows.set(this.key(owner, row.id), row); this.bump(owner);
  }
  change(owner, row, patch, time) {
    if (this.read(owner, row.id, row.version) !== row) reject('version_conflict');
    Object.assign(row, patch); row.version++; this.bump(owner);
    row.history.push({ state: row.state, version: row.version, at: time, reason: row.reason });
  }
  list(owner, expected) {
    if (this.revision(owner) !== expected) reject('version_conflict');
    return [...this.rows.values()].filter(r => r.ownerId === owner);
  }
}

/** Internal fixtures only. The mock label is a contract, not a sandbox for callbacks. */
export function createMockOutbox({ mock, now, repository }) {
  if (!['local_mock','notion_server'].includes(mock?.kind) || typeof mock.read !== 'function' || typeof mock.patch !== 'function' || typeof now !== 'function') reject();
  const SOURCE = mock.kind === 'notion_server' ? 'notion_remote' : 'local_fixture';
  const verification = SOURCE === 'local_fixture' ? 'mock_requery' : 'notion_requery';
  const repo = repository ?? new MemoryRepository();
  const previews = repo.previews ?? new Map(), requests = new Map(), locks = new Set();
  let sequence = 0;
  const next = o => repo.nextSequence?.(o) ?? ++sequence;
  const time = () => { const n = now(); version(n); return n; };
  const owner = args => { json(args); str(args.ownerId); return args.ownerId; };
  const targetKey = row => JSON.stringify([row.ownerId, row.targetId]);
  const allRows = o => repo.values ? repo.values(o) : [...repo.rows.values()].filter(r => r.ownerId === o);
  const blocked = row => allRows(row.ownerId).some(r => targetKey(r) === targetKey(row) && r.unresolved);
  const view = row => copy({ id: row.id, targetId: row.targetId, itemId: row.itemId, state: row.state, version: row.version,
    revision: row.revision, attempts: row.attempts, reason: row.reason, nextAttemptAt: row.nextAttemptAt,
    source: SOURCE, verificationBasis: row.verificationBasis, unresolved: row.unresolved, history: row.history });
  const result = (o, data) => ({ ok: true, source: SOURCE, repositoryVersion: repo.revision(o), ...data });
  const error = e => ({ ok: false, source: SOURCE, code: safeCodes.has(e?.message) ? e.message : 'invalid_contract' });
  const sync = fn => args => { try { const r = repo.atomic ? repo.atomic(() => fn(args)) : fn(args); return repo.flush ? repo.flush().then(() => r).catch(error) : r; } catch (e) { return error(e); } };
  const asyncOp = fn => async args => { try { const r = await fn(args); await repo.flush?.(); return r; } catch (e) { try { await repo.flush?.(); } catch {} return error(e); } };
  const change = (row, patch) => repo.change(row.ownerId, row, patch, time());
  const binding = row => ({ ownerId: row.ownerId, entry: row.entry, revision: row.revision, access: row.access });
  const context = (row, values, expiresAt) => ({ itemId: row.itemId, base: row.entry.base, app: row.entry.input.changes, notion: values, expiresAt });
  function validateEntry(o, entry) {
    repo.validateEntry?.(o, entry);
    json(entry); keys(entry, entryKeys);
    for (const k of ['id', 'targetId', 'itemId']) str(entry[k]);
    for (const k of ['appVersion', 'baseVersion', 'permissionVersion', 'confirmationVersion']) version(entry[k]);
    if (entry.input?.ownerId !== o || entry.input.operation !== 'update' || !buildNotionRequest(entry.input).ok) reject();
    const p = createLocalPreview(entry.input, context({ itemId: entry.itemId, entry }, entry.base, 1));
    if (!p.ok) reject();
  }
  function selection(o, ids, versions) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 25 || new Set(ids).size !== ids.length) reject();
    ids.forEach(str); keys(versions, ids);
    if (Object.keys(versions).length !== ids.length) reject();
    return ids.map(id => { version(versions[id]); return repo.read(o, id, versions[id]); });
  }
  async function read(row, purpose) {
    await repo.flush?.(); await repo.refresh?.(row);
    repo.validateEntry?.(row.ownerId, row.entry);
    if (!row.access || row.entry.input.target.readAllowed !== true) reject('permission_error');
    let response;
    try { response = await mock.read(copy({ ownerId: row.ownerId, targetId: row.targetId, itemId: row.itemId, pageId: row.entry.input.target.id, ...repo.transportContext?.(row), fields: Object.keys(row.entry.input.changes), purpose, source: SOURCE })); }
    catch (e) { reject(['permission_error','needs_remap'].includes(e?.message)?e.message:'read_failed'); }
    try {
      json(response); keys(response, ['ok', 'values', 'status']);
      if (response.ok !== true) reject([401, 403, 404].includes(response.status) ? 'permission_error' : 'read_failed');
      // Reuse the existing strict field-set and value comparison boundary.
      if (!createLocalPreview(row.entry.input, context(row, response.values, 1)).ok) reject('read_failed');
      return copy(response.values);
    } catch (e) { if (e instanceof ContractError) throw e; reject('read_failed'); }
  }
  function finish(row, state, reason = null, extra = {}) {
    change(row, { state, reason, claim: null, ...extra });
    return view(row);
  }
  function markUnknown(row, reason = 'write_unknown') {
    return finish(row, 'unknown', reason, { unresolved: true, verificationBasis: null });
  }
  async function verify(row, claim) {
    change(row, { state: 'verifying' });
    let values;
    try { values = await read(row, 'verification'); }
    catch { if (row.claim === claim) return markUnknown(row, 'verification_failed'); return view(row); }
    await repo.refresh?.(row);
    if (row.claim !== claim) return view(row);
    if (canonical(values) === canonical(row.entry.input.changes)) {
      return finish(row, 'applied', null, { unresolved: false, nextAttemptAt: null, verificationBasis: verification });
    }
    // A nonmatching read cannot prove the interrupted write never happened.
    return finish(row, 'conflict', 'verification_mismatch', { unresolved: true, verificationBasis: null });
  }
  async function execute(row, saved, claim, recovery = false) {
    if (recovery) return verify(row, claim);
    if (!row.access || !buildNotionRequest(row.entry.input).ok) return finish(row, 'held', 'permission_error');
    if (blocked(row)) return finish(row, 'held', 'target_write_unknown');
    let values;
    try { values = await read(row, 'before_apply'); }
    catch (e) { if (row.claim === claim) return finish(row, 'held', ['permission_error','needs_remap'].includes(e.message) ? e.message : 'read_failed'); return view(row); }
    await repo.refresh?.(row);
    if (row.claim !== claim) return view(row);
    if (digest(binding(row)) !== saved.binding) return finish(row, 'held', 'preview_invalidated');
    const verdict = judgeAfterPreview(saved.local, row.entry.input, context(row, values, saved.expiresAt), time());
    if (!verdict.ok) return finish(row, 'held', 'invalid_contract');
    if (verdict.state === 'already_equal') return finish(row, 'applied', null, { verificationBasis: verification, unresolved: false });
    if (verdict.state !== 'candidate') return finish(row, verdict.state === 'conflict' ? 'conflict' : 'held', verdict.state === 'expired' ? 'preview_expired' : 'preview_invalidated');
    if (!row.access || blocked(row)) return finish(row, 'held', blocked(row) ? 'target_write_unknown' : 'permission_error');
    repo.validateEntry?.(row.ownerId,row.entry);
    await repo.assertClaim?.(row);
    change(row, { dispatched: true, attempts: row.attempts + 1 });
    await repo.flush?.();
    repo.fault?.('after_intent',row);
    let response;
    try { response = await mock.patch(copy({ ownerId: row.ownerId, targetId: row.targetId, itemId: row.itemId, ...repo.transportContext?.(row), request: buildNotionRequest(row.entry.input).request, idempotencyKey: row.idempotencyKey, source: SOURCE })); }
    catch { if (row.claim === claim) return markUnknown(row); return view(row); }
    await repo.refresh?.(row);
    if (row.claim !== claim) return view(row);
    repo.fault?.('after_dispatch',row);
    try {
      json(response); keys(response, ['ok', 'status', 'rateLimitReason', 'retryAfter', 'retryAfterBody', 'transportUnknown']);
      if (response.ok === true && response.transportUnknown !== true && (response.status === undefined || (response.status >= 200 && response.status < 300))) return await verify(row, claim);
      if (response.ok !== false) return markUnknown(row);
      // Ambiguity always wins over a purported rate-limit response.
      if (response.transportUnknown === true) return markUnknown(row);
      const policy = retryNotionPolicy({ operation: 'write', retries: row.attempts - 1, nowMs: time(),
        ...Object.fromEntries(Object.entries(response).filter(([k]) => k !== 'ok')) });
      if (!policy.ok || policy.action === 'verify_read') return markUnknown(row);
      if (policy.action === 'retry') return finish(row, 'retry_wait', policy.code, { dispatched: false, nextAttemptAt: policy.nextAttemptAt });
      return finish(row, 'held', policy.reason ?? policy.code, { dispatched: false });
    } catch { return markUnknown(row); }
  }
  function batch(o, rows) {
    const items = rows.map(view);
    const summary = { applied: 0, conflict: 0, held: 0, unknown: 0, retryWait: 0, cancelled: 0, inProgress: 0 };
    for (const item of items) {
      const k = item.state === 'retry_wait' ? 'retryWait' : Object.hasOwn(summary, item.state) ? item.state : 'inProgress';
      summary[k]++;
    }
    return result(o, { items, summary });
  }

  const api = {
    enqueue: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'expectedRevision', 'entry']); version(args.expectedRevision); validateEntry(o, args.entry);
      if (allRows(o).some(r => r.ownerId === o && r.targetId === args.entry.targetId && !r.access)) reject('permission_error');
      const entry = copy(args.entry), idempotencyKey = digest({ ownerId: o, entry, revision: 1 });
      const row = { ownerId: o, id: entry.id, targetId: entry.targetId, itemId: entry.itemId, entry, idempotencyKey,
        version: 1, revision: 1, state: 'pending', access: true, attempts: 0, nextAttemptAt: null, reason: null,
        verificationBasis: null, unresolved: false, dispatched: false, claim: null, history: [{ state: 'pending', version: 1, at: time(), reason: null }] };
      repo.insert(o, row, args.expectedRevision); return result(o, { item: view(row) });
    }),
    list: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'expectedRevision']); version(args.expectedRevision);
      return result(o, { items: repo.list(o, args.expectedRevision).map(view) });
    }),
    get: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'id', 'expectedVersion']); str(args.id); version(args.expectedVersion);
      return result(o, { item: view(repo.read(o, args.id, args.expectedVersion)) });
    }),
    revise: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'expectedVersion', 'entry']); version(args.expectedVersion); validateEntry(o, args.entry);
      const row = repo.read(o, args.entry.id, args.expectedVersion);
      if (row.claim || row.unresolved || ['applied', 'cancelled'].includes(row.state)) reject('invalid_state');
      const entry = copy(args.entry), revision = row.revision + 1;
      change(row, { entry, targetId: entry.targetId, itemId: entry.itemId, revision, idempotencyKey: digest({ ownerId: o, entry, revision }), state: 'pending', reason: null, dispatched: false, attempts: 0, nextAttemptAt: null });
      return result(o, { item: view(row) });
    }),
    setAccess: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'id', 'expectedVersion', 'allowed', 'permissionVersion']); str(args.id); version(args.expectedVersion); version(args.permissionVersion);
      if (typeof args.allowed !== 'boolean') reject(); const row = repo.read(o, args.id, args.expectedVersion);
      repo.validateAccessChange?.(o,args);
      const affected = allRows(o).filter(r => targetKey(r) === targetKey(row));
      if (affected.some(r => args.permissionVersion <= r.entry.permissionVersion)) reject('version_conflict');
      for (const item of affected) {
        change(item, { access: args.allowed, entry: { ...item.entry, permissionVersion: args.permissionVersion } });
        if (item.claim) { if (item.dispatched) markUnknown(item, 'permission_changed'); else finish(item, 'held', 'preview_invalidated'); }
      }
      return result(o, { item: view(row) });
    }),
    preview: asyncOp(async args => {
      const o = owner(args); keys(args, ['ownerId', 'ids', 'expectedVersions']);
      const rows = selection(o, args.ids, args.expectedVersions);
      if (rows.some(r => r.claim || r.unresolved || !['pending', 'previewed', 'held', 'conflict', 'retry_wait'].includes(r.state))) reject('invalid_state');
      if (rows.some(r => !r.access)) reject('permission_error');
      const expiresAt = time() + TTL; version(expiresAt);
      const saved = [];
      for (const row of rows) {
        const values = await read(row, 'preview');
        const local = createLocalPreview(row.entry.input, context(row, values, expiresAt));
        if (!local.ok) reject(); saved.push({ id: row.id, binding: digest(binding(row)), local, expiresAt, before: values });
      }
      // No row is changed if any version changed while a mock read was awaiting.
      rows.forEach(row => repo.read(o, row.id, args.expectedVersions[row.id]));
      if (time() >= expiresAt) reject('preview_expired');
      const previewId = `mock-preview-${next(o)}`;
      const itemMap = new Map();
      const savePreview = () => {
      for (let n = 0; n < rows.length; n++) {
        const row = rows[n]; change(row, { state: 'previewed', reason: null });
        itemMap.set(row.id, { ...saved[n], version: row.version, consumed: false });
      }
      previews.set(JSON.stringify([o, previewId]), { expiresAt, version: 1, items: itemMap });
      };
      if (repo.atomic) repo.atomic(savePreview); else savePreview();
      return result(o, { previewId, previewVersion: 1, expiresAt, items: rows.map((row, n) => ({ ...view(row), verdict: saved[n].local.state, before: saved[n].before, desired: copy(row.entry.input.changes) })) });
    }),
    apply: asyncOp(async args => {
      const o = owner(args); keys(args, ['ownerId', 'previewId', 'previewVersion', 'ids', 'expectedVersions', 'requestKey']);
      str(args.previewId); str(args.requestKey); version(args.previewVersion);
      if (!Array.isArray(args.ids) || !args.ids.length || args.ids.length > 25 || new Set(args.ids).size !== args.ids.length) reject();
      args.ids.forEach(str); keys(args.expectedVersions, args.ids);
      if (Object.keys(args.expectedVersions).length !== args.ids.length) reject();
      Object.values(args.expectedVersions).forEach(version);
      const key = JSON.stringify([o, args.requestKey]), fingerprint = digest(args);
      const durable = repo.request?.(o, args.requestKey);
      if (durable) { if (durable.fingerprint !== fingerprint) reject('idempotency_conflict'); return durable.result ?? batch(o, durable.ids.map(id => repo.read(o,id))); }
      const prior = requests.get(key);
      if (prior) { if (prior.fingerprint !== fingerprint) reject('idempotency_conflict'); return prior.promise; }
      const p = previews.get(JSON.stringify([o, args.previewId]));
      if (!p) reject('not_found'); if (p.version !== args.previewVersion) reject('version_conflict');
      if (time() >= p.expiresAt) reject('preview_expired');
      const rows = args.ids.map(id => {
        const saved = p.items.get(id); if (!saved) reject('preview_invalidated');
        const row = repo.read(o, id);
        if (saved.consumed) {
          if (digest(binding(row)) !== saved.binding) reject('preview_invalidated');
          return row;
        }
        if (saved.version !== args.expectedVersions[id] || row.version !== saved.version) reject('version_conflict');
        if (digest(binding(row)) !== saved.binding) reject('preview_invalidated');
        return row;
      });
      // Claim every selected unconsumed item synchronously before the first await.
      const claims = new Map();
      const claimAll = () => {
      for (const row of rows) {
        const saved = p.items.get(row.id); if (saved.consumed) continue;
        repo.validateEntry?.(o, row.entry);
        saved.consumed = true;
        if (blocked(row)) { finish(row, 'held', 'target_write_unknown'); continue; }
        if (locks.has(targetKey(row))) { finish(row, 'held', 'target_busy'); continue; }
        const claim = next(o); change(row, { state: 'applying', claim }); claims.set(row.id, claim);
      }
      previews.set(JSON.stringify([o,args.previewId]), p);
      repo.startRequest?.(o,args.requestKey,fingerprint,args.ids);
      };
      if (repo.atomic) repo.atomic(claimAll); else claimAll();
      await repo.flush?.();
      const run = async () => {
        for (const row of rows) {
          const claim = claims.get(row.id); if (!claim || row.claim !== claim) continue;
          const key = targetKey(row);
          if (locks.has(key)) { finish(row, 'held', 'target_busy'); continue; }
          locks.add(key);
          try { await repo.acquire?.(row); await execute(row, p.items.get(row.id), claim); }
          catch (e) { await repo.refresh?.(row); if (row.claim === claim) { if (row.dispatched) markUnknown(row); else finish(row, 'held', e.message === 'busy' ? 'target_busy' : 'read_failed'); } }
          finally { await repo.release?.(row); locks.delete(key); }
        }
        const response = batch(o, rows); repo.finishRequest?.(o,args.requestKey,response); return response;
      };
      // Defer execution one microtask so the dedup promise exists before callbacks.
      const promise = Promise.resolve().then(run); requests.set(key, { fingerprint, promise }); return promise;
    }),
    retry: asyncOp(async args => {
      const o = owner(args); keys(args, ['ownerId', 'id', 'expectedVersion']); str(args.id); version(args.expectedVersion);
      const row = repo.read(o, args.id, args.expectedVersion);
      if (row.claim || locks.has(targetKey(row))) reject('busy');
      if (row.unresolved) {
        if (!row.access) return result(o, { item: view(row) });
        const claim = next(o); change(row, { claim }); locks.add(targetKey(row));
        try { await repo.acquire?.(row); await execute(row, null, claim, true); }
        catch (e) { await repo.refresh?.(row); if (row.claim === claim) markUnknown(row, 'verification_deferred'); throw e; }
        finally { await repo.release?.(row); locks.delete(targetKey(row)); }
        return result(o, { item: view(row) });
      }
      if (row.state !== 'retry_wait') reject('invalid_state');
      if (time() < row.nextAttemptAt) return result(o, { item: view(row) });
      finish(row, 'pending', 'new_preview_required', { nextAttemptAt: null, dispatched: false });
      return result(o, { item: view(row) });
    }),
    cancel: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'id', 'expectedVersion']); str(args.id); version(args.expectedVersion);
      const row = repo.read(o, args.id, args.expectedVersion);
      if (row.dispatched || row.unresolved) reject('invalid_state');
      if (row.state === 'applied') reject('invalid_state');
      finish(row, 'cancelled'); return result(o, { item: view(row) });
    }),
    interrupt: sync(args => {
      const o = owner(args); keys(args, ['ownerId', 'id', 'expectedVersion']); str(args.id); version(args.expectedVersion);
      const row = repo.read(o, args.id, args.expectedVersion);
      if (!row.claim) reject('invalid_state');
      if (row.dispatched) markUnknown(row, 'interrupted'); else finish(row, 'held', 'interrupted');
      return result(o, { item: view(row) });
    }),
    scheduledRead: asyncOp(async args => {
      const o = owner(args); keys(args, ['ownerId', 'ids', 'expectedVersions']);
      const rows = selection(o, args.ids, args.expectedVersions), values = [];
      for (const row of rows) values.push({ id: row.id, values: await read(row, 'scheduled_read') });
      rows.forEach(row => repo.read(o, row.id, args.expectedVersions[row.id]));
      return result(o, { items: values, dispatched: 0 });
    }),
  };
  return Object.freeze(api);
}
