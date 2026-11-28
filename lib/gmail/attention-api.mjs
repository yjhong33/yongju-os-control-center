import { mailboxContent } from './attention-content.mjs';
import { cleanMailPreview } from './preview-clean.mjs';
import { fail, StoreError, storageError } from '../notion/persistence-core.mjs';
import { unsealGmail } from './crypto.mjs';
import { GMAIL_MODIFY_SCOPE, GMAIL_READ_SCOPE, isGmailReadScope, normalizeGmailScope } from './transport.mjs';
import { gmailOriginalUrl } from './links.mjs';
import { classifyAttentionMessage, isEligibleInboxMessage } from './attention-classifier.mjs';
import { effectiveCategory, fields, readMailbox, readMailboxSummary } from './attention-query.mjs';
import { googleAccountMatches } from '../oidc/google-account.mjs';

// The app shows only this week's mail (2026-11-25), so the sync keeps a recent window: backfill stops once it reaches
// mail older than RECENT_MS, and the re-check only looks at mail inside it (the (user_id,received_at) index), instead of
// sorting every stored row on each run. Older stored rows are kept untouched.
const RECENT_MS = 14 * 86_400_000;
const RECHECK = 10, PAGE_SIZE = 20, MIN_SYNC_INTERVAL = 5 * 60_000, MAX_PAGE_TOKEN = 4096;
// Cloudflare Workers allow 50 external subrequests per invocation (free plan). A sync used to read metadata for every
// listed message plus 40 re-checks (~65 calls), so once enough mail was stored every sync failed (user report
// 2026-11-22: "Needs Attention doesn't sync"). All Gmail calls of one request now stay within EXTERNAL_BUDGET.
const EXTERNAL_BUDGET = 46, STUB_FRESH = 10 * 60_000, LABEL_SYNC_LIMIT = 20;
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
    title: row.subject, subject: row.subject, snippet: preview.text, previewCleaned: preview.removed.count > 0, dueHint: null, receivedAt: row.receivedAt, receivedOn: isoDay(row.receivedAt),
    sourceService: 'gmail', originalUrl: gmailOriginalUrl(row.messageId, email), category: row.category, priorityScore: row.priorityScore,
    confidence: row.confidence, reason: row.reason, labels, confirmed: row.acknowledgedAt !== null, confirmedAt: row.acknowledgedAt,
    hidden: row.hiddenAt !== null, snoozedUntil: row.snoozedUntil, pinned: row.pinnedAt !== null, archivedAt: null,
    sourceKind: 'gmail_attention', arrivalAt: row.receivedAt, gmailReadState: labels.includes('UNREAD') ? 'unread' : 'read',
  };
}

function findMessage(db, owner, messageId) {
  return db.prepare(`SELECT ${fields.replace('effective_category', `(${effectiveCategory})`)}
    FROM gmail_attention_messages WHERE user_id=? AND message_id=?`).bind(owner, messageId).first();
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
      if (!isGmailReadScope(connection.scopes)) fail('gmail_scope_insufficient');
      if (connection.failure === 'gmail_account_mismatch') fail('gmail_account_mismatch');
      if (connection.state === 'error' || connection.failure) fail(connection.failure === 'gmail_auth_expired' ? 'gmail_auth_expired' : connection.failure === 'gmail_scope_insufficient' ? 'gmail_scope_insufficient' : 'gmail_not_connected');
      if (!config?.tokenKey) fail('gmail_not_configured');
    };
    const getAccessToken = async () => {
      ready();
      let token; try { token = await transport.refresh(await unsealGmail(connection.token_enc, config.tokenKey, owner)); }
      catch (error) { if (error?.message === 'gmail_auth_expired') await db.prepare("UPDATE gmail_connection SET state='error',failure='gmail_auth_expired' WHERE user_id=? AND generation=?").bind(owner, connection.generation).run(); throw error; }
      if (token.scope && !normalizeGmailScope(token.scope)) fail('gmail_scope_insufficient');
      if (!token.access_token) fail('gmail_auth_expired');
      const profile = typeof transport.profileDetails === 'function' ? await transport.profileDetails(token.access_token) : { emailAddress: await transport.profile(token.access_token), historyId: null };
      const account = profile.emailAddress;
      if (!googleAccountMatches(user, account)) fail('gmail_account_mismatch');
      return { accessToken: token.access_token, historyId: typeof profile.historyId === 'string' && /^\d{1,30}$/.test(profile.historyId) ? profile.historyId : null };
    };

    if (key === 'attention/summary' && method === 'GET') {
      if (new URL(request.url).search) fail('invalid_contract');
      if (!connection || connection.state === 'disconnected') {
        return json({ ok: true, state: 'not_connected', badge: 0, byCategory: {} });
      }
      if (connection.failure === 'gmail_account_mismatch') fail('gmail_account_mismatch');
      const summary = await readMailboxSummary(db, owner, now());
      const sync = await db.prepare(`SELECT last_success_at AS lastSuccessAt,failure_code AS failureCode,
        page_token AS pageToken FROM gmail_attention_sync WHERE user_id=?`).bind(owner).first();
      return json({ ok: true, state: connection.state === 'configured' ? 'connected' : connection.state, ...summary,
        canDelete: connection.scopes === GMAIL_MODIFY_SCOPE,
        sync: { lastSuccessAt: sync?.lastSuccessAt ?? null, failureCode: sync?.failureCode ?? null, moreAvailable: Boolean(sync?.pageToken) } });
    }

    if (key === 'attention' && method === 'GET') {
      if (connection?.failure === 'gmail_account_mismatch') fail('gmail_account_mismatch');
      const listing = await readMailbox(db, owner, now(), new URL(request.url).searchParams);
      const sync = await db.prepare('SELECT last_attempt_at AS lastAttemptAt,last_success_at AS lastSuccessAt,failure_code AS failureCode,page_token AS pageToken,backfill_complete AS backfillComplete,next_allowed_at AS nextAllowedAt FROM gmail_attention_sync WHERE user_id=?').bind(owner).first();
      return json({ ok: true, state: connection?.state === 'connected' || connection?.state === 'configured' ? 'connected' : connection?.state ?? 'not_connected',
        items: listing.rows.map(row => publicMessage(row, user.email)),
        ...(!listing.legacy && { pinned: listing.pinned.map(row => publicMessage(row, user.email)) }),
        summary: listing.summary, window: listing.window, page: listing.page,
        sync: { lastAttemptAt: sync?.lastAttemptAt ?? null, lastSuccessAt: sync?.lastSuccessAt ?? null, failureCode: sync?.failureCode ?? null,
          backfillComplete: sync?.backfillComplete === 1, moreAvailable: Boolean(sync?.pageToken), nextAllowedAt: sync?.nextAllowedAt ?? null, scope: connection?.scopes === GMAIL_READ_SCOPE ? 'gmail.readonly' : connection?.scopes === GMAIL_MODIFY_SCOPE ? 'gmail.modify' : 'none' } });
    }

    if (key === 'attention/sync' && method === 'POST') {
      const body = await parseBody(request); if (Object.keys(body).some(key => key !== 'rescan') || body.rescan !== undefined && body.rescan !== true) fail('invalid_contract');
      // A connection problem (expired grant, wrong scope) used to fail here without a trace, so the mailbox kept saying
      // "synced Thu". Record it so the header can say Sync failed.
      try { ready(); }
      catch (error) {
        if (connection && connection.state !== 'disconnected') await db.prepare(`INSERT INTO gmail_attention_sync(user_id,last_attempt_at,failure_code,version) VALUES(?,?,?,1)
          ON CONFLICT(user_id) DO UPDATE SET last_attempt_at=excluded.last_attempt_at,failure_code=excluded.failure_code,version=gmail_attention_sync.version+1`).bind(owner, now(), failCode(error)).run().catch(() => null);
        throw error;
      }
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
        // Work in priority order within the call budget: new mail (latest, history, then backfill), then listed mail not
        // read for STUB_FRESH, then the oldest-checked stored rows. Backfill and history only advance when all their new
        // mail was read, so nothing is skipped when the budget runs out.
        let budget = EXTERNAL_BUDGET - 3 - (backfill ? 1 : 0) - (historyPage ? 1 : 0);
        const latestIds = (latest.messages ?? []).filter(m => safeId(m.id)).map(m => m.id);
        const historyIds = (historyPage?.history ?? []).flatMap(record => (record.messagesAdded ?? []).map(change => change.message?.id)).filter(safeId);
        const backfillIds = (backfill?.messages ?? []).filter(m => safeId(m.id)).map(m => m.id);
        const stubs = new Map();
        for (const message of [...(latest.messages ?? []), ...(backfill?.messages ?? [])]) if (safeId(message.id)) stubs.set(message.id, message);
        for (const record of historyPage?.history ?? []) for (const change of record.messagesAdded ?? []) if (safeId(change.message?.id)) stubs.set(change.message.id, change.message);
        const known = new Map(), receivedOf = new Map();
        const allIds = [...stubs.keys()];
        for (let i = 0; i < allIds.length; i += 50) {
          const part = allIds.slice(i, i + 50);
          const rows = await db.prepare(`SELECT message_id AS messageId, synced_at AS syncedAt, received_at AS receivedAt FROM gmail_attention_messages WHERE user_id=? AND message_id IN (${part.map(() => '?').join(',')})`).bind(owner, ...part).all();
          for (const row of rows.results ?? []) { known.set(row.messageId, Number(row.syncedAt ?? 0)); receivedOf.set(row.messageId, Number(row.receivedAt ?? 0)); }
        }
        const order = [...new Set([...latestIds, ...historyIds, ...backfillIds])];
        const queue = [...order.filter(id => !known.has(id)), ...order.filter(id => known.has(id) && known.get(id) < now() - STUB_FRESH)];
        const read = new Set();
        // Mail deleted, trashed or marked spam in Gmail after it was stored leaves Attention (2026-11-12). The stored row is
        // kept and only marked hidden (the existing hidden_at), so nothing is deleted here and a rescan can't resurrect it.
        const gone = new Set();
        for (const record of historyPage?.history ?? []) {
          for (const change of record.messagesDeleted ?? []) if (safeId(change.message?.id)) gone.add(change.message.id);
          for (const change of record.labelsAdded ?? []) if (safeId(change.message?.id) && (change.labelIds ?? []).some(label => label === 'TRASH' || label === 'SPAM')) gone.add(change.message.id);
        }
        const readMetadata = async id => {
          budget--;
          try { return await transport.metadata(token, id); }
          catch (error) { if (error?.message === 'gmail_source_missing') return null; throw error; }
        };
        let stored = 0, excluded = 0, duplicates = 0, removed = 0;
        for (const id of queue) {
          if (gone.has(id)) { read.add(id); continue; }
          if (budget <= 0) break;
          const stub = stubs.get(id);
          const message = await readMetadata(stub.id);
          read.add(id);
          if (!message) { gone.add(stub.id); excluded++; continue; }
          if (message.id !== stub.id || !isEligibleInboxMessage(message)) { if (message.id === stub.id) gone.add(stub.id); excluded++; continue; }
          const threadId = String(message.threadId ?? stub.threadId ?? '');
          const receivedAt = Number(message.internalDate);
          if (Number.isSafeInteger(receivedAt) && receivedAt > 0) receivedOf.set(stub.id, receivedAt);
          if (!safeId(threadId) || !Number.isSafeInteger(receivedAt) || receivedAt < 1) { excluded++; continue; }
          const classified = classifyAttentionMessage(message);
          const existing = known.has(stub.id);
          await db.prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,message_id) DO UPDATE SET thread_id=excluded.thread_id,sender=excluded.sender,sender_email=excluded.sender_email,
            subject=excluded.subject,snippet=excluded.snippet,received_at=excluded.received_at,labels_json=excluded.labels_json,category=excluded.category,priority_score=excluded.priority_score,
            confidence=excluded.confidence,reason=excluded.reason,is_attention=excluded.is_attention,synced_at=excluded.synced_at`).bind(owner, stub.id, threadId,
              classified.sender, classified.senderEmail, classified.subject, classified.rawSnippet, receivedAt, JSON.stringify(classified.labels), classified.category,
              classified.priorityScore, classified.confidence, classified.reason, classified.isAttention ? 1 : 0, now()).run();
          if (existing) duplicates++; else stored++;
        }
        const allRead = ids => ids.every(id => read.has(id));
        const backfillDone = allRead(backfillIds.filter(id => !known.has(id)));
        const historyDone = allRead(historyIds.filter(id => !known.has(id)));
        // Re-check a few still-visible stored rows each run, least recently checked first, so mail removed in Gmail before
        // this history window (or while history was unavailable) also leaves Attention over the next syncs.
        const recheck = budget > 0 ? await db.prepare(`SELECT message_id AS messageId FROM gmail_attention_messages WHERE user_id=? AND received_at>=? AND hidden_at IS NULL
          ORDER BY synced_at ASC, message_id ASC LIMIT ?`).bind(owner, now() - RECENT_MS, Math.min(RECHECK, budget + 20)).all() : { results: [] };
        for (const { messageId } of recheck.results ?? []) {
          if (budget <= 0) break;
          if (stubs.has(messageId) || gone.has(messageId) || !safeId(messageId)) continue;
          const message = await readMetadata(messageId);
          if (!message || (message.id === messageId && !isEligibleInboxMessage(message))) { gone.add(messageId); continue; }
          const labels = [...new Set((Array.isArray(message.labelIds) ? message.labelIds : []).filter(x => typeof x === 'string' && /^(?:[A-Z_]+|Label_\d{1,24})$/.test(x)).slice(0, 40))].sort();
          await db.prepare('UPDATE gmail_attention_messages SET labels_json=?,synced_at=? WHERE user_id=? AND message_id=?').bind(JSON.stringify(labels), now(), owner, messageId).run();
        }
        for (const messageId of gone) {
          const hidden = await db.prepare('UPDATE gmail_attention_messages SET hidden_at=?,synced_at=? WHERE user_id=? AND message_id=? AND hidden_at IS NULL RETURNING message_id').bind(now(), now(), owner, messageId).first();
          if (hidden) removed++;
        }
        let nextToken = typeof backfill?.nextPageToken === 'string' && backfill.nextPageToken.length <= MAX_PAGE_TOKEN ? backfill.nextPageToken : null;
        if (backfill?.nextPageToken !== undefined && !nextToken) fail('gmail_unavailable');
        let complete = !backfill || !nextToken;
        // Listing is newest first: once this page reached mail older than the recent window, older pages are not needed.
        if (backfill && backfillDone && backfillIds.some(id => receivedOf.has(id) && receivedOf.get(id) < now() - RECENT_MS)) { nextToken = null; complete = true; }
        // Out of budget before every new backfill message was read: stay on this page for the next run.
        if (backfill && !backfillDone) { nextToken = sync?.pageToken ?? null; complete = false; }
        const nextHistoryPage = typeof historyPage?.nextPageToken === 'string' && historyPage.nextPageToken.length <= MAX_PAGE_TOKEN ? historyPage.nextPageToken : null;
        if (historyPage?.nextPageToken !== undefined && !nextHistoryPage) fail('gmail_unavailable');
        const advanceHistory = historyPage && historyDone;
        const savedHistoryId = advanceHistory && !nextHistoryPage ? (historyPage.historyId ?? profileHistoryId ?? sync?.historyId ?? null) : (sync?.historyId ?? profileHistoryId ?? null);
        const savedHistoryPage = advanceHistory ? nextHistoryPage : sync?.historyPageToken ?? null;
        await db.prepare(`UPDATE gmail_attention_sync SET page_token=?,backfill_complete=?,history_id=?,history_page_token=?,last_success_at=?,failure_code=NULL,next_allowed_at=?,version=version+1 WHERE user_id=?`)
          .bind(nextToken, complete ? 1 : 0, savedHistoryId, savedHistoryPage, now(), now() + MIN_SYNC_INTERVAL, owner).run();
        await db.prepare('UPDATE gmail_connection SET state=\'connected\',last_read_at=?,failure=NULL WHERE user_id=? AND generation=?').bind(now(), owner, connection.generation).run();
        return json({ ok: true, state: complete ? 'complete' : 'more_available', stored, excluded, duplicates, removed, scanned: stubs.size,
          lastAttemptAt: startedAt, lastSuccessAt: now(), backfillComplete: complete, moreAvailable: !complete, historyUpdated: Boolean(historyPage), source: 'google_remote', bodiesStored: false });
      } catch (error) {
        const code = failCode(error), failedAt = now();
        await db.prepare('UPDATE gmail_attention_sync SET failure_code=?,next_allowed_at=?,version=version+1 WHERE user_id=?').bind(code, failedAt + (code === 'gmail_rate_limited' ? 15 * 60_000 : MIN_SYNC_INTERVAL), owner).run();
        if (['gmail_auth_expired', 'gmail_permission_error', 'gmail_scope_insufficient', 'gmail_account_mismatch'].includes(code)) await db.prepare("UPDATE gmail_connection SET state='error',failure=? WHERE user_id=? AND generation=?").bind(code, owner, connection.generation).run();
        return json({ ok: false, code, lastAttemptAt: startedAt, lastSuccessAt: sync?.lastSuccessAt ?? null, backfillComplete: sync?.backfillComplete === 1 }, codeStatus[code] ?? 503);
      }
    }

    const content = /^attention\/([^/]+)\/content$/.exec(key);
    if (content && method === 'GET') {
      if (!safeId(content[1]) || new URL(request.url).search) fail('invalid_contract');
      const saved = await findMessage(db, owner, content[1]);
      if (!saved) fail('not_found');
      const { accessToken } = await getAccessToken();
      const hideGone = () => db.prepare('UPDATE gmail_attention_messages SET hidden_at=coalesce(hidden_at,?) WHERE user_id=? AND message_id=?').bind(now(), owner, saved.messageId).run();
      let message;
      try { message = await transport.read(accessToken, saved.messageId); }
      catch (error) { if (error?.message === 'gmail_source_missing') await hideGone(); throw error; }
      if (message?.id === saved.messageId && Array.isArray(message.labelIds) && message.labelIds.some(label => label === 'TRASH' || label === 'SPAM')) { await hideGone(); fail('gmail_source_missing'); }
      if (message?.id !== saved.messageId || !message.payload) fail('gmail_invalid_response');
      return json(mailboxContent(message, publicMessage(saved, user.email), user.email));
    }

    // Delete from the app (2026-11-12, user request): moves the mail to Gmail's Trash (restorable in Gmail for 30 days)
    // and hides it here. Needs the opt-in gmail.modify grant; with read-only access it answers gmail_scope_insufficient.
    // On-view check (2026-11-22): the mails on screen are re-read from Gmail so mail deleted, archived or relabelled there
    // leaves the Inbox list now instead of waiting for the background re-check. Rows checked within 30 minutes are skipped.
    if (key === 'attention/recheck' && method === 'POST') {
      const body = await parseBody(request);
      if (Object.keys(body).some(k => k !== 'messageIds') || !Array.isArray(body.messageIds) || body.messageIds.length > 20 || !body.messageIds.every(safeId)) fail('invalid_contract');
      const ids = [...new Set(body.messageIds)];
      const due = [];
      for (const messageId of ids) {
        const row = await db.prepare('SELECT synced_at AS syncedAt FROM gmail_attention_messages WHERE user_id=? AND message_id=? AND hidden_at IS NULL').bind(owner, messageId).first();
        if (row && !(row.syncedAt > now() - 30 * 60_000)) due.push(messageId);
      }
      if (!due.length) return json({ ok: true, checked: 0, removed: [], gone: [] });
      const { accessToken } = await getAccessToken();
      const removedIds = [], goneIds = [];
      for (const messageId of due) {
        let message = null;
        try { message = await transport.metadata(accessToken, messageId); }
        catch (error) { if (error?.message !== 'gmail_source_missing') throw error; }
        if (!message || (message.id === messageId && !isEligibleInboxMessage(message))) {
          await db.prepare('UPDATE gmail_attention_messages SET hidden_at=coalesce(hidden_at,?),synced_at=? WHERE user_id=? AND message_id=?').bind(now(), now(), owner, messageId).run();
          removedIds.push(messageId); goneIds.push(messageId); continue;
        }
        const labels = [...new Set((Array.isArray(message.labelIds) ? message.labelIds : []).filter(x => typeof x === 'string' && /^(?:[A-Z_]+|Label_\d{1,24})$/.test(x)).slice(0, 40))].sort();
        await db.prepare('UPDATE gmail_attention_messages SET labels_json=?,synced_at=? WHERE user_id=? AND message_id=?').bind(JSON.stringify(labels), now(), owner, messageId).run();
        if (!labels.includes('INBOX')) removedIds.push(messageId); // archived in Gmail: kept, but not in the Inbox list
      }
      // removed: leaves the Inbox list (gone or archived); gone: deleted/trashed, leaves every list including label tabs.
      return json({ ok: true, checked: due.length, removed: removedIds, gone: goneIds });
    }

    // Label tab (2026-11-22, user: "the Daily label isn't there"): Attention sync reads the Inbox only, so labels whose
    // Gmail filter skips the Inbox were never stored. Opening a label tab reads that label's newest page and stores the
    // mail not yet stored (metadata only, same classification). Mail outside the Inbox never counts for attention.
    // Gmail calls: refresh + profile + 1 list + at most LABEL_SYNC_LIMIT metadata reads.
    if (key === 'attention/label-sync' && method === 'POST') {
      const body = await parseBody(request);
      if (Object.keys(body).some(k => k !== 'labelId') || typeof body.labelId !== 'string' || !/^Label_\d{1,24}$/.test(body.labelId)) fail('invalid_contract');
      const { accessToken } = await getAccessToken();
      const page = await transport.listUserLabel(accessToken, body.labelId, { maxResults: LABEL_SYNC_LIMIT });
      const ids = [...new Set((Array.isArray(page?.messages) ? page.messages : []).map(m => m?.id).filter(safeId))].slice(0, LABEL_SYNC_LIMIT);
      const known = new Set();
      if (ids.length) {
        const rows = await db.prepare(`SELECT message_id AS messageId FROM gmail_attention_messages WHERE user_id=? AND message_id IN (${ids.map(() => '?').join(',')})`).bind(owner, ...ids).all();
        for (const row of rows.results ?? []) known.add(row.messageId);
      }
      let stored = 0;
      for (const id of ids.filter(id => !known.has(id))) {
        let message = null;
        try { message = await transport.metadata(accessToken, id); } catch (error) { if (error?.message !== 'gmail_source_missing') throw error; }
        if (!message || message.id !== id || !isEligibleInboxMessage(message)) continue;
        const threadId = String(message.threadId ?? ''), receivedAt = Number(message.internalDate);
        if (!safeId(threadId) || !Number.isSafeInteger(receivedAt) || receivedAt < 1) continue;
        const c = classifyAttentionMessage(message);
        const inserted = await db.prepare(`INSERT INTO gmail_attention_messages(user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,synced_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,message_id) DO NOTHING RETURNING message_id`).bind(owner, id, threadId, c.sender, c.senderEmail, c.subject, c.rawSnippet,
            receivedAt, JSON.stringify(c.labels), c.category, c.priorityScore, c.confidence, c.reason, c.isAttention ? 1 : 0, now()).first();
        if (inserted) stored++;
      }
      return json({ ok: true, labelId: body.labelId, listed: ids.length, stored });
    }

    const trash = /^attention\/([^/]+)\/(trash|untrash)$/.exec(key);
    if (trash && method === 'POST') {
      const body = await parseBody(request); if (Object.keys(body).length) fail('invalid_contract');
      const messageId = decodeURIComponent(trash[1]); if (!safeId(messageId)) fail('invalid_contract');
      const saved = await findMessage(db, owner, messageId); if (!saved) fail('not_found');
      if (connection?.scopes !== GMAIL_MODIFY_SCOPE) fail('gmail_scope_insufficient');
      const { accessToken } = await getAccessToken();
      if (trash[2] === 'untrash') {
        // Undo right after a delete: back from Gmail's Trash and back into Attention.
        await transport.untrash(accessToken, messageId);
        await db.prepare('UPDATE gmail_attention_messages SET hidden_at=NULL,synced_at=? WHERE user_id=? AND message_id=?').bind(now(), owner, messageId).run();
        return json({ ok: true, action: 'untrash', item: publicMessage(await findMessage(db, owner, messageId), user.email) });
      }
      try { await transport.trash(accessToken, messageId); }
      catch (error) { if (error?.message !== 'gmail_source_missing') throw error; }
      await db.prepare('UPDATE gmail_attention_messages SET hidden_at=coalesce(hidden_at,?),synced_at=? WHERE user_id=? AND message_id=?').bind(now(), now(), owner, messageId).run();
      return json({ ok: true, action: 'trash', item: publicMessage(await findMessage(db, owner, messageId), user.email) });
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
      const saved = await findMessage(db, owner, messageId);
      return json({ ok: true, item: publicMessage(saved, user.email), action });
    }
    return json({ ok: false, code: 'not_found' }, 404);
  } catch (error) { const code = failCode(error); return json({ ok: false, code }, codeStatus[code] ?? 503); }
}
