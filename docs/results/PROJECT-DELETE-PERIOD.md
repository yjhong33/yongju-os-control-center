# PROJECT-DELETE-PERIOD — Codex backend handoff

## Outcome

- 상태: Partial. Soft delete, 30-day restore, explicit trash list and goal period API are implemented and locally verified. Permanent purge is pending the owner's scope clarification; UI remains Claude's follow-up.
- Base: `claude/jolly-tesla-q9093s` at `bbabed5`; independent branch `codex/project-delete-period`.
- Contract: `docs/contracts/project-delete-and-period.md` (including implementation notes and the pending purge decision).

## Changes

- `drizzle/0037_project_delete.sql`, snapshot/journal, `db/schema.ts`: nullable `life_projects.deleted_at`; existing rows and all other columns are unchanged.
- Project API and native route: owner-scoped DELETE with version CAS; restore PATCH within 30 × 24 hours; original archive state preserved; `GET /api/projects?status=deleted` supplies current versions for the trash UI. DELETE returns a version for immediate undo. No provider dispatch.
- `publicProject`: `periodStart` override or KST creation date; strict calendar-date/range validation when updating the start/deadline. Null clears the override. Habit period API is preserved.
- Project reads/relations: deleted projects omitted from regular lists, Life/Home inputs, tasks, calendar projections, search, display settings, module selection, Gmail routing, grant schedules and Notion project access. Atomic guards reject step/habit mutations racing deletion. Archived projects remain separate from deleted projects.
- Existing backup export/import retains project tombstones, as personal backup evidence rather than normal navigation. Legacy read-only Life schemas remain readable when the deleted_at column does not yet exist; new writes require the reviewed migration.
- Tests: new lifecycle, owner/origin/CAS, exact expiry, archive/record preservation, habit visibility, period validation, concurrent mutation and migration integrity checks; old short-chain fixtures now apply 0037. Migration journal append assertion updated without changing historical migration bytes.
- Calendar mapping reads start with the small color mapping table (CROSS JOIN), avoiding a project scan after adding the deletion filter. Budget thresholds were not relaxed.

## Verification

| Check | Result |
|---|---|
| `node --test --test-concurrency=8 tests/*.test.mjs` | Pass: 750/750, fail/skip/cancel 0, 250.6 seconds |
| `pnpm validate:project` | Pass, 13 files |
| `pnpm exec tsc --noEmit` | Pass |
| `pnpm build` | Pass; 10 data-free private shells; existing framework/proxy warnings |
| Core lifecycle + indexed-read tests | Pass: 6/6 |
| Query budget with 2,000 unrelated rows | day 11→12, today 13→16, milestones 2→2, review 2→2, events 5→6 rows read |
| Populated SQLite migration | Prior project columns and journal row unchanged; integrity ok; FK violations 0 |
| `git diff --check` | Pass |

No UI changed; no authenticated live screen or mobile/desktop UI behavior is claimed. Tests use synthetic data and isolated local D1/SQLite only.

## Pending purge / limits

The original contract assumes project references can be set to NULL. Current `gmail_project_messages.project_id` and `lam_source_reviews.project_id` are NOT NULL, and saved attachments depend on the message rows. Deleting those rows to unblock project deletion would violate the owner's records-preserved decision. The owner was asked whether to deliver soft delete first or include the additional reference-preservation migration design. No answer has yet been recorded.

Therefore no physical delete, purge endpoint or purge scheduler is enabled. Expired tombstones remain hidden and return `restore_expired` on restore. This is an explicit unimplemented part of the original proposal, not evidence that a purge ran. Normal source mailbox/calendar state is untouched.

## External impact / handoff

No remote D1 reads or migration, provider writes, deploy/ops branch push, force push, new secret/scope/resource or deployment. Mobile deployment fingerprints remain unchanged and will reject this unreviewed new migration bundle. A separately reviewed DB rollout is required before deploying the new API.

Claude can implement the delete confirmation/undo, Settings trash list and goal progress cells using the updated contract. The owner still needs to resolve the purge migration scope. Rollback means a reviewed previous Worker release with the additive column retained, not dropping tables or records.

## Claude UI (2026-11-26)

Branch `claude/jolly-tesla-q9093s` (latest `codex/mobile-deploy` + this backend merged).

- Project ⋯ › 삭제 (red, last; archived projects keep only 삭제) and the on hold/complete/archived list's ⋯ › 삭제 → red confirmation → "‘이름’ 삭제됨 · 실행 취소" (8 s; undo calls the restore PATCH with the DELETE response's version).
- 휴지통 at the foot of the Projects list, shown only when it holds something: name, "N일 남음", 복원. An older Worker (400 on `status=deleted`) shows nothing.
- Goal progress cells under the goal summary (habit rows via `gridShape`): tint = time gone, solid = tasks done, label "N칸 앞서는 중 / N칸 늦음 / 제 속도". With cells the pace line only says what the deadline needs, so the two never disagree.
- Edit project: 시작일 | 마감일 on one row (periodStart from the detail read; hidden on an older Worker).
- Korean pairs for the on hold/complete/archived list and banner (banner shows the state only) and the empty Projects state.
- Verification: `tests/project-delete-period.browser.mjs` (built Worker with 0037, Light/Dark 390 px with safe area) Pass; unit 750/750, validate, tsc, build, spacing audit, archive dialog, launch edges Pass.
- Not deployed: 0037 must be applied to the trial D1 first (owner approval, reviewed one-off job), then the mobile deployment fingerprint updated.
