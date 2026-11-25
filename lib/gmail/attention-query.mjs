import {missingSchema} from '../notion/schema-availability.mjs';
import * as legacy from './attention-legacy-query.mjs';
import { fail } from '../notion/persistence-core.mjs';
import { currentKstWeekWindow } from '../home/arrival-window.mjs';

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

/** Gmail label ids kept on messages. */
export const LABEL_ID = /^(?:[A-Z_]{2,40}|Label_\d{1,24})$/;

// Heads and counter buckets are maintained atomically by migration 0036 triggers.
// A separate weekly projection preserves “latest within week”, including a newer message outside that week.
function bucket(window) { return window?.start ?? 0; }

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

async function readMaterializedMailbox(db, owner, now, params) {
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
  const memberScope = scope === 'inbox' && label ? 'label' : scope;
  const args = [owner, bucket(window), memberScope, label, now];
  const filters = ['h.user_id=?', 'h.window_start=?', 'coalesce(h.snoozed_until,0)<=?'];
  const listArgs = [owner, bucket(window), now];
  filters.push("h.hidden_at IS NULL", "instr(h.labels_json,'\"TRASH\"')=0", "instr(h.labels_json,'\"SPAM\"')=0");
  if (memberScope !== 'label') filters.push("instr(h.labels_json,'\"INBOX\"')>0");
  if (memberScope === 'attention') filters.push("(h.is_attention=1 OR h.effective_category='promotions')","h.effective_category<>'low_priority'");
  if (label) { filters.push('instr(h.labels_json,?)>0'); listArgs.push(JSON.stringify(label)); }
  const countFilters = ['user_id=?', 'window_start=?', 'scope=?', 'label=?', 'snoozed_until<=?'];
  if (category !== 'all') { filters.push('h.effective_category=?'); listArgs.push(category); countFilters.push('category=?'); args.push(category); }
  else if (scope !== 'inbox' && (legacy || status !== 'all')) { filters.push("h.effective_category<>'promotions'"); countFilters.push("category<>'promotions'"); }
  if (status !== 'all') { filters.push('(h.acknowledged_at IS NOT NULL)=?'); listArgs.push(status === 'confirmed' ? 1 : 0); countFilters.push('confirmed=?'); args.push(status === 'confirmed' ? 1 : 0); }
  const where = filters.join(' AND ');
  const order = 'h.received_at DESC,h.message_id DESC';
  const scan = window ? '' : ' AND h.pinned=0' + (cursor ? ' AND (h.received_at,h.message_id)<(?,?)' : '');
  const select = `SELECT ${fields.split(',').map(f => 'h.' + f.trim()).join(',')} FROM gmail_attention_heads h WHERE `;
  const statements = [
    db.prepare(`${select}${where}${scan} ORDER BY ${window ? 'h.pinned DESC,' : ''}${order} LIMIT ? ${window ? 'OFFSET ?' : ''}`)
      .bind(...listArgs, ...(cursor ?? []), limit + 1, ...(window ? [offset] : [])),
    db.prepare(`SELECT coalesce(sum(total),0) AS total,coalesce(sum(CASE WHEN confirmed=0 THEN total ELSE 0 END),0) AS unconfirmed
      FROM gmail_attention_counts WHERE ${countFilters.join(' AND ')}`).bind(...args),
  ];
  if (!window && !cursor) statements.push(db.prepare(`${select}${where} AND h.pinned=1 ORDER BY ${order}`).bind(...listArgs));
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

async function readMaterializedSummary(db, owner, now) {
  const { results } = await db.prepare(`SELECT category,sum(total) AS total,
    sum(CASE WHEN confirmed=0 THEN total ELSE 0 END) AS unconfirmed FROM gmail_attention_counts
    WHERE user_id=? AND window_start=0 AND scope='attention' AND label='' AND snoozed_until<=? GROUP BY category`).bind(owner,now).all();
  const byCategory = Object.fromEntries(categories.map(category => [category, { total: 0, unconfirmed: 0 }]));
  let badge = 0;
  for (const { category, total, unconfirmed } of results) {
    byCategory[category] = { total, unconfirmed };
    if (category !== 'promotions') badge += unconfirmed;
  }
  const labelRows = await db.prepare(`SELECT label AS id,sum(total) AS total,
    sum(CASE WHEN confirmed=0 THEN total ELSE 0 END) AS unconfirmed FROM gmail_attention_counts
    WHERE user_id=? AND window_start=0 AND scope='label_summary' AND label LIKE 'Label\\_%' ESCAPE '\\' AND snoozed_until<=?
    GROUP BY label ORDER BY total DESC,label ASC`).bind(owner,now).all();
  const labels = (labelRows.results ?? []).map(({ id, total, unconfirmed }) => ({ id, total, unconfirmed }));
  return { badge, byCategory, labels };
}

export async function readMailbox(db,owner,now,params) {
  try {return await readMaterializedMailbox(db,owner,now,params);}
  catch(error) {if(!missingSchema(error,['gmail_attention_heads','gmail_attention_counts']))throw error;return legacy.readMailbox(db,owner,now,params);}
}
export async function readMailboxSummary(db,owner,now) {
  try {return await readMaterializedSummary(db,owner,now);}
  catch(error) {if(!missingSchema(error,['gmail_attention_heads','gmail_attention_counts']))throw error;return legacy.readMailboxSummary(db,owner,now);}
}
