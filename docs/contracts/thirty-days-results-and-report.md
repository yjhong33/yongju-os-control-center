# C3–C5 / N3 implementation notes

Authoritative handoff: `docs/contracts/thirty-days-day30-and-project-progress.md`, received from Claude at `2bf502d` (2026-11-26).

## C3 — reasons, note, stored check time

- Local additive migration `0038_thirty_days_misses.sql` creates `personal_os_day_misses(user_id,item_id,date,causes_json,note,updated_at)`, an owner/item FK and owner/date index. No backfill or rewriting of existing checks, timestamps, schedules or notes.
- `PUT /api/life/30days/projects/:id/day/:date/items/:itemId/miss` accepts `{causes,note}`. Causes are unique preset keys `tired|overtime|plans|forgot|environment|other`, 0–3, returned in that fixed order. Note is null or ≤140 Unicode characters (omitted → null; text kept as supplied). `DELETE` on that path with an empty body clears the observation.
- Accept today and any closed day inside the challenge period, only if historically scheduled/listed and not done. Future/out-of-period/unknown inputs or a done day → 422; foreign/deleted/non-habit challenge or unrelated/off-weekday item → 404; cross-origin mutations → 403. Server supplies updatedAt; client timestamps/extra authority fields are rejected.
- Guard against an already successful check, visible-project check and miss upsert/delete are atomic. Marking done clears its miss in the same transaction as the existing check and UUID receipt. Failed batches preserve both old state and note. Existing checkbox request and timestamp behavior are retained.
- Day GET adds `checkedAt` from existing `personal_os_day_checks.checked_at`, or null, and `miss:{causes,note}|null`. Existing successful timestamps are returned as stored; none are invented for absent historical data.
- Personal export/import adds optional `thirty_days_misses`, under the signed-in account, after parent items. Old backups still work. Missing new table on an old installation is allowed for backup; other storage failures must not silently omit this data.

## C4 — one Insights request

`GET /api/life/30days/projects/:id/insights?period=all|week|d7&base=<owned itemId>` returns `computeThirtyDayInsights` directly, with additive observation fields. The existing pure calculation is unchanged; no fan-out day HTTP requests, new stored aggregate, model/provider calls, lazy DDL or writes occur.

The record is built from historical item eligibility, weekday schedules, checks and weekly keeps. Existing rules are preserved: today is unscored, weekday pattern requires 14 recorded days, recovery is next-calendar-day return as defined by the existing function, and low-confidence flags remain. Unknown/duplicate query arguments or invalid base/period → 422; unauthenticated →401, foreign/deleted/non-habit →404.

Additions:

- Top-level `misses:[{itemId,date,causes,note,updatedAt}]`, `topCauses:[{cause,count}]`, `causeSelections`.
- Each existing `items[]` entry gains `topCauses`, `causeSelections`, `medianCheckTime:HH:mm|null` in KST and `checkTimeSamples`.
- Reasons include only eligible, closed, missed item-days in the selected period; no reason is inferred for an absent check. Each selected cause counts once per item-day; Top 3 ties use the preset order. UI can show the reasons panel at `causeSelections >= 3`.
- Median uses eligible successful check timestamps in the selected closed period. Convert to KST minutes since midnight, sort, average the middle pair for even counts and round to the nearest minute. Invalid legacy timestamps are omitted from this statistic rather than guessed. Day GET still preserves their stored value.
- Bounds: configured period ≤3651 dates, ≤1000 historical items, ≤100,000 item/date calculation cells, ≤50000 miss rows. Oversized observations return 422 `insights_limit`, not a partial result.
- Existing `POST /api/life/30days/projects` already accepts start/end and 1–12 `{label,weekdays?}` items, so next-cycle setup needs no new write endpoint. The next-cycle UI remains Claude's work.

## C5 — grouped list progress

Normal `GET /api/projects` goal items gain `progress:{done,total}` beside existing periodStart/targetDate. One grouped COUNT query for all owned visible goal projects counts non-archived project_steps; done means status=`done`. Empty projects return zeroes. All live step statuses count in total. Foreign, archived or deleted project data never leaks through the aggregate; habit and trash item contracts are unchanged. Query count is 2 regardless of card count.

## N3 — existing calendar range confirmed

`GET /api/calendar/events?from=YYYY-MM-DD&to=YYYY-MM-DD` already supports up to 92 days with `to` exclusive. A 30-day request is supported and verified with 30 synthetic timed events, an excluded end-boundary event and foreign-owner events. The GET reads the existing synchronized cache; it does not call Google or guarantee that an unsynchronized window is complete. The caller must check connection/source/freshness and avoid presenting missing cache as observed light days. Count `allDay:false` events for the proposed busy-day comparison; UI computation stays with Claude. No calendar route/scope/sync changes were needed.

## Release boundary

C1/C2 preparation is independently preserved on `codex/project-delete-0037-ready` at `9a6c12f`. Its local journal tail and deployment fingerprint stop at 0037. The manual job validates exact remote 0000–0036 history, ceiling 55,000 plus remaining account write budget, bookmark before one apply, fresh preservation evidence and post-apply validation.

The combined development source contains 0038 and intentionally cannot run the 0037-only job or pass its mobile-deploy fingerprint. No 0038 hashes or current post-0038 schema hash were added to that review. 0038 requires separate rollout review. This implementation prepares jobs only: no remote D1 reads/apply, Worker deployment, new scheduler or project purge is performed. Newly recorded D2/D3 decisions are retained as rollout context, not execution evidence.
