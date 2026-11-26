# C1–C5 / N3 — backend handoff

## Outcome

Completed: backend implementation and local verification, with 0037 rollout job prepared. Remote apply/deployment remain unexecuted. Source: `claude/jolly-tesla-q9093s` ad17855 plus latest handoff/UI 2bf502d, merged without rewriting either history. Backend development branch: `codex/project-c1-c4`. Claude owns the new observation/report/card UI.

## Delivered

| Request | Result |
|---|---|
| C1 | Decision A recorded in project-delete contract and TASK: soft delete + 30-day restore only. Expired tombstones stay hidden with their records; no physical project purge or scheduler. |
| C2 | Independent ready ref `codex/project-delete-0037-ready` at `9a6c12f`: reviewed 0037-only manual job, exact local tail and remote history gate, 55,000 write ceiling + account remaining-budget reserve, Time Travel bookmark, one apply, row/hash/schema/FK verification, no retry/restore/deploy. |
| C3 | Additive 0038 miss table; scoped PUT/DELETE of up to 3 preset cause keys and a 140-character note on an eligible unchecked item-day. Existing stored check timestamps exposed in day response. Marking done clears the miss in the same transaction as check/receipt; failures preserve old state. Backup/import includes observations. |
| C4 | One read-only `/insights` request builds the record directly and reuses the unchanged deterministic `computeThirtyDayInsights`. Adds selected-period Top 3 causes, notes and per-item KST median check clock time/sample counts. Existing confidence/weekday/recovery rules retained. No LLM, provider request or new aggregate table. |
| Next cycle | Existing challenge POST already accepts a start/end and kept/edited item list; creates new IDs and does not copy old results. Verified, no new write API. |
| C5 | Goal list adds live non-archived step `{done,total}` beside periodStart/targetDate, using one grouped COUNT for all cards. Query count remains 2 with 100 extra projects. Foreign/archived/deleted projects excluded, empty goal counts zero. |
| N3 | Existing cached calendar GET supports up to 92 days, `to` exclusive; 30-day read verified with 30 timed events and owner/boundary isolation. No new calendar endpoint/scope/sync/provider calls. Cached coverage and connection freshness still need to be checked by the caller. |

Canonical contract: `docs/contracts/thirty-days-day30-and-project-progress.md`. Exact implementation fields, validation, statistical rules and release bounds: `docs/contracts/thirty-days-results-and-report.md`. Native API routes and direct Worker dispatcher share the authenticated handler. No frontend rendering or UI interactions were modified by this backend work; latest Claude source was preserved by merge.

## Verification

- New feature tests: cause/note/date/done/owner validation; 140 Unicode characters; explicit clear; stored legacy check time; atomic rollback + check/receipt replay; pure-function equivalence; no writes/provider calls for Insights; KST median samples; period/base validation; personal backup restore; next-cycle isolation; oversized calculation guard.
- Query tests: one grouped count for all goal cards, constant two DB reads with 100 additional cards; existing 30-day calendar range returns exactly the owned cached events and excludes end boundary without provider calls.
- 0037 job tests: exact inputs/history, dry-run, write ceiling/remaining budget, bookmark→single apply, preserved data/schema/integrity/FK, permission failure/no retry, dispatch-only workflow.
- Legacy day golden test retains exact original field serialization after removing only documented additive fields; new missing checkedAt/miss are asserted null.
- `pnpm validate:project`: Pass (13 files).
- `pnpm exec tsc --noEmit`: Pass.
- `pnpm build`: Pass, 10 private data-free shells; existing framework/proxy warnings.
- `node --test --test-concurrency=8 tests/*.test.mjs`: Pass, **766/766**, failures/skips/cancellations 0, 252.3 seconds.
- `git diff --check`: Pass.

## Release boundary

0037 preparation checkpoint was built and passed `CLOUDFLARE_ACCOUNT_ID=00000000000000000000000000000000 node scripts/prepare-mobile-deploy.mjs`. Every reviewed file/schema hash at that checkpoint was independently rechecked. `baseSchemaSha256` is unchanged. The 0037 SQL/snapshot/journal/schema fingerprints and review note are included there.

The final combined source adds **0038_thirty_days_misses.sql**, which is deliberately outside that deployment review. Its mobile prepare check and the 0037 runner's source-tail gate reject this combined ref. Use the dedicated 0037 ready ref to review that job. 0038 needs its own migration/deployment review; it is never applied by the 0037 job. Manual workflow registration/dispatch, if required, belongs to the rollout task.

Remote D1 read/apply, Worker deployment, deploy/ops branch push, force push, physical project purge, new scheduler, provider/LLM call, new resource/token/scope: none. Recorded D2/D3 decisions are rollout context; they are not evidence that execution occurred in this preparation task. Local tests use synthetic isolated SQLite/D1 data. No live personal UI/provider success is claimed.
