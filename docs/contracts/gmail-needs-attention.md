# Gmail Needs Attention contract

Status: implementation and synthetic Gmail/D1 integration tests pass on `codex/gmail-attention`, based on production source commit `31379b8fcfbd8a62ad0f83ec9324a23ec56618cd`. Migration 0027–0028 are additive and have passed an isolated restore drill using the current production export. Production migration, Worker deployment, and authenticated live-mail verification are pending release gates. Gmail scope remains the existing exact `gmail.readonly`; no OAuth scope expansion or LLM call is added.

## Cause and scope

The existing `POST /api/gmail/sync` path in `lib/gmail/api.mjs` collects only exact `Study` and `Daily` labels and searches a fixed Lam/Daily subject query with five results per label per invocation. The user-label workspace path reads only labels explicitly selected and linked to projects. The scheduled Worker path continues the Daily/Study learning pipeline. Home's existing `GET /api/library?view=attention` reads already-saved library records for the current Asia/Seoul week; it does not search Gmail. A McKinsey message outside those labels or title terms is not requested from Gmail, and so it never reaches classification or Home.

The new metadata inbox is independent of project-label imports. It lists Gmail messages with the fixed Gmail query `-in:spam -in:trash -in:sent -in:drafts`, `includeSpamTrash=false`, no user-label restriction, and page tokens. Sent, draft, Spam, and Trash messages are excluded. Promotions/forums are still collected; low-priority rules decide whether they surface. A standard `gmail.readonly` grant is reused.

## Read and sync endpoints

All paths below are served through `app/api/gmail/[[...path]]/route.ts` and `lib/gmail/api.mjs`. The existing authenticated Google OIDC session supplies `user_id`; all D1 reads and writes bind that user. Responses are private/no-store.

`GET /api/gmail/attention?limit=100&offset=0` returns current-week Asia/Seoul attention rows, with the latest message per Gmail thread. Thread-level repetition is collapsed for display; each Gmail message remains keyed independently in D1. Snoozed and hidden items are omitted. Confirmed rows remain visible during the current week, preserving the distinction between Gmail Read and Curlio acknowledged state.

```json
{
  "ok": true,
  "state": "connected",
  "items": [{
    "id": "mail_18f0abc123",
    "messageId": "18f0abc123",
    "threadId": "18f0thread99",
    "sender": "McKinsey Insights",
    "senderEmail": "insights@example.test",
    "title": "Industry outlook: semiconductor manufacturing",
    "snippet": "A short Gmail-provided preview, truncated to 240 characters.",
    "receivedAt": 1794114000000,
    "receivedOn": "2026-11-08",
    "sourceService": "gmail",
    "originalUrl": "https://mail.google.com/mail/?authuser=owner%40example.test#all/18f0abc123",
    "category": "research_insights",
    "priorityScore": 68,
    "confidence": 96,
    "reason": "McKinsey source or subject is treated as research; it is not classified as a reply request.",
    "labels": ["INBOX", "UNREAD"],
    "gmailReadState": "unread",
    "confirmed": false,
    "confirmedAt": null,
    "pinned": false,
    "hidden": false,
    "snoozedUntil": null,
    "sourceKind": "gmail_attention",
    "arrivalAt": 1794114000000
  }],
  "summary": { "total": 1, "unconfirmed": 1, "confirmed": 0 },
  "window": { "start": "2026-11-01T15:00:00.000Z", "end": "2026-11-08T15:00:00.000Z", "timeZone": "Asia/Seoul" },
  "page": { "limit": 100, "offset": 0, "hasMore": false },
  "sync": { "lastAttemptAt": 1794114000000, "lastSuccessAt": 1794114000000, "failureCode": null, "backfillComplete": false, "moreAvailable": true, "nextAllowedAt": 1794114300000, "scope": "gmail.readonly" }
}
```

`POST /api/gmail/attention/sync` with `{}` checks the newest page, continues one older page during initial backfill, and applies a Gmail History delta from the saved History ID. The initial backfill processes 20 messages per page; the five-minute cooldown and D1 atomic claim prevent overlapping checks. `GmailAutoSync` calls it on the same five-minute foreground cadence as existing Gmail refresh. The task-local “Sync now” button calls the same endpoint. The API returns counts and cursor status, never message bodies:

```json
{
  "ok": true,
  "state": "more_available",
  "stored": 18,
  "excluded": 0,
  "duplicates": 22,
  "scanned": 40,
  "lastAttemptAt": 1794114000000,
  "lastSuccessAt": 1794114000000,
  "backfillComplete": false,
  "moreAvailable": true,
  "historyUpdated": true,
  "source": "google_remote",
  "bodiesStored": false
}
```

The new schema maintains latest-page/backfill and Gmail History cursors per user. A `gmail_history_expired` response requires `POST /api/gmail/attention/sync` with `{ "rescan": true }`; this restarts metadata scanning without clearing saved acknowledgement, hide, pin, or snooze state. The existing `GET /api/gmail/status` still reports OAuth connection and recovery failures; attention sync failures and last success are returned in the `sync` member above.

## Classification and display rules

`lib/gmail/attention-classifier.mjs` uses sender/header, subject, Gmail labels, and the short snippet. Its sources are marked as rules, never AI. It recognizes the existing observed Curlio Daily subject family; explicit reply/approval/submission/deadline language is `action_required`; industry/research signals or McKinsey metadata are `research_insights`; Gmail Important/Starred without a stronger signal is `important_information`; unread regular mail is `general`; clear automation or unrelated promotions/newsletters stay in the collection ledger as `low_priority` but are not exposed. Newsletters are not excluded by category. McKinsey is not an allow-listed sender; the explicit brand token only selects the Research category and never implies a reply request.

Home combines the existing saved-material list with `/api/gmail/attention`. Filters are All, Action Required, Research & Insights, and Daily Briefing. Cards show sender, title, KST receipt time, short preview, rule rationale, type, Gmail Read state, Curlio confirmation state, and Gmail original link. The action buttons acknowledge, snooze for one day, pin/unpin, or hide. These actions update only Curlio's D1 metadata. They never mark Gmail read, archive, delete, or alter a Gmail label. Acknowledged messages remain in the current-week list and can still be opened in Gmail.

## Schema and privacy

`drizzle/0027_gmail_attention_inbox.sql` adds `gmail_attention_messages` and `gmail_attention_sync`, both owner scoped to `gmail_connection`; `drizzle/0028_gmail_attention_history_cursor.sql` adds the two history-cursor columns to the new sync table. Message ID is unique per user; thread and attention/date indexes support display. Both migrations are additive and do not edit existing tables or rows. The previous export restored into isolated SQLite; all 72 pre-existing tables and 1,156 rows stayed the same after applying 0027–0028, `integrity_check` returned `ok`, and `foreign_key_check` returned zero violations.

Only sender/header metadata, Gmail snippet (max 240 characters), timestamps, labels, classification scores/reason, and Curlio action state are stored. No `format=full` request or email body persistence is used on the attention path. OAuth refresh token stays encrypted in the existing user-owned connection. No AI/LLM calls were added. Production apply/deploy status and current backup hash are recorded in `docs/results/GMAIL-NEEDS-ATTENTION.md` after release gates complete.

## Verification scope

`tests/gmail-attention.test.mjs` uses synthetic Gmail responses and migrated isolated D1. It covers general mail, McKinsey-equivalent research newsletter, Daily preservation, promotions/Spam/Sent filters, fixed query, labels and pagination, history deltas, dedupe, thread grouping, owner isolation, acknowledgement, pin, snooze, hide and read-state independence. It does not claim a real McKinsey message was present in the connected mailbox. Authenticated production verification requires a real user session; production user data must not be used for synthetic writes.
