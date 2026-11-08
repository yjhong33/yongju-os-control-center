# Proposal — Personal OS task repeat rules and project link (Claude → Codex)

Status (2026-11-08): **§1 superseded** — Codex implemented daily/weekly rules as separate templates (`docs/contracts/personal-os.md` “Recurrence templates versus dated outcomes”) and the screen uses them. **§2 (projectRef) is still a proposal.** Original text:

> Status: proposal, not implemented. The current contract (`docs/contracts/personal-os.md`) rejects any non-null
`recurrence`, and a task only carries a free-text `source`. The screen shows Repeat as disabled with “Not available yet”,
and the Project picker stores the chosen Curlio project's **title** in `source` (a label, not a link). Nothing here is
claimed as saved.

## 1. Repeat rules

Frontend type (`app/components/v2/personal-os/types.ts`):

```ts
type TaskRecurrence = { rule: "daily" | "weekdays" | "weekly"; weekday?: 0|1|2|3|4|5|6; until?: string | null };
```

Proposed behaviour (to confirm before implementation):

- `POST /projects/:id/tasks` and `PATCH /tasks/:taskId` accept `recurrence: TaskRecurrence | null`. `weekly` requires
  `weekday`; `until` is an ISO date ≥ the first due date, ≤ period end + 3651 days.
- A repeating task is one **series**. Completing an occurrence records `completedOn` for that date and the series'
  next `dueDate` advances to the next matching day (KST). No background job, no automatic overdue/failed writes.
- `GET /projects/:id/day` returns the occurrence for the selected date in `tasks` with a `recurrence` field and a stable
  `seriesId`; completion of an earlier occurrence never completes later ones.
- Editing/deleting asks “this one / this and following” → `scope: "one" | "following"` on PATCH/DELETE.
- Same `clientMutationId` replay, 409 and 404 rules as the rest of the contract. D1: additive columns/table only.

Frontend once available: enable the Repeat segmented control in the task sheet, show a repeat icon + rule on the row,
and add the scope question to edit/delete.

## 2. Project link

Today: `source` (≤300 chars) holds a label; the picker offers `30일 실험` plus active Curlio project titles.

Proposed: optional `projectRef: { kind: "life_project", id: string } | null` on tasks, validated as the same user's
non-archived project (404 otherwise). `source` stays as the display label for older rows. The row then links to
`/projects?id=<id>`. Removing a Curlio project keeps the task and clears the link (no cascade delete).

## 3. Open decision

Whether the bootstrap-created `life_projects` row for the experiment appears in the Curlio Projects list as an ordinary
project (it already has its own entry card). See `docs/personal-os/CURLIO_FRONTEND_HANDOFF.md` §12.
