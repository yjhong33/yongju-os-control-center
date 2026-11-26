# Proposed contract: project delete and goal-project period (Codex handoff)

Status: **owner decisions recorded 2026-11-26; ready for Codex.** Written by Claude Code from the user's requests in this session.
Claude Code does not change server routes, D1 schema or permissions; the UI for both items waits for this contract.

## 1. Delete a project (user: "프로젝트를 삭제하는 기능이 없네")

Today a project can only be archived (`PATCH /api/projects/:id {archived:true}`). `lib/life/journal-api.mjs` refuses
permanent deletion ("Archive the item instead"), and DECISIONS.md requires explicit approval for deletion, so the
owner decided the policy below on 2026-11-26 ("기록은 남기자. 대신 삭제 기능은 있어야 해. 30일 좋아").

Decision: **soft delete with a 30-day restore window**, separate from archive. **Linked records are kept.**

| State | Shown in | Restore |
|---|---|---|
| Archived (`archived_at`) | Projects › 보관함 | any time |
| Deleted (`deleted_at`, new) | Settings › 휴지통 only | within 30 days |
| Deleted for 30 days or longer | hidden | no |

- Additive migration: `life_projects.deleted_at text NULL`.
- `DELETE /api/projects/:id` body `{expectedVersion}` → `{ok:true,id,deletedAt}`. `version_conflict` 409, `not_found` 404.
- `PATCH /api/projects/:id {expectedVersion, deleted:false}` restores within 30 days, else `restore_expired` 409.
- Every project read (lists, Home cards, calendar projections, search, mail-label routing) excludes `deleted_at IS NOT NULL`.
- Owner decision A (2026-11-26): no permanent purge. After 30 days, the project and its own data remain stored and hidden; restore is refused.
- **Owner decision (2026-11-26): records stay.** Notes/journal, saved mail and attachments, library items and Lam records
  linked to the project are **not** deleted or detached. Existing project references remain stored. Nothing changes in Gmail.
- Habit challenges (`kind='habit'`, `experiment-*`): same soft-delete contract; day results remain stored.

UI after the contract lands (Claude): ⋯ menu › 삭제 (danger, below a separator) → `ConfirmDialog tone="danger"` →
toast "삭제됨 · 실행 취소" (calls the restore PATCH).

## 2. Goal project period → progress cells (user: "프로젝트도 마감일에 따라 진척도 표시")

The 30-day cell row (`ProgressCells` in `app/components/v2/home/thirty-days-home-card.tsx`) needs a start and an end.
Goal projects expose `targetDate` but no start: `period_start` exists in D1 (0026) but is neither returned nor writable
for goal projects, and `created_at` is not returned.

- `publicProject` adds `periodStart` = `period_start ?? KST date of created_at`.
- `PATCH /api/projects/:id` accepts `periodStart` (ISO date or null) for `kind='goal'`; `invalid_contract` when it is
  after `targetDate`.

UI after the contract lands (Claude): the cell row under GoalSummary with total = days from start to deadline, cells
from `gridShape`. **Owner decision (2026-11-26): ③ both.**
- Outline/tint = time elapsed: cells up to today (same rule as habit cells, today's cell partly filled).
- Solid fill = work done: `round(done / total tasks × cells)` cells from the left.
- Pace label from the difference: fill ahead of elapsed → "앞서는 중", behind → "N칸 늦음".
- No tasks yet: elapsed only. No deadline: no cells (the existing ring and weekly bars stay).

## Codex implementation notes (2026-11-26)

Backend work is on `codex/project-delete-period`, based on `bbabed5`.

- `GET /api/projects?status=deleted` is the explicit owner-only trash list. Items include `deletedAt`, `archivedAt`, `periodStart`, and the current `version` for restore.
- DELETE returns `{ok:true,id,deletedAt,version}`; use this new version for immediate undo. Normal project detail and nested routes return 404 for a deleted project. A stale mutation returns 409 where applicable; an invalid restore body returns 400.
- Restore accepts only `{expectedVersion,deleted:false}`. At exactly 30 × 24 hours after `deletedAt`, it returns `restore_expired` (409). Restoring preserves the original archive status and all saved links; it does not dispatch to providers.
- `periodStart:null` clears the stored override and returns the KST creation date fallback. Both a start edit and a deadline edit validate the resulting date range. Habit periods remain on their existing API.
- New local-only migration: `0037_project_delete.sql`. Do not update the mobile deployment fingerprint or deploy this Worker before a separately reviewed migration rollout.

### Purge decision — resolved (A), 2026-11-26

The owner selected A: release soft delete and the 30-day restore window only. After the window, tombstones stay hidden with their data and links intact; restore returns `restore_expired`. There is no physical delete, purge endpoint, purge scheduler, or reference-nullability migration. This completes the backend scope; UI follow-up is tracked separately. Historical implementation reports mentioning a pending decision are superseded by this entry.

### Owner rollout decisions recorded by Claude (2026-11-26)

The owner selected A and approved the reviewed 0037 one-off rollout, followed by the delete/trash/progress-cells/new-project-scroll release together. The current Codex request prepares and locally verifies the one-off job; it does not dispatch the job or push deployment/ops branches. Deployment evidence must be recorded by the actual rollout task.
