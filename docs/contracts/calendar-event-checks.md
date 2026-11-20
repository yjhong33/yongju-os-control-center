# Calendar event checks — Implemented (CAL-CHECK-01)

App-only owner records. No event title/body, Google token or Google Calendar write is stored/performed.
Existing verified OIDC identity owns all rows; no userId request parameter is accepted.
Responses are private, no-store. 401 before DB access; foreign-owner records are invisible.

- `GET /api/calendar/checks?from=YYYY-MM-DD&to=YYYY-MM-DD`: inclusive KST dates, both required, max 62 days.
  200 `{ "checks": [{ "date":"2026-11-20", "calendarId":"primary", "eventId":"event-1", "checkedAt":1795161600000 }] }`.
  Empty is `{ "checks": [] }`. Invalid dates, reversed ranges, duplicate/unknown keys: 400 invalid_contract.
- `PUT /api/calendar/checks`: JSON `{ date, calendarId, eventId, done:boolean, clientMutationId }`.
  IDs are nonempty strings <=1024 without control characters. Mutation IDs are 8–128 ASCII letters/digits/_/- (UUID works).
  200 `{ "ok":true,"check":{ "date":"2026-11-20","calendarId":"primary","eventId":"event-1","done":true,"checkedAt":1795161600000 } }`.
  Uncheck returns done:false, checkedAt:null and removes only that owner's exact key.
  Same mutation ID/body returns the original response even after later edits, without reapplying it.
  Reusing an ID with another body: 409 mutation_conflict. Atomic D1 batch prevents partial mutation/data writes.
  Existing origin/SEC-Fetch-Site rules reject cross-site writes with 403 origin_rejected; JSON body size follows the existing API helper.
- Other methods 405. Storage/schema unavailable: 503 storage_unavailable. No automatic retry of non-idempotent input.

## Schema and rollout

Additive `0033_calendar_event_checks.sql`, schema and Drizzle metadata included. **Remote apply is required before this endpoint is enabled in production; not executed here.**
Tables: calendar_event_checks(user_id,date,calendar_id,event_id,checked_at) with composite PK; calendar_event_check_mutations stores only key/hash/response/timestamp to retain idempotency across intervening writes.
No automatic cleanup in this implementation; deleting the mutation ledger prematurely would allow stale retries to replay. Retention is a separate policy decision.
Rollback: disable this route, keep both additive tables and data. Existing provider API and local UI remain unchanged.

## One-time local upload handoff (frontend, not implemented here)

1. After sign-in and successful server GET, read localStorage `yj-event-done` as a JSON map from `date|calendarId|eventId` to a positive finite millisecond timestamp (the current writer prunes old entries after 30 days). Split only unambiguous three-part keys and validate real dates/IDs. Snapshot that local map on-device.
2. Existing local timestamps are only import metadata: PUT does not accept checkedAt, and the server records the upload time. Keep the original timestamp map in the on-device snapshot. Explicitly offer upload for this signed-in owner; do not upload under a different account or on an automatic global event. A missing server key cannot distinguish never-checked from previously-unchecked; preview that conflict and require an explicit choice before importing a stale local true. Preserve server-only checks: upload only local true entries, never blanket false entries.
3. For each accepted entry generate a UUID clientMutationId and persist the entry→mutation ID mapping on-device before PUT. Retry using the same ID until acknowledged; upload in bounded batches.
4. Re-read ranges of at most 62 days and verify each acknowledged key. Mark per-account import complete only after all entries are confirmed; retain failed entries for retry. Never delete the original local map on a partial failure.
5. Calendar ID/event ID may contain delimiters; validate using the original client encoding. Ambiguous keys must be skipped and reported, not guessed. No provider call is needed to upload an opaque local key.

Tests: calendar-checks.test.mjs (concurrent idempotency, uncheck, stale retry, range, owner, 401/origin/validation, Worker dispatcher), migration-metadata.test.mjs.

Account JSON export currently uses its pre-existing fixed table allowlist; it is not expanded here. Calendar checks can be read through this GET in <=62-day ranges. A full account-export extension is a separate integration task.
