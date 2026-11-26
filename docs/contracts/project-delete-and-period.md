# Proposed contract: project delete and goal-project period (Codex handoff)

Status: **proposal, not implemented.** Written by Claude Code on 2026-11-25 from the user's requests in this session.
Claude Code does not change server routes, D1 schema or permissions; the UI for both items waits for this contract.

## 1. Delete a project (user: "프로젝트를 삭제하는 기능이 없네")

Today a project can only be archived (`PATCH /api/projects/:id {archived:true}`). `lib/life/journal-api.mjs` refuses
permanent deletion ("Archive the item instead"), and DECISIONS.md requires explicit approval for deletion, so the
policy below needs the owner's decision before it is built.

Proposal: **soft delete with a 30-day restore window**, separate from archive.

| State | Shown in | Restore |
|---|---|---|
| Archived (`archived_at`) | Projects › 보관함 | any time |
| Deleted (`deleted_at`, new) | Settings › 휴지통 only | within 30 days |
| Purged | nowhere | no |

- Additive migration: `life_projects.deleted_at text NULL`.
- `DELETE /api/projects/:id` body `{expectedVersion}` → `{ok:true,id,deletedAt}`. `version_conflict` 409, `not_found` 404.
- `PATCH /api/projects/:id {expectedVersion, deleted:false}` restores within 30 days, else `restore_expired` 409.
- Every project read (lists, Home cards, calendar projections, search, mail-label routing) excludes `deleted_at IS NOT NULL`.
- Purge after 30 days: project row and its own steps, milestones, weekly reviews and calendar colour. **Open questions for
  the owner:** do notes, saved mail and Lam records linked to the project get purged, or unlinked and kept?
  (Recommendation: keep and unlink — they are the user's own records.)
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
from `gridShape`. **Decision for the owner:** what a filled cell means —
① time elapsed, ② share of tasks done, ③ both (outline = elapsed, fill = done; ahead/behind visible). Recommended: ③.
