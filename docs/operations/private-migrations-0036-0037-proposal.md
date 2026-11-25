# Private D1 0036/0037 — approval-only rollout proposal

**Design only. No workflow/gate/credential/remote database change has been implemented or executed.** The regular mobile-deploy pending-migration block remains in place. Approval to merge this integration is not approval to apply production SQL or activate a Worker.

## Proposed entry and authority

A separate migration-only `workflow_dispatch` job, or an explicitly approved extension of the existing gate, must accept an exact reviewed source SHA, fixed private Wrangler config/DB ID, exact expected pending names (0036+0037 or only0037), a write/read budget and an explicit migration confirmation. Reject refs/targets for `main`, friends/curlio, arbitrary DBs or unreviewed SQL hashes. Use the existing repository permissions and existing Cloudflare identity only. The read-only D1 preflight token cannot run writes. If no already-authorized credential has D1 edit access on this target, **stop**; this design does not permit a new token/scope/grant. Reuse an existing approval environment if available; do not create a GitHub Environment/resource/secret to implement this proposal without separate approval.

This job never uploads/activates a Worker and never pushes a deployment branch. After successful DB validation, the unchanged normal deployment gate can be evaluated in a later approved deployment. Inputs are review controls, not a bypass for missing rights or deployment authorization.

## Ordered stages and stop conditions

| Stage | Concrete review evidence / required behavior |
|---|---|
| 0. Verify source/target | Pin integrated SHA, account/config/Worker name and D1 binding to the private target. Verify reviewed migration checksums and expected order. Serialize with the existing private deployment concurrency group; no simultaneous deploy/migrate job. |
| 1. Check account allowance | Read Dashboard account totals for the current UTC day, including both apps and every DB. Account free daily limits: reads5M/writes100K; reset00:00UTC/09:00KST. Require room for preflight/export/validation, both migrations, history bookkeeping and concurrent traffic. Unknown usage or inadequate allowance → stop, never upgrade plan. |
| 2. Inspect history | Under this future approval only, read existing migration history. Exact pending set must match the approved input. Already applied0036 is not re-run; already applied both is a verified no-op. Unexpected names/order/schema/checksum differences → stop. Do not initialize/repair history to make the gate pass. |
| 3. Establish stable baseline | Coordinate a quiet write window using existing app/sync controls; verify actual writers, including Cron/other users. If adequate consistency cannot be established, stop or separately approve a concurrent-validation design. This is not approval to implement a new maintenance flag. Record a fresh Time Travel bookmark and UTC timestamp immediately before the apply window; failure to record it → stop. |
| 4. Pre-check | Create a protected temporary full export on the existing runner, restore locally, run SQLite integrity_check and foreign_key_check, and record existing source table counts and hashes over original columns. Compute N/H/C below and profile both migrations locally against this export. Do not log rows, emails, tokens, export contents or signed download URLs. No raw backup in Git/CI artifacts; use private temporary files (umask077, mode600), capture/redact Wrangler output and remove temporary material after the job. Time Travel supplies the retained recovery point; this proposal does not create a backup storage service. |
| 5. Apply0036 | Only the exact approved SQL/history operation through the existing Wrangler migration mechanism. Apply one pending migration at a time where the approved tooling supports it; otherwise require an explicitly reviewed equivalent. Do not insert history manually. Record structured outcome and row read/write totals. Any failure stops the job; no automatic retry, no0037 and no Worker activation. |
| 6. Verify0036 | Re-export/restore or use approved consistent aggregate checks; compare original columns/row counts/hashes, integrity/FK, all-time and weekly latest heads, and category/label bucket sums against the legacy oracle. Both apps' actual remaining quota must still suffice. Verification failure → stop. |
| 7. Apply/verify0037 | Fresh bookmark if it is a separate run/window. Validate existing project/30Days/check/calendar payload values and counts, kind classification, cache projection, FK/integrity, and new indexes/triggers. Only the new columns/projections may change. No existing source records may disappear. |
| 8. Close | Report final exact history, bookmarks, schema/hash/count checks, remaining account allowance, and source SHA. Leave normal pending-migration/source approval gates intact. No deployment action is performed by this job. |

Wrangler rolls back a failing migration, not all previously successful files: if0036 succeeds and0037 fails, retain0036 and stop. A later approved run rechecks everything and applies only0037. A Worker rollback retains additive schema. Time Travel restore overwrites the DB and can erase later writes; it is a separately approved emergency action, never the automatic retry/rollback routine or a way to reset quota.

## 0036 write model (no production count was queried)

For the exact preserved SQL, let:

- N = total rows in gmail_attention_messages across all owners in the target DB.
- A = distinct (user_id,thread_id), all-time heads.
- W = distinct (user_id,thread_id,KST Monday week), weekly heads.
- C = materialized counter bucket rows after backfill (scope/label/category/confirmation/snooze dimensions).

The source recheck index, two WITHOUT ROWID head structures and counter structure have the following local physical-write model:

`writes36 = N + 2 × (A + W) + C + 11`

The measured DDL constant11 is two table creations ×2, two index definitions ×1, and five trigger definitions ×1 (the N data-index writes are separate). Synthetic N=20,000, A=10,000, W=10,119, C=18,430 gives20,000+40,238+18,430+11=78,679, exactly matching local metadata. See the result report. Production billing/implementation can differ: use actual approved export profiling, not just the formula, as the final budget estimate. Wrapping migration history writes,0037, other databases, background traffic and validation are additional. New table totals are not source row loss.

The synthetic20k figure is78,679 writes. A mail-count-only estimate is approximately `78,679 × N / 20,000` (3.934N), **not a safe upper bound**. Thread/week density, label distribution, confirmation and distinct snooze expiry values change A/W/C. With no prior writes or other work, this fixture-shaped estimate crosses100K near25.4K mails; any account traffic/0037/reserve lowers that threshold. N is deliberately unknown here because remote queries were forbidden.

A and W are each <=N. If validated ingestion bounds labels by L and custom labels by U<=L, each eligible head contributes at most2+3L+U counter keys, so `C <= (2+3L+U)(A+W)`. This is a deliberately loose distribution-aware upper bound; never approve a large backfill from the empirical3.934 factor alone. Derive exact counts locally from a protected consistent export and account for all owners.

Admission example: `ceil(safetyFactor × writes36_profile) + writes37_profile + history + validationWrites + forecastOtherWrites <= 100000 - writesAlreadyToday - reserve`. Independently admit read/export/validation cost below the account5M read allowance. The 20k raw SQL profile alone reads640,286 rows, before exports and other traffic. An80K migration budget leaves very little headroom for this fixture and0037; a thirty-thousand-mail fixture-shaped DB would already exceed100K before other work.

## If it does not fit: staged backfill proposal (not implemented)

Do **not** run the current0036 partly, restart it hoping for progress, mark its history complete by hand, or use Time Travel to repeat quotas. Its current data migration is atomic and cannot be spread across UTC days as-is.

A separate approved revision is required:

1. First establish that the affected migration version has never been applied in any target tracked by this source/history. If it has, keep it immutable and stop for a separately reviewed history-compatible transition. No in-place rewrite of an applied migration is proposed.
2. For an unapplied migration only, review a schema/trigger-only phase plus an explicitly resumable backfill job. Preserve kind checks and all maintenance semantics. Source writes must update projections throughout. Add per-owner/thread progress receipts and a readiness marker; the Worker must keep the legacy reader until that owner's backfill/validation is complete. Empty/partial projection tables must never be mistaken for a complete mailbox. These changes require approval and tests; they are absent from this integration.
3. Process whole owner/thread groups in keyset order using the existing source thread index. In one transactional chunk, replace existing heads (decrementing counters via triggers), insert current all-time/week heads and commit the progress receipt. D1 serializes the chunk with source writes. Retry reads the receipt and does not double-increment counters. New mail/update/delete during the job remains covered by maintenance triggers; an oversized single thread needs its own bounded staging design rather than an unsafe split.
4. Measure actual meta.rows_written after each chunk, retain an account reserve, and stop before the remaining budget is insufficient. Resume after00:00UTC only after checking fresh account usage/bookmark/budgets. Checkpoints live in the same existing D1, not a new resource; no new secrets/scopes/plans. No unattended daily scheduler is added by this proposal.
5. Index creation itself cannot be chunked by ordinary CREATE INDEX. If the N-row source index alone cannot fit the allowance, stop: the staged plan must additionally replace/defer that index with a separately reviewed bounded queue strategy. Splitting just the head inserts would not solve that case.
6. Verify source preservation, all heads and counters under a consistent snapshot before atomically setting readiness, then proceed to0037 and only later the ordinary deployment gate. Validation and source traffic count against both quotas.

The current integration supports missing-schema read fallback, not these future readiness markers. Before0036, legacy Gmail parity necessarily retains the previous full-cohort read cost; it is availability compatibility, not the90% optimization. The unchanged pending-migration gate must continue to prevent using that fallback as an early production rollout path.
