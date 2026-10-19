// Local planning only: no transport, credentials, storage, clocks or timers.
export const NOTION_LOCAL_VERSION = '2026-03-11';
const fields = { status: 'status', next_action: 'rich_text', planned_on: 'date' };
const dangerous = new Set(['__proto__', 'prototype', 'constructor']);
const fail = (code = 'invalid_input') => { throw new Error(code); };
function json(value, depth = 0) {
  if (depth > 12) fail();
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (!value || typeof value !== 'object') fail();
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) fail();
  if (Object.getOwnPropertySymbols(value).length) fail();
  if (Array.isArray(value) && (Object.keys(value).length !== value.length || Object.keys(value).some((k, i) => k !== String(i)))) fail();
  for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
    if (dangerous.has(key) || !('value' in d) || (!d.enumerable && !(Array.isArray(value) && key === 'length'))) fail();
    json(d.value, depth + 1);
  }
}
function keys(o, allowed) {
  if (!o || Array.isArray(o) || typeof o !== 'object') fail();
  if (Object.keys(o).some(k => !allowed.includes(k))) fail();
}
function text(v, max = 2000) { if (typeof v !== 'string' || !v.length || v.length > max) fail(); }
function id(v) { if (typeof v !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) fail(); }
function property(v) { text(v, 200); if (dangerous.has(v)) fail(); }
function canonical(v) {
  json(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
function guard(fn) { try { return fn(); } catch { return { ok: false, code: 'invalid_contract', source: 'local_plan' }; } }
function targetCheck(target, ownerId, write = false) {
  keys(target, ['id', 'kind', 'ownerId', 'confirmed', 'readAllowed', 'writeAllowed', 'inTrash', 'dataSourceId']);
  id(target.id); text(ownerId, 200);
  if (target.ownerId !== ownerId || target.confirmed !== true || target.readAllowed !== true || target.inTrash !== false) fail();
  if (!['page', 'data_source'].includes(target.kind)) fail();
  if (write && (target.kind !== 'page' || target.writeAllowed !== true)) fail();
}
function pagination(input) {
  const body = { page_size: input.pageSize ?? 25 };
  if (!Number.isInteger(body.page_size) || body.page_size < 1 || body.page_size > 100) fail();
  if (input.cursor !== undefined) { text(input.cursor, 10000); body.start_cursor = input.cursor; }
  return body;
}
function descriptor(method, path, body) {
  return { ok: true, source: 'local_plan', request: { method, path, headers: { 'Notion-Version': NOTION_LOCAL_VERSION, 'Content-Type': 'application/json' }, ...(body ? { body } : {}) } };
}
function writeBody(input) {
  targetCheck(input.target, input.ownerId, true);
  if (input.userConfirmed !== true) fail();
  keys(input.changes, Object.keys(fields));
  if (!Object.keys(input.changes).length) fail();
  keys(input.mapping, ['ownerId', 'targetId', 'dataSourceId', 'version', 'confirmed', 'properties']);
  const m = input.mapping;
  if (m.ownerId !== input.ownerId || m.targetId !== input.target.id || m.confirmed !== true) fail();
  text(m.version, 200); id(m.dataSourceId);
  if (input.target.dataSourceId !== m.dataSourceId) fail();
  keys(m.properties, Object.keys(fields));
  keys(input.schema, ['dataSourceId', 'properties']);
  if (input.schema.dataSourceId !== m.dataSourceId) fail();
  const properties = {}; const used = new Set();
  for (const [field, value] of Object.entries(input.changes)) {
    const p = m.properties[field]; keys(p, ['id', 'type', 'options']); property(p.id);
    if (p.type !== fields[field] || used.has(p.id)) fail(); used.add(p.id);
    const s = input.schema.properties[p.id]; keys(s, ['type', 'optionIds']);
    if (s.type !== p.type) fail();
    if (field === 'status') {
      text(value, 200); keys(p.options, Object.keys(p.options));
      if (!Object.hasOwn(p.options, value)) fail();
      const optionId = p.options[value]; text(optionId, 200);
      if (!Array.isArray(s.optionIds) || !s.optionIds.includes(optionId)) fail();
      properties[p.id] = { status: { id: optionId } };
    } else if (field === 'next_action') {
      if (typeof value !== 'string' || value.length > 2000) fail();
      properties[p.id] = { rich_text: value ? [{ type: 'text', text: { content: value } }] : [] };
    } else {
      if (value !== null && (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) fail();
      properties[p.id] = { date: value === null ? null : { start: value } };
    }
  }
  return { properties };
}
export function buildNotionRequest(input) {
  return guard(() => {
    json(input); keys(input, ['operation', 'ownerId', 'target', 'pageSize', 'cursor', 'propertyIds', 'query', 'objectKind', 'searchConfirmed', 'changes', 'mapping', 'schema', 'userConfirmed']);
    // Each operation rejects parameters belonging to other operations.
    const common = ['operation', 'ownerId', 'target'];
    const allowed = { query: [...common, 'pageSize', 'cursor', 'propertyIds'], schema: common, page: common,
      search: ['operation', 'ownerId', 'pageSize', 'cursor', 'query', 'objectKind', 'searchConfirmed'],
      update: [...common, 'changes', 'mapping', 'schema', 'userConfirmed'] };
    if (!Object.hasOwn(allowed, input.operation)) fail(); keys(input, allowed[input.operation]);
    if (input.operation === 'search') {
      text(input.ownerId, 200); if (input.searchConfirmed !== true || !['page', 'data_source'].includes(input.objectKind)) fail();
      text(input.query, 200);
      return descriptor('POST', '/v1/search', { ...pagination(input), query: input.query, filter: { property: 'object', value: input.objectKind } });
    }
    targetCheck(input.target, input.ownerId);
    const i = input.target.id;
    if (input.operation === 'update') return descriptor('PATCH', `/v1/pages/${i}`, writeBody(input));
    if (input.operation === 'page') { if (input.target.kind !== 'page') fail(); return descriptor('GET', `/v1/pages/${i}`); }
    if (input.target.kind !== 'data_source') fail();
    if (input.operation === 'schema') return descriptor('GET', `/v1/data_sources/${i}`);
    if (!Array.isArray(input.propertyIds) || !input.propertyIds.length || input.propertyIds.length > 100) fail();
    input.propertyIds.forEach(property);
    const params = new URLSearchParams(); input.propertyIds.forEach(p => params.append('filter_properties[]', p));
    return descriptor('POST', `/v1/data_sources/${i}/query?${params}`, pagination(input));
  });
}
export function compareThreeWay(base, app, notion) {
  return guard(() => {
    const b = canonical(base), a = canonical(app), n = canonical(notion);
    const state = a === b && n === b ? 'unchanged' : a === n ? 'converged' : a === b ? 'import_notion' : n === b ? 'pending' : 'conflict';
    return { ok: true, source: 'local_plan', state };
  });
}
// This snapshot is internal input, not a client token or authorization mechanism.
export function createLocalPreview(input, context) {
  return guard(() => {
    json(context); keys(context, ['itemId', 'base', 'app', 'notion', 'expiresAt']); text(context.itemId, 200);
    if (!Number.isSafeInteger(context.expiresAt) || context.expiresAt < 0) fail();
    const request = buildNotionRequest(input); if (!request.ok || input.operation !== 'update') fail();
    if (canonical(context.app) !== canonical(input.changes)) fail();
    keys(context.base, Object.keys(input.changes)); keys(context.notion, Object.keys(input.changes));
    if (Object.keys(context.base).length !== Object.keys(input.changes).length || Object.keys(context.notion).length !== Object.keys(input.changes).length) fail();
    const states = Object.keys(input.changes).map(k => compareThreeWay(context.base[k], context.app[k], context.notion[k]).state);
    const state = states.includes('conflict') || states.includes('import_notion') ? 'conflict' : states.includes('pending') ? 'pending' : 'converged';
    return { ok: true, source: 'local_plan', state, snapshot: canonical({ input, context }) };
  });
}
export function judgeAfterPreview(preview, input, context, nowMs) {
  return guard(() => {
    json(preview); keys(preview, ['ok', 'source', 'state', 'snapshot']);
    if (preview.ok !== true || preview.source !== 'local_plan' || typeof preview.snapshot !== 'string' || (!Number.isSafeInteger(nowMs) || nowMs < 0)) fail();
    const saved = JSON.parse(preview.snapshot);
    const original = createLocalPreview(saved.input, saved.context);
    if (!original.ok || original.snapshot !== preview.snapshot || original.state !== preview.state) fail();
    const current = createLocalPreview(input, context); if (!current.ok) fail();
    if (nowMs >= saved.context.expiresAt) return { ok: true, source: 'local_plan', state: 'expired' };
    const binding = c => ({ input: c.input, context: { ...c.context, notion: null } });
    if (canonical(binding(saved)) !== canonical(binding({ input, context }))) return { ok: true, source: 'local_plan', state: 'invalidated' };
    if (canonical(context.notion) === canonical(context.app)) return { ok: true, source: 'local_plan', state: 'already_equal' };
    if (canonical(context.notion) !== canonical(saved.context.notion) || preview.state !== 'pending') return { ok: true, source: 'local_plan', state: 'conflict' };
    return { ok: true, source: 'local_plan', state: 'candidate' };
  });
}
export function retryNotionPolicy(input) {
  return guard(() => {
    json(input); keys(input, ['operation', 'status', 'code', 'rateLimitReason', 'retryAfter', 'retryAfterBody', 'transportUnknown', 'retries', 'nowMs', 'jitterMs']);
    if (!['read', 'write'].includes(input.operation) || !Number.isInteger(input.retries) || input.retries < 0 || !Number.isSafeInteger(input.nowMs) || input.nowMs < 0) fail();
    const jitter = input.jitterMs ?? 0; if (!Number.isInteger(jitter) || jitter < 0 || jitter > 250) fail();
    if (input.status !== undefined && (!Number.isInteger(input.status) || input.status < 100 || input.status > 599)) fail();
    let code = 'error', action = 'stop';
    if (input.rateLimitReason === 'public_api_request_blocked' || input.code === 'public_api_request_blocked') code = 'request_blocked';
    else if ([401,403,404].includes(input.status)) code = 'permission_error';
    else if (input.operation === 'write' && (input.transportUnknown === true || [408,409,500,502,503,504].includes(input.status))) { code = 'write_unknown'; action = 'verify_read'; }
    else if ([429,529].includes(input.status)) { code = input.status === 429 ? 'rate_limited' : 'overloaded'; action = 'retry'; }
    else if (input.operation === 'read' && (input.transportUnknown === true || [408,500,502,503,504].includes(input.status))) { code = 'temporary_error'; action = 'retry'; }
    else if ([400,406].includes(input.status)) code = 'schema_error';
    else if (input.status === 409) code = 'conflict';
    if (action === 'retry' && input.retries >= 3) return { ok: true, source: 'local_plan', code, action: 'stop', reason: 'retry_exhausted' };
    if (action !== 'retry') return { ok: true, source: 'local_plan', code, action };
    const raw = input.retryAfter ?? input.retryAfterBody;
    let seconds = 0;
    if (raw !== undefined) { if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return { ok: true, source: 'local_plan', code, action: 'stop', reason: 'invalid_retry_after' }; seconds = Number(raw); }
    const delayMs = Math.max(seconds * 1000, 1000 * 2 ** input.retries) + jitter;
    const nextAttemptAt = input.nowMs + delayMs;
    if (!Number.isSafeInteger(nextAttemptAt)) return { ok: true, source: 'local_plan', code, action: 'stop', reason: 'invalid_retry_after' };
    return { ok: true, source: 'local_plan', code, action, delayMs, nextAttemptAt, retriesRemaining: 3 - input.retries };
  });
}
