import { cleanMailPreview } from './preview-clean.mjs';
import { fail, StoreError, storageError } from '../notion/persistence-core.mjs';
import { unsealGmail } from './crypto.mjs';
import { GMAIL_READ_SCOPE } from './transport.mjs';
import { gmailOriginalUrl } from './links.mjs';
import { classifyAttentionMessage, isEligibleInboxMessage } from './attention-classifier.mjs';
import { currentKstWeekWindow } from '../home/arrival-window.mjs';

const PAGE_SIZE = 20, MIN_SYNC_INTERVAL = 5 * 60_000, MAX_PAGE_TOKEN = 4096;
const json = (value, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
const safeId = value => typeof value === 'string' && /^[-_A-Za-z0-9]{8,200}$/.test(value);
const failCode = error => error instanceof StoreError ? error.message : storageError(error).message;
const isoDay = timestamp => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp));

async function parseBody(request) {
  let body; try { body = await request.json(); } catch { fail('invalid_contract'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail('invalid_contract');
  return body;
}

function publicMessage(row, email) {
  let labels = []; try { labels = JSON.parse(row.labelsJson); } catch { /* Unknown old labels remain empty. */ }
  const preview = cleanMailPreview(row.snippet);
  return {
    id: `mail_${row.messageId}`, messageId: row.messageId, threadId: row.threadId, sender: row.sender, senderEmail: row.senderEmail,
    title: row.subject, subject: row.subject, snippet: preview.text, previewCleaned: preview.removed.count > 0, receivedAt: row.receivedAt, receivedOn: isoDay(row.receivedAt),
    sourceService: 'gmail', originalUrl: gmailOriginalUrl(row.messageId, email), category: row.category, priorityScore: row.priorityScore,
    confidence: row.confidence, reason: row.reason, labels, confirmed: row.acknowledgedAt !== null, confirmedAt: row.acknowledgedAt,
    hidden: row.hiddenAt !== null, snoozedUntil: row.snoozedUntil, pinned: row.pinnedAt !== null, archivedAt: null,
    sourceKind: 'gmail_attention', arrivalAt: row.receivedAt, gmailReadState: labels.includes('UNREAD') ? 'unread' : 'read',
  };
}

export async function handleGmailAttentionRequest({ request, path, owner, user, db, connection, config, transport, now = Date.now }) {
  const key = path.join('/'), method = request.method;
  const handled = key === 'attention' || key === 'attention/sync' || key.startsWith('attention/');
  if (!handled) return null;
  const codeStatus = { unauthenticated: 401, gmail_not_connected: 409, gmail_scope_insufficient: 403, gmail_auth_expired: 401,
    gmail_permission_error: 403, gmail_account_mismatch: 403, gmail_not_configured: 503, gmail_token_unreadable: 503,
    gmail_rate_limited: 429, gmail_network_error: 503, gmail_timeout: 503, gmail_request_rejected: 502, gmail_history_expired: 409,
    gmail_invalid_response: 502, gmail_source_missing: 404, invalid_contract: 400, not_found: 404, origin_rejected: 403,
    storage_unavailable: 503, gmail_unavailable: 503 };
  try {
    if (!owner) fail('unauthenticated');
    const ready = () => {
      if (!connection || connection.state === 'disconnected') fail('gmail_not_connected');
      if (connection.scopes !== GMAIL_READ_SCOPE) fail('gmail_scope_insufficient');
      if (connection.state === 'error' || connection.failure) fail(connection.failure === 'gmail_auth_expired' ? 'gmail_auth_expired' : connection.failure === 'gmail_scope_insufficient' ? 'gmail_scope_insufficient' : 'gmail_not_connected');
      if (!config?.tokenKey) fail('gmail_not_configured');
    };
    const getAccessToken = async () => {
      ready();
      let token; try { token = await transport.refresh(await unsealGmail(connection.token_enc, config.tokenKey, owner)); }
      catch (error) { if (error?.message === 'gmail_auth_expired') await db.prepare("UPDATE gmail_connection SET state='error',failure='gmail_auth_expired' WHERE user_id=? AND generation=?").bind(owner, connection.generation).run(); throw error; }
      if (token.scope && token.scope !== GMAIL_READ_SCOPE) fail('gmail_scope_insufficient');
      if (!token.access_token) fail('gmail_auth_expired');
      const profile = typeof transport.profileDetails === 'function' ? await transport.profileDetails(token.access_token) : { emailAddress: await transport.profile(token.access_token), historyId: null };
      const account = profile.emailAddress;
      if (String(account).toLowerCase() !== String(user.email ?? '').toLowerCase()) fail('gmail_account_mismatch');
      return { accessToken: token.access_token, historyId: typeof profile.historyId === 'string' && /^\d{1,30}$/.test(profile.historyId) ? profile.historyId : null };
    };

    if (key === 'attention' && method === 'GET') {
      const params = new URL(request.url).searchParams;
      if ([...params.keys()].some(k => !['limit', 'offset'].includes(k))) fail('invalid_contract');
      const limitRaw = params.get('limit'), offsetRaw = params.get('offset');
      const limit = limitRaw === null ? 50 : /^\d+$/.test(limitRaw) ? Number(limitRaw) : NaN;
      const offset = offsetRaw === null ? 0 : /^\d+$/.test(offsetRaw) ? Number(offsetRaw) : NaN;
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) fail('invalid_contract');
      const sync = await db.prepare('SELECT last_attempt_at AS lastAttemptAt,last_success_at AS lastSuccessAt,failure_code AS failureCode,page_token AS pageToken,backfill_complete AS backfillComplete,next_allowed_at AS nextAllowedAt FROM gmail_attention_sync WHERE user_id=?').bind(owner).first();
      const window = currentKstWeekWindow(now());
      const base = `WITH thread_latest AS (
        SELECT *, row_number() OVER (PARTITION BY thread_id ORDER BY received_at DESC,message_id DESC) AS thread_rank
        FROM gmail_attention_messages WHERE user_id=? AND received_at>=? AND received_at<?
      ), cohort AS (SELECT * FROM thread_latest WHERE thread_rank=1 AND is_attention=1 AND category<>'promotions' AND hidden_at IS NULL AND (snoozed_until IS NULL OR snoozed_until<=?))`;
      const pageAndCount = await db.batch([
        db.prepare(`${base} SELECT message_id AS messageId,thread_id AS threadId,sender,sender_email AS senderEmail,subject,snippet,received_at AS receivedAt,labels_json AS labelsJson,category,priority_score AS priorityScore,confidence,reason,acknowledged_at AS acknowledgedAt,snoozed_until AS snoozedUntil,hidden_at AS hiddenAt,pinned_at AS pinnedAt FROM cohort ORDER BY (pinned_at IS NOT NULL) DESC,received_at DESC,message_id DESC LIMIT ? OFFSET ?`).bind(owner, window.start, window.end, now(), limit, offset),
        db.prepare(`${base} SELECT count(*) AS total,coalesce(sum(acknowledged_at IS NULL),0) AS unconfirmed FROM cohort`).bind(owner, window.start, window.end, now()),
      ]);
      const rows = pageAndCount[0].results ?? [], total = Number(pageAndCount[1].results?.[0]?.total ?? 0), unconfirmed = Number(pageAndCount[1].results?.[0]?.unconfirmed ?? 0);
      return json({ ok: true, state: connection?.state === 'connected' || connection?.state === 'configured' ? 'connected' : connection?.state ?? 'not_connected',
        items: rows.map(row => publicMessage(row, user.email)), summary: { total, unconfirmed, confirmed: total - unconfirmed },
        window: { start: new Date(window.start).toISOString(), end: new Date(window.end).toISOString(), timeZone: 'Asia/Seoul' },
        page: { limit, offset, hasMore: offset + rows.length < total },
        sync: { lastAttemptAt: sync?.lastAttemptAt ?? null, lastSuccessAt: sync?.lastSuccessAt ?? null, failureCode: sync?.failureCode ?? null,
          backfillComplete: sync?.backfillComplete === 1, moreAvailable: Boolean(sync?.pageToken), nextAllowedAt: sync?.nextAllowedAt ?? null, scope: connection?.scopes === GMAIL_READ_SCOPE ? 'gmail.readonly' : 'none' } });
    }

    if (key === 'attention/sync' && method === 'POST') {
      const body = await parseBody(request); if (Object.keys(body).some(key => key !== 'rescan') || body.rescan !== undefined && body.rescan !== true) fail('invalid_contract'); ready();
      let sync = await db.prepare('SELECT page_token AS pageToken,backfill_complete AS backfillComplete,history_id AS historyId,history_page_token AS historyPageToken,last_success_at AS lastSuccessAt,next_allowed_at AS nextAllowedAt FROM gmail_attention_sync WHERE user_id=?').bind(owner).first();
      if (Number(sync?.nextAllowedAt ?? 0) > now()) return json({ ok: true, state: 'throttled', retryAt: sync.nextAllowedAt, imported: 0, source: 'site_db' });
      if (body.rescan === true) {
        await db.prepare('UPDATE gmail_attention_sync SET page_token=NULL,backfill_complete=0,history_id=NULL,history_page_token=NULL,failure_code=NULL,version=version+1 WHERE user_id=?').bind(owner).run();
        sync = await db.prepare('SELECT page_token AS pageToken,backfill_complete AS backfillComplete,history_id AS historyId,history_page_token AS historyPageToken,last_success_at AS lastSuccessAt,next_allowed_at AS nextAllowedAt FROM gmail_attention_sync WHERE user_id=?').bind(owner).first();
      }
      const startedAt = now();
      const claim = await db.prepare(`INSERT INTO gmail_attention_sync(user_id,last_attempt_at,failure_code,next_allowed_at,version) VALUES(?,?,NULL,?,1)
        ON CONFLICT(user_id) DO UPDATE SET last_attempt_at=excluded.last_attempt_at,failure_code=NULL,next_allowed_at=excluded.next_allowed_at,version=gmail_attention_sync.version+1
        WHERE gmail_attention_sync.next_allowed_at IS NULL OR gmail_attention_sync.next_allowed_at<=? RETURNING user_id`).bind(owner, startedAt, startedAt + MIN_SYNC_INTERVAL, startedAt).first();
      if (!claim) return json({ ok: true, state: 'throttled', retryAt: sync?.nextAllowedAt ?? startedAt + MIN_SYNC_INTERVAL, imported: 0, source: 'site_db' });
      try {
        const { accessToken: token, historyId: profileHistoryId } = await getAccessToken();
        const latest = await transport.listInbox(token, { maxResults: PAGE_SIZE });
        if (!Array.isArray(latest.messages ?? []) || (latest.messages ?? []).length > PAGE_SIZE) fail('gmail_unavailable');
        let backfill = null;
        if (sync?.backfillComplete !== 1) backfill = await transport.listInbox(token, { maxResults: PAGE_SIZE, ...(sync?.pageToken ? { pageToken: sync.pageToken } : {}) });
        if (backfill && (!Array.isArray(backfill.messages ?? []) || (backfill.messages ?? []).length > PAGE_SIZE)) fail('gmail_unavailable');
        let historyPage = null;
        if (sync?.historyId && typeof transport.listHistory === 'function') historyPage = await transport.listHistory(token, sync.historyId, { maxResults: PAGE_SIZE, ...(sync.historyPageToken ? { pageToken: sync.historyPageToken } : {}) });
        if (historyPage && (!Array.isArray(historyPage.history ?? []) || historyPage.history.length > PAGE_SIZE)) fail('gmail_unavailable');
        const stubs = new Map();
        for (const message of [...(latest.messages ?? []), ...(backfill?.messages ?? [])]) if (safeId(message.id)) stubs.set(message.id, message);
        for (const record of historyPage?.history ?? []) for (const change of record.messagesAdded ?? []) if (safeId(change.message?.id)) stubs.set(change.message.id, change.message);
        let stored = 0, excluded = 0, duplicates = 0;
        for (const stub of stubs.values()) {
          const message = await (transport.metadata ?? transport.read)(token, stub.id);
          if (message.id !== stub.id || !isEligibleInboxMessage(message)) { excluded++; continue; }
          const threadId = String(message.threadId ?? stub.threadId ?? '');
          const receivedAt = Number(message.internalDate);
          if (!safeId(threadId) || !Number.isSafeInteger(receivedAt) || receivedAt < 1) { excluded++; continue; }
          const classified = classifyAttentionMessage(message);
          const existing = await db.prepare('SELECT 1 AS found FROM gmail_attention_messages WHERE user_id=? AND message_id=?').bind(owner, stub.id).first();
          await db.prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,message_id) DO UPDATE SET thread_id=excluded.thread_id,sender=excluded.sender,sender_email=excluded.sender_email,
            subject=excluded.subject,snippet=excluded.snippet,received_at=excluded.received_at,labels_json=excluded.labels_json,category=excluded.category,priority_score=excluded.priority_score,
            confidence=excluded.confidence,reason=excluded.reason,is_attention=excluded.is_attention,synced_at=excluded.synced_at`).bind(owner, stub.id, threadId,
              classified.sender, classified.senderEmail, classified.subject, classified.rawSnippet, receivedAt, JSON.stringify(classified.labels), classified.category,
              classified.priorityScore, classified.confidence, classified.reason, classified.isAttention ? 1 : 0, now()).run();
          if (existing) duplicates++; else stored++;
        }
        const nextToken = typeof backfill?.nextPageToken === 'string' && backfill.nextPageToken.length <= MAX_PAGE_TOKEN ? backfill.nextPageToken : null;
        if (backfill?.nextPageToken !== undefined && !nextToken) fail('gmail_unavailable');
        const complete = !backfill || !nextToken;
        const nextHistoryPage = typeof historyPage?.nextPageToken === 'string' && historyPage.nextPageToken.length <= MAX_PAGE_TOKEN ? historyPage.nextPageToken : null;
        if (historyPage?.nextPageToken !== undefined && !nextHistoryPage) fail('gmail_unavailable');
        const savedHistoryId = historyPage && !nextHistoryPage ? (historyPage.historyId ?? profileHistoryId ?? sync?.historyId ?? null) : (sync?.historyId ?? profileHistoryId ?? null);
        const savedHistoryPage = historyPage ? nextHistoryPage : sync?.historyPageToken ?? null;
        await db.prepare(`UPDATE gmail_attention_sync SET page_token=?,backfill_complete=?,history_id=?,history_page_token=?,last_success_at=?,failure_code=NULL,next_allowed_at=?,version=version+1 WHERE user_id=?`)
          .bind(nextToken, complete ? 1 : 0, savedHistoryId, savedHistoryPage, now(), now() + MIN_SYNC_INTERVAL, owner).run();
        await db.prepare('UPDATE gmail_connection SET state=\'connected\',last_read_at=?,failure=NULL WHERE user_id=? AND generation=?').bind(now(), owner, connection.generation).run();
        return json({ ok: true, state: complete ? 'complete' : 'more_available', stored, excluded, duplicates, scanned: stubs.size,
          lastAttemptAt: startedAt, lastSuccessAt: now(), backfillComplete: complete, moreAvailable: !complete, historyUpdated: Boolean(historyPage), source: 'google_remote', bodiesStored: false });
      } catch (error) {
        const code = failCode(error), failedAt = now();
        await db.prepare('UPDATE gmail_attention_sync SET failure_code=?,next_allowed_at=?,version=version+1 WHERE user_id=?').bind(code, failedAt + (code === 'gmail_rate_limited' ? 15 * 60_000 : MIN_SYNC_INTERVAL), owner).run();
        if (['gmail_auth_expired', 'gmail_permission_error', 'gmail_scope_insufficient', 'gmail_account_mismatch'].includes(code)) await db.prepare("UPDATE gmail_connection SET state='error',failure=? WHERE user_id=? AND generation=?").bind(code, owner, connection.generation).run();
        return json({ ok: false, code, lastAttemptAt: startedAt, lastSuccessAt: sync?.lastSuccessAt ?? null, backfillComplete: sync?.backfillComplete === 1 }, codeStatus[code] ?? 503);
      }
    }

    const match = /^attention\/([^/]+)\/(acknowledge|hide|snooze|pin)$/.exec(key);
    if (match && method === 'POST') {
      const messageId = decodeURIComponent(match[1]), action = match[2]; if (!safeId(messageId)) fail('invalid_contract');
      const body = await parseBody(request);
      let result;
      if (action === 'acknowledge') { if (Object.keys(body).length) fail('invalid_contract'); result = await db.prepare('UPDATE gmail_attention_messages SET acknowledged_at=coalesce(acknowledged_at,?) WHERE user_id=? AND message_id=? RETURNING message_id AS messageId').bind(now(), owner, messageId).first(); }
      else if (action === 'hide') { if (Object.keys(body).length) fail('invalid_contract'); result = await db.prepare('UPDATE gmail_attention_messages SET hidden_at=coalesce(hidden_at,?) WHERE user_id=? AND message_id=? RETURNING message_id AS messageId').bind(now(), owner, messageId).first(); }
      else if (action === 'pin') { if (Object.keys(body).some(k => k !== 'pinned') || typeof body.pinned !== 'boolean') fail('invalid_contract'); result = await db.prepare('UPDATE gmail_attention_messages SET pinned_at=? WHERE user_id=? AND message_id=? RETURNING message_id AS messageId').bind(body.pinned ? now() : null, owner, messageId).first(); }
      else { if (Object.keys(body).some(k => k !== 'until') || !Number.isSafeInteger(body.until) || body.until <= now() || body.until > now() + 30 * 86400_000) fail('invalid_contract'); result = await db.prepare('UPDATE gmail_attention_messages SET snoozed_until=? WHERE user_id=? AND message_id=? RETURNING message_id AS messageId').bind(body.until, owner, messageId).first(); }
      if (!result) fail('not_found');
      const saved = await db.prepare('SELECT message_id AS messageId,thread_id AS threadId,sender,sender_email AS senderEmail,subject,snippet,received_at AS receivedAt,labels_json AS labelsJson,category,priority_score AS priorityScore,confidence,reason,acknowledged_at AS acknowledgedAt,snoozed_until AS snoozedUntil,hidden_at AS hiddenAt,pinned_at AS pinnedAt FROM gmail_attention_messages WHERE user_id=? AND message_id=?').bind(owner, messageId).first();
      return json({ ok: true, item: publicMessage(saved, user.email), action });
    }
    return json({ ok: false, code: 'not_found' }, 404);
  } catch (error) { const code = failCode(error); return json({ ok: false, code }, codeStatus[code] ?? 503); }
}
