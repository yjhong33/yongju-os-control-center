# Personal OS persistence contract

Status: full UI/API integration implemented and verified against local D1, including refresh and server restart. Production migration and deployment are not performed. Owner: Codex. Current TASK: `TASKS/2026-11-07-personal-os-integration.md`, Issue #48. The integration extension below supersedes the historical API-only scope.

## Integration and baseline (API-only PR #50 history)

This paragraph records the earlier API-only delivery. The current integration branch includes the live UI and fixes the modal Back/focus issues described here; see the integration extension below.

The original API branch started at main `e6a7ef0`. PR #49 (`claude/nifty-ramanujan-nzd9wb`, head `86fc673`) is still open: task-sheet Back handling and modal focus containment remain unresolved, so it was not merged into main. Following the user's explicit fallback instruction, that predecessor is now an ancestor of `codex/personal-os-api` through a history-preserving merge, and PR #50 targets the predecessor branch. All `app/life/experiment/*` files are byte-identical to that selected base; the API diff changes no screen files. Its shared model/demo adapter are reused unchanged. Review evidence: `docs/personal-os/PR49_REVIEW.md`. Once PR #49 is fixed and merged, retarget/update PR #50 onto main and check its diff again. Actual screen connection remains a subsequent HTTP adapter task.

1. `POST /api/life/personal-os/bootstrap` with a new `clientMutationId` UUID once when entering the experiment. Authenticated, private, no-store; creates the user's goal (only if no exact-title goal exists), experiment project, 5 habits and empty decision once. Never seeds demo tasks; the integration extension below adds only the eight explicitly user-supplied tasks. An existing goal is reused without modification. Concurrent/repeated initialization is safe. Initialization and its first response use the same UUID receipt transaction as every other write. GET on this path returns 405 with Allow: POST and creates nothing.
2. Use the returned `projectId` and `decisionId`. Default habit IDs remain `wake`, `water`, `nails`, `no-lying`, `exercise`, isolated by user. Additional habits have UUID IDs.
3. `GET /api/life/projects/:id/day?date=2026-11-09` supplies exactly `adapter.load()`'s shape. It returns the complete project task list and saved log/reflection maps, preserving the demo adapter's client filtering and week grid. `date` validates the selection; it does not discard other dates.
4. All mutation responses directly match their corresponding demo adapter methods (no `{ item }` envelope). All successes use HTTP 200.

The proposal's Day N / period / habits metadata is deliberately provided separately at `GET /api/life/projects/:id/experiment` (and bootstrap) to preserve the required load response shape. No extra keys are added to load. Day metadata is calculated by `experimentDay`; period length by shared `diffDays`. No overdue field is stored or returned on task records.

## Session, dates, errors and retries

Routes use the existing `getChatGPTUser` session guard (same trusted authentication mechanism as Life routes, no auth redesign). Caller-supplied user fields are rejected. Every domain lookup/write and mutation receipt query is session-user-scoped; foreign IDs produce 404, without revealing existence. Fixed seed habit IDs select the current user's corresponding habit. No email, source text or internal exceptions are logged.

Each request captures one server instant, then shared `kstToday` defines today consistently throughout validation, completion and metadata even across KST midnight; request `today` cannot override it. Record dates (habit logs, reflection dates, completedOn, selected day and log ranges) must be ISO calendar dates between `firstNavigableDate(period)` (period start minus three days) and server today, inclusive. Future records are rejected. Task due dates and project periods can be future dates (otherwise future planning and the 30-day period would be impossible); they still require valid ISO calendar dates. Period must be ordered and no longer than 3651 days. Changing period does not delete existing records; older source records remain stored. Logs outside a newly narrowed readable date interval are excluded from day/log responses.

Every non-GET requires JSON object body with `clientMutationId` UUID, including DELETE. UUIDs are normalized to lowercase; `(user_id, client_mutation_id)` is unique. The first **successful** response and domain writes commit together using transactional D1 `batch`; duplicate transactions roll back, then read the committed first response. Concurrent retries, delete-after-delete, different requests/endpoints with the same UUID and later retries after intervening edits all return the original response without writing again. A retry must keep its UUID; a new user action, including undo, must use a new UUID. Failed validation/storage does not consume the UUID. There is no automatic retry, external call, expiration or receipt cleanup in this task.

All responses use `Cache-Control: private, no-store`. Errors:

```json
{"error":{"code":"invalid_input","message":"입력값을 확인해 주세요."}}
```

400 `invalid_input` or `invalid_json`; 401 `unauthorized`; 404 `not_found`; 405 `method_not_allowed` for bootstrap GET; 409 `conflict` for a stale task edit; 500 `internal_error` with a generic message (includes unavailable DB). Text requests are limited to 200000 characters; titles/source 300 characters, each source text field 20000 characters. Unknown fields are rejected. Causes must belong to shared `FAILURE_CAUSES`. No generated interpretation, AI summary or LLM request exists.

## Routes and examples

Below `:id` denotes the bootstrap project ID, `:taskId` a created task UUID, and `:decisionId` the bootstrap decision ID. Every mutation example includes a UUID; use a new UUID for each distinct operation.

### Bootstrap, metadata, day

`POST /api/life/personal-os/bootstrap` request:

```json
{"clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc00"}
```

Response (IDs shortened here only):

```json
{"projectId":"experiment-<sha256-session-subject>","decisionId":"experiment-<sha256-session-subject>","period":{"id":"first-30-days","title":"첫 30일 실험","goalTitle":"10년 계획","start":"2026-11-06","end":"2026-12-05","length":30,"timeZone":"Asia/Seoul"},"habits":[{"id":"wake","name":"06:35 기상","short":"기상","slot":"morning","order":0}],"today":"2026-11-09"}
```

The real response contains all 5 habits. `GET /api/life/projects/:id/experiment` returns the same metadata plus `day: {"phase":"active","dayN":4}`; before/after phases are the shared model's `before`/`ended` objects. IDs are internal opaque strings; adapters should use returned values.

`GET /api/life/projects/:id/day?date=2026-11-09` → persisted snapshot shape. The tasks list below is abbreviated; bootstrap now creates eight user-supplied tasks (see integration extension):

```json
{"tasks":[{"id":"<projectId>:business-plan","title":"자동 말림 포장재 사업계획서 최종 완성","status":"open","dueDate":"2026-11-06","priority":true,"priorityLevel":"critical","source":"30일 실험","completedOn":null}],"habitLogs":{},"reflections":{},"decision":{"options":"","hard":"","gaveUp":"","criteria":"","process":"","learned":""},"decisionSavedAt":null}
```

Missing habit key = `{ "state": "unknown", "causes": [] }` via shared `getHabitLog`; missing reflection date = shared `emptyReflection()`. Do not synthesize failure rows.

`PATCH /api/life/projects/:id` request:

```json
{"periodStart":"2026-11-06","periodEnd":"2026-12-05","clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc01"}
```

Response: `{"id":"<projectId>","periodStart":"2026-11-06","periodEnd":"2026-12-05"}`. Existing project required; this does not bootstrap or change other columns.

2026-11-12: the private Worker (`worker/private-api.mjs`) now routes `PATCH /api/life/projects/:id` to this handler. Before this the store and tests supported it but the Worker returned 404. The 30 Days screen's period editor uses it. No other method or column changed (`tests/personal-os-worker.test.mjs`).

### Tasks

`GET /api/life/projects/:id/tasks` → task array, newest created first; optional `?status=open|completed|on_hold&overdue=true|false`. Overdue uses shared `isOverdue` and server today.

`POST /api/life/projects/:id/tasks` request:

```json
{"title":"내일 행동","dueDate":"2026-11-10","priority":true,"clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc02"}
```

Response (also the task element in load/list):

```json
{"id":"4396c832-1c84-4847-a49c-665c64674a19","title":"내일 행동","status":"open","dueDate":"2026-11-10","priority":true,"source":"30일 실험","completedOn":null}
```

Optional `status` defaults to `open`; `dueDate` null, `priority` false, `source` `30일 실험`. `priority` must be boolean, title trimmed/nonempty. Non-null embedded `recurrence` is rejected: create a separate rule through the recurrence endpoint described below so template and daily outcomes remain separate.

`PATCH /api/life/tasks/:taskId` request:

```json
{"status":"completed","completedOn":"2026-11-09","clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc03"}
```

Response = same task shape with `status: "completed", completedOn: "2026-11-09"`. Editable fields: title, dueDate (including null), priority, source, status, completedOn. Entering completed defaults to server today if absent; reopening/holding clears completedOn. All three statuses are explicitly user-settable. Null/non-string status values are rejected. No automatic completion/failure/overdue writes.

Concurrent task updates use an optimistic guard on the previously read persisted JSON. The receipt INSERT checks that guard inside the transaction; a failed check violates its NOT NULL response constraint and rolls back the batch before writing the task. UPDATE never upserts a missing task. A concurrently deleted task returns 404, and another successful edit returns 409 with the same `{ error: { code, message } }` shape:

```json
{"error":{"code":"conflict","message":"과제가 다른 요청에서 변경되었습니다. 새로 불러온 뒤 다시 저장해 주세요."}}
```

The losing request has no mutation receipt. Reload before retrying or resubmitting edits. Duplicate UUID retries still replay the first successful response. This adds a conflict error only; all successful adapter responses are unchanged.

`DELETE /api/life/tasks/:taskId` request body:

```json
{"clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc04"}
```

Response: `{"id":"4396c832-1c84-4847-a49c-665c64674a19","deleted":true}`. Client delays sending until its undo window ends.

### Habits and logs

`GET /api/life/projects/:id/habits` → habit array (id, name, short, slot, order).

`POST /api/life/projects/:id/habits` request:

```json
{"name":"읽기","slot":"evening","order":5,"clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc05"}
```

Response: `{"id":"<uuid>","name":"읽기","short":"읽기","slot":"evening","order":5}`. Slot enum: morning/allday/evening; order integer 0–1000.

`PUT /api/life/habits/wake/logs/2026-11-09` request:

```json
{"state":"failure","causes":["피곤","환경"],"note":" 원문 ","clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc06"}
```

Response exactly matches `setHabitLog`: `{"state":"failure","causes":["피곤","환경"]}`. Note is persisted verbatim but is not added to the adapter response. Valid states success/failure/not_applicable/unknown. Causes deduplicated for failure, empty for other states. Unique `(user_id, habit_id, log_date)` upsert. `unknown` deletes only that user's habit/day row and returns `{"state":"unknown","causes":[]}`.

`GET /api/life/projects/:id/habit-logs?from=2026-11-06&to=2026-11-09` → `{"wake:2026-11-09":{"state":"failure","causes":["피곤","환경"]}}`. Both dates required, ordered, within allowed record date bounds. Grid adapters should clip future days to server today.

### Reflection and decision

`PUT /api/life/projects/:id/reflections/2026-11-09` request:

```json
{"answers":["앞으로","느낌","불편"," 회피 원문 ","실패","내일"],"freeText":"  일기\n원문  ","clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc07"}
```

Response exactly matches `saveReflection`: `{"answers":["앞으로","느낌","불편"," 회피 원문 ","실패","내일"],"freeText":"  일기\n원문  "}`. Exactly 6 strings and a freeText string required; whitespace/newlines preserved. Unique `(user, project, entry_date)` upsert. Retrieved in load's `reflections[date]` map. No summary field.

`GET /api/life/decisions/:decisionId` → `{"decision":{"options":"","hard":"","gaveUp":"","criteria":"","process":"","learned":""},"savedAt":null}` initially.

`PUT /api/life/decisions/:decisionId` request:

```json
{"options":"삼성디스플레이 / Lam Research","hard":"","gaveUp":"","criteria":"","process":"","learned":"","clientMutationId":"8a8933ca-15d2-4a5a-9e0b-26cedb92dc08"}
```

Response exactly matches `saveDecision`: `{"decision":{"options":"삼성디스플레이 / Lam Research","hard":"","gaveUp":"","criteria":"","process":"","learned":""},"savedAt":"2026-11-09T12:00:00.000Z"}`. Optional title string supported as proposed; omitted fields become empty strings as in demo saveDecision. Full source document replacement, no text trimming.

### Insights

`GET /api/life/projects/:id/insights?range=7` (`7` or `30`, default `7`) returns shared `computeInsights` directly:

```json
{"days":["2026-11-06","2026-11-07","2026-11-08","2026-11-09"],"recordedDays":0,"ready":false,"habits":[{"habitId":"wake","name":"06:35 기상","short":"기상","success":0,"failure":0,"not_applicable":0,"unknown":4,"rate":null,"recorded":0,"days":4,"coverage":0}],"tasks":{"completed":0,"total":0},"bestStreak":{"length":0,"habitId":null},"causes":{"failures":0,"ready":false,"top":[]},"avoidance":[]}
```

Habits array abbreviated to one example; actual contains all project habits. Success rate = success/(success+failure), at least 3 samples; unknown and N/A excluded. Coverage reported separately. Ready requires 3 recorded days; causes ready requires 3 failures with causes. Saved avoidance answer index 3 is used; the existing model trims its display text while the stored reflection remains byte-for-byte unchanged. No new metric or interpretation logic.

Weekly review is stored separately from the daily reflection and decision journal. `GET /api/life/projects/:id/insights?view=weekly-reflection&weekStart=YYYY-MM-DD` returns the saved weekly reflection or `null`; `weekStart` must be a Monday in Asia/Seoul's calendar and not after server today. `PUT` to the same route accepts `{ "weekStart":"2026-11-09", "goal":"...", "achievements":"...", "failures":"...", "nextActions":"...", "freeText":"...", "clientMutationId":"<uuid>" }`. The response returns those six source fields; a repeated mutation UUID replays the first result. Rows are keyed by `(user_id, project_id, week_start)` in additive migration `0029_personal_os_weekly_reflections.sql`.

## Schema, verification, rollback and handoff

`drizzle/0005_fixed_sersi.sql` adds nullable period_start/period_end to life_projects and six new personal_os_* tables: tasks, habits, habit_logs, reflections, decisions, mutations. All primary keys begin with user_id; task/habit/log indexes start with user_id and project_id. No old columns/rows are altered and no DROP/DELETE/data backfill exists in the migration. Old Life queries continue using their explicit unchanged column lists. Drizzle snapshot and migration journal are included.

Tests: `node --test tests/personal-os-api.test.mjs` uses real in-memory SQLite through the existing transactional D1 helper and the same HTTP request boundary the route modules invoke. It covers TASK §11, persistence/recreation, source preservation, UUID-idempotent POST/concurrent seed and its rollback, auth/foreign IDs, duplicate/cross-endpoint/case-normalized UUIDs, deletion/undo, deliberately interleaved edits/deletes and conflicts, rollback with fault injection, invalid payloads, per-request KST midnight consistency, model parity and additive legacy-data preservation. `pnpm test:personal-os` includes these plus the predecessor's original rule/adapter tests. Build verifies actual route modules; tests inject session lookup rather than impersonating a live Sites session.

Rollback before deployment: revert this code change; no production action has taken place. After a future approved migration, rolling back Worker code can leave the additive tables/columns in place without deleting data. Test rollback retains stored source rows. Do not apply destructive down migrations or clean up mutation receipts automatically. A future production application requires an approved backup/migration procedure. No production D1, LLM, mail, external connector or deployment is touched.

## Curlio persistent integration extension (2026-11-07)

The new full-stack TASK `TASKS/2026-11-07-personal-os-integration.md` supersedes the earlier exclusions for initial tasks, recurrence, habit editing and screen integration. Branch `codex/personal-os-integration` starts from main and safely incorporates API `9a731a0` and Claude's committed live UI `f5c023b`; neither source worktree is edited. The deployed worker is not updated by this work. The stack verified from package/build configuration is Next 16.3.4 compatibility on Vinext 1.0.0-beta.5, React 19.2.6, Cloudflare Workers/Vite, D1 binding DB and Drizzle ORM 0.45.2.

### Real initial data and timestamps

Authenticated POST bootstrap now inserts the eight task titles explicitly supplied by the user. The business-plan task is open, due 2026-11-06, priority=true, priorityLevel="critical". No elapsed deadline changes its status. Initial weekly cleaning and daily scheduled todos have distinct recurrence rules and their first dated task on 2026-11-06. The seed version `personal-os-user-initial-v1` is recorded atomically with tasks, rules and response. Deleting/editing an initial task is respected on subsequent bootstrap calls; seed version prevents resurrection. Existing records are not overwritten. Decision answers remain empty until entered by the user; the career-change topic is a UI heading, not fabricated source text.

Migration 0006_next_master_chief adds nullable created_at/updated_at audit columns and source UUID columns to existing Personal OS tables, plus personal_os_recurrences, personal_os_occurrences, personal_os_seed_versions, personal_os_reflection_analysis. No backfill/DELETE/DROP/UPDATE migration exists. New rows carry real server timestamps, edits preserve created_at and update updated_at. Legacy source UUID/audit columns remain NULL rather than manufacturing history. Task/habit IDs remain user-scoped, reflection/log UUIDs are generated server-side and retained on upsert. Analysis is a separate empty source-linked table with no API writer, LLM call, summary or implicit analysis record.

### Vocabulary compatibility

Input state aliases `completed → success`, `failed → failure`, `unconfirmed → unknown` are accepted. Existing load/log mutation responses keep the original UI vocabulary so all existing consumers still work. Missing logs are unknown/unconfirmed; the unknown/unconfirmed mutation physically removes the row.

For clients needing the new product vocabulary:

`GET /api/life/projects/:id/habit-records?from=2026-11-06&to=2026-11-07` returns records such as:

```json
[{"id":"<uuid>","habitId":"wake","date":"2026-11-07","state":"completed","causes":[],"createdAt":"2026-11-07T14:00:00.000Z","updatedAt":"2026-11-07T14:00:00.000Z"}]
```

An absent record is unconfirmed. This list does not synthesize placeholder rows. Old habit-logs map endpoint remains unchanged.

### Habit editing

`PATCH /api/life/habits/:habitId` with `{ "name":"읽기", "slot":"evening", "order":5, "clientMutationId":"<uuid>" }` returns `{ "id":"<habitId>", "name":"읽기", "short":"읽기", "slot":"evening", "order":5 }`. Each field is optional; validation and user scope are identical to creation. Renaming never changes the habit ID or its dated records. The screen's Habits tab includes add/edit controls and reloads metadata so custom habits appear in rows, grid and Insights.

### Recurrence templates versus dated outcomes

- `GET /api/life/projects/:id/recurrences` → rule array.
- `POST /api/life/projects/:id/recurrences` → new rule, e.g. request:

```json
{"title":"방 청소","frequency":"weekly","interval":1,"weekdays":[5],"startDate":"2026-11-06","priority":false,"clientMutationId":"5823f6c1-8c4c-48b0-9694-09cbb6a91200"}
```

Response: `{ "id":"<ruleId>", "projectId":"<projectId>", "title":"방 청소", "frequency":"weekly", "interval":1, "weekdays":[5], "startDate":"2026-11-06", "priority":false, "active":true }`.

- `PATCH /api/life/recurrences/:ruleId` → updated rule, accepting the same editable fields, e.g. `{ "active":false, "clientMutationId":"<uuid>" }`. This stops generation, preserving prior outcomes.
- Frequency supports daily or weekly, interval integer 1–365. Weekdays use 0=Sunday to 6=Saturday. Weekly intervals anchor to the start date's Monday week. ISO start date, booleans and weekdays are validated. Monthly/yearly rules and a cron runner are not implemented.
- `POST /api/life/projects/:id/occurrences` with `{ "date":"2026-11-07", "clientMutationId":"<uuid>" }` → `{ "date":"2026-11-07", "materialized":true }`. Generates applicable active rules only for that requested date within the project period, never future records. Before/after period returns a successful no-op; it never auto-completes overdue work.
- Unique `(user_id, rule_id, occurrence_date)` provides an independent idempotency boundary even across distinct UUIDs/concurrent page opens. Each occurrence references a real task with read-only optional recurrenceId. Completion/hold/delete affects that instance only. Occurrence tombstones remain after task deletion so opening a date does not recreate it. Editing a rule never rewrites historical tasks.
- The live adapter invokes occurrence POST (with UUID) when loading a selected date, then GET day. GET itself has no write side effects. Generation is lazy on date visits or explicit POST, not background scheduling. Use the dedicated rule endpoint/form rather than embedding a rule in an ordinary task POST.
- The Tasks tab includes creation and pause/resume controls for recurring rules, retaining the existing task sheet and row interactions.

### Expanded observations

Shared computeInsights additionally returns:

- Each habit: original rate and coverage fractions remain; ratePercent and coveragePercent are 0–100 (rate remains null below 3 completed+failed samples).
- taskRate: completed/total fraction for non-held tasks whose due date falls in the selected model window. Undated/held tasks are excluded, and empty denominator returns null.
- reflections: `{ "recorded":1, "days":7 }`, counting saved date rows, including explicitly saved blank source.
- checks: each window date with habit states (missing=unknown) and reflectionSaved boolean.
- streaks: habitId and consecutive completed length through the window end, clipped to the model period/window.

Coverage is `(success + failure + not_applicable) / eligible window days` per habit; unknown is excluded from the numerator. It is distinct from success rate. Readiness thresholds, cause counts, evidence source and KST/date arithmetic remain in model.mjs. These are observations, never generated analysis.

### UI persistence and error handling

The integrated Claude HTTP adapter uses real same-origin routes, bootstrap, metadata, occurrence POST and persisted day snapshot. The existing Projects/Life entry and new home Day N shortcut lead to the experiment. DEMO badge/text, error switch and ?today override are removed. Drafts are now scoped to the authenticated user in localStorage, isolating them from old demo drafts and other users' drafts.

Task/habit changes restore on failed save and offer status-appropriate retry/reload/sign-in; reflection/decision failures retain source drafts. Identical text and quick-add/sheet retries reuse UUIDs, including lost acknowledgements after a successful DB commit. No automatic unsafe replay after input changes. Out-of-order refresh responses cannot replace a newer selection. A disabled blank reflection button no longer claims it was saved. Task sheet traps keyboard focus and disables background interaction; Back closes it.

Development-only failure reproduction: `localStorage.setItem("personal-os:fault", "writes:500")` (also network/400/401/404/409); remove the key to recover. Production ignores this key. Bootstrap and occurrence creation count as loading for this test hook only; both remain POST+UUID on the wire.

### Local verification and operations boundary

See `docs/personal-os/INTEGRATION_RESULT.md` for tests, actual local D1/browser evidence and restart verification. The local D1 migrations 0000–0006 have been applied only with --local. No production data/schema was read, modified, backed up or deployed. Local test data/schema backup lives under ignored outputs/curlio. Production rollout requires an approved remote backup/export, migration review, source/config reconciliation, authorized migration and deployment, then authenticated smoke tests. Code rollback leaves additive schema/data intact; no destructive down migration is provided.

## Curlio v2 live API integration and final QA (2026-11-08)

The production runtime is the Cloudflare Worker `codex/mobile-deploy` source branch, not the older Sites demo documented in the earlier sections. The adapter boundary remains the `demo-adapter.mjs` load and mutation return shapes. The deployed UI route is `/projects?view=experiment`; `/life/experiment` is a bookmark redirect into that route. API requests are authenticated by the existing Google OIDC session and all data access is scoped to that session subject. See `docs/results/PERSONAL-OS-FINAL-QA.md` for status, exact evidence and release gate.

The local Cloudflare Worker + isolated persistent SQLite/D1 browser run passed 20 checks; `pnpm test:all` passed 597 tests. The additive `0026_personal_os.sql` restore drill preserved all original columns and rows in 62 legacy tables and passed SQLite integrity/FK checks. The production URL's anonymous HTML redirect and API 401 were checked. Production migration, authenticated production writes and deployment remain intentionally unperformed pending explicit approval.
