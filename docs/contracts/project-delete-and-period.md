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
| Purged | nowhere | no |

- Additive migration: `life_projects.deleted_at text NULL`.
- `DELETE /api/projects/:id` body `{expectedVersion}` → `{ok:true,id,deletedAt}`. `version_conflict` 409, `not_found` 404.
- `PATCH /api/projects/:id {expectedVersion, deleted:false}` restores within 30 days, else `restore_expired` 409.
- Every project read (lists, Home cards, calendar projections, search, mail-label routing) excludes `deleted_at IS NOT NULL`.
- Purge after 30 days: project row and its own steps, milestones, weekly reviews and calendar colour.
- **Owner decision (2026-11-26): records stay.** Notes/journal, saved mail and attachments, library items and Lam records
  linked to the project are **not** deleted: on purge their `project_id` is set to NULL (they remain in their own lists,
  search and archives). Gmail label links to the project are removed; nothing changes in Gmail.
- Habit challenges (`kind='habit'`, `experiment-*`): same contract; their day results go with the project.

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
