// Frozen c47d607 query oracle for contract and read-budget comparisons; never imported by runtime.
import { fail } from '../../lib/notion/persistence-core.mjs';
import { currentKstWeekWindow } from '../../lib/home/arrival-window.mjs';

export const categories = [
  'action_required', 'important_information', 'research_insights', 'daily_briefing', 'general', 'promotions',
];

export const fields = `message_id AS messageId,thread_id AS threadId,sender,sender_email AS senderEmail,
  subject,snippet,received_at AS receivedAt,labels_json AS labelsJson,effective_category AS category,
  priority_score AS priorityScore,confidence,reason,acknowledged_at AS acknowledgedAt,
  snoozed_until AS snoozedUntil,hidden_at AS hiddenAt,pinned_at AS pinnedAt`;

// Reuse historical classifications as signal evidence and upgrade only identifiable promotions.
export const effectiveCategory = `CASE
  WHEN instr(labels_json, '"CATEGORY_PROMOTIONS"')>0 THEN 'promotions'
  WHEN category='low_priority' AND (
    instr(labels_json, '"CATEGORY_FORUMS"')>0 OR lower(subject) LIKE '%newsletter%'
    OR lower(subject) LIKE '%digest%' OR lower(subject) LIKE '%weekly update%'
  ) THEN 'promotions' ELSE category END`;

/** Gmail label ids kept on messages: system labels (INBOX, UNREAD, …) and the user's own (Label_123). */
export const LABEL_ID = /^(?:[A-Z_]{2,40}|Label_\d{1,24})$/;
/**
 * scope 'attention' (default): mail classified for attention plus promotions. scope 'inbox' (2026-11-22, user request:
 * "only my Gmail inbox, no deleted mail, by label"): stored messages that are in Gmail's Inbox (INBOX label, never TRASH
 * or SPAM), newest per thread, not hidden or snoozed. Archived mail (no INBOX) and deleted mail are left out.
 * 2026-11-22 (2): attention also needs the INBOX label (archived mail is handled), and scope 'label' (an Inbox label tab)
 * keeps mail outside the Inbox so labels that skip the Inbox (Daily) still list their mail; Trash/Spam never show.
 */
export function cohort(owner, now, window, scope = 'attention') {
  const sql = `WITH thread_latest AS (
    SELECT *, ${effectiveCategory} AS effective_category,
      row_number() OVER (PARTITION BY thread_id ORDER BY received_at DESC,message_id DESC) AS thread_rank
    FROM gmail_attention_messages WHERE user_id=? ${window ? 'AND received_at>=? AND received_at<?' : ''}
  ), cohort AS (
    SELECT * FROM thread_latest WHERE thread_rank=1 AND instr(labels_json, '"TRASH"')=0 AND instr(labels_json, '"SPAM"')=0${scope === 'label' ? '' : ` AND instr(labels_json, '"INBOX"')>0`}${scope === 'attention' ? ` AND (is_attention=1 OR effective_category='promotions')
      AND effective_category<>'low_priority'` : ''} AND hidden_at IS NULL AND (snoozed_until IS NULL OR snoozed_until<=?)
  )`;
  return { sql, args: window ? [owner, window.start, window.end, now] : [owner, now] };
}

function readCursor(raw, status, category, scope = 'attention', label = '') {
  if (!raw || raw.length > 512 || !/^[\w-]+$/.test(raw)) fail('invalid_contract');
  let parts;
  try { parts = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')); }
  catch { fail('invalid_contract'); }
  if (!Array.isArray(parts) || (parts.length !== 4 && parts.length !== 6)) fail('invalid_contract');
  const [at, id, savedStatus, savedCategory, savedScope = 'attention', savedLabel = ''] = parts;
  if (!Number.isSafeInteger(at) || at < 1 || typeof id !== 'string' || !/^[-_A-Za-z0-9]{8,200}$/.test(id)
    || savedStatus !== status || savedCategory !== category || savedScope !== scope || savedLabel !== label) fail('invalid_contract');
  return [at, id];
}

export async function readMailbox(db, owner, now, params) {
  const keys = [...params.keys()];
  if (new Set(keys).size !== keys.length || keys.some(key => !['limit', 'offset', 'range', 'status', 'category', 'cursor', 'scope', 'label'].includes(key))) fail('invalid_contract');
  const legacy = keys.every(key => key === 'limit' || key === 'offset');
  const range = params.get('range') ?? 'week', status = params.get('status') ?? 'all', category = params.get('category') ?? 'all';
  const scope = params.get('scope') ?? 'attention', label = params.get('label') ?? '';
  if (!['attention', 'inbox'].includes(scope) || (params.has('label') && !LABEL_ID.test(label))) fail('invalid_contract');
  const limitRaw = params.get('limit') ?? '50', offsetRaw = params.get('offset') ?? '0';
  const limit = Number(limitRaw), offset = Number(offsetRaw);
  if (!['week', 'all'].includes(range) || !['open', 'all', 'confirmed'].includes(status) || !['all', ...categories].includes(category)
    || !/^\d+$/.test(limitRaw) || limit < 1 || limit > 100 || !/^\d+$/.test(offsetRaw) || offset > 100000
    || (params.has('cursor') && (range !== 'all' || params.has('offset')))
    || (range === 'all' && params.has('offset'))) fail('invalid_contract');
  const cursor = params.has('cursor') ? readCursor(params.get('cursor'), status, category, scope, label) : null;
  const window = range === 'week' ? currentKstWeekWindow(now) : null;
  // A label tab shows that label's mail whether or not it is in the Inbox (Gmail filters often skip the Inbox, e.g. Daily).
  const base = cohort(owner, now, window, scope === 'inbox' && label ? 'label' : scope);
  const filters = ['1=1'];
  if (label) { filters.push('instr(labels_json, ?)>0'); base.args.push(JSON.stringify(label)); }
  if (category !== 'all') {
    filters.push('effective_category=?');
    base.args.push(category);
  } else if (scope !== 'inbox' && (legacy || status !== 'all')) filters.push("effective_category<>'promotions'");
  if (status === 'open') filters.push('acknowledged_at IS NULL');
  if (status === 'confirmed') filters.push('acknowledged_at IS NOT NULL');
  const where = `FROM cohort WHERE ${filters.join(' AND ')}`;
  const order = 'received_at DESC,message_id DESC';
  const scan = window ? '' : ' AND pinned_at IS NULL' + (cursor ? ' AND (received_at,message_id)<(?,?)' : '');
  const statements = [
    db.prepare(`${base.sql} SELECT ${fields} ${where}${scan} ORDER BY ${window ? '(pinned_at IS NOT NULL) DESC,' : ''}${order} LIMIT ? ${window ? 'OFFSET ?' : ''}`)
      .bind(...base.args, ...(cursor ?? []), limit + 1, ...(window ? [offset] : [])),
    db.prepare(`${base.sql} SELECT count(*) AS total,coalesce(sum(acknowledged_at IS NULL),0) AS unconfirmed ${where}`).bind(...base.args),
  ];
  if (!window && !cursor) statements.push(db.prepare(`${base.sql} SELECT ${fields} ${where} AND pinned_at IS NOT NULL ORDER BY ${order}`).bind(...base.args));
  const [items, counts, pinned] = await db.batch(statements);
  const rows = items.results.slice(0, limit);
  const { total, unconfirmed } = counts.results[0];
  const hasMore = items.results.length > limit;
  const last = rows.at(-1);
  const extra = scope !== 'attention' || label ? [scope, label] : [];
  const nextCursor = !window && hasMore ? Buffer.from(JSON.stringify([last.receivedAt, last.messageId, status, category, ...extra])).toString('base64url') : null;
  return {
    rows, pinned: pinned?.results ?? [], legacy,
    summary: { total, unconfirmed, confirmed: total - unconfirmed },
    window: window && { start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString(), timeZone: 'Asia/Seoul' },
    page: window ? { limit, offset, hasMore } : { limit, hasMore, nextCursor },
  };
}

export async function readMailboxSummary(db, owner, now) {
  const { sql, args } = cohort(owner, now, null);
  const { results } = await db.prepare(`${sql} SELECT effective_category AS category, count(*) AS total,
    sum(acknowledged_at IS NULL) AS unconfirmed FROM cohort GROUP BY effective_category`).bind(...args).all();
  const byCategory = Object.fromEntries(categories.map(category => [category, { total: 0, unconfirmed: 0 }]));
  let badge = 0;
  for (const { category, total, unconfirmed } of results) {
    byCategory[category] = { total, unconfirmed };
    if (category !== 'promotions') badge += unconfirmed;
  }
  // The user's own Gmail labels on received mail (newest per thread), for the label tabs (2026-11-22).
  const inbox = cohort(owner, now, null, 'label');
  const labelRows = await db.prepare(`${inbox.sql} SELECT j.value AS id, count(*) AS total, sum(acknowledged_at IS NULL) AS unconfirmed
    FROM cohort, json_each(cohort.labels_json) AS j WHERE j.value LIKE 'Label\\_%' ESCAPE '\\' GROUP BY j.value ORDER BY total DESC`).bind(...inbox.args).all();
  const labels = (labelRows.results ?? []).map(({ id, total, unconfirmed }) => ({ id, total, unconfirmed }));
  return { badge, byCategory, labels };
}
