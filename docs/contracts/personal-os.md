# Personal OS persistence API

`/life/experiment` uses the authenticated user's D1 records through one server API. All reads and writes derive `user_id` from `getChatGPTUser()`; request bodies cannot select an owner. The API does not call an LLM and stores reflection text verbatim.

## `GET /api/personal-os`

Initializes the owner's fixed 2026-11-06–2026-12-05 experiment, five baseline habits, and the empty career decision record with `INSERT OR IGNORE`, then returns the persistent snapshot and server KST date. It does not create sample tasks or invent goal/project data.

```http
GET /api/personal-os
```

```json
{
  "today": "2026-11-08",
  "snapshot": {
    "source": "persistent",
    "habits": [{ "id": "wake", "name": "06:35 기상", "slot": "morning", "order": 0 }],
    "habitLogs": {},
    "tasks": [],
    "reflections": {},
    "decisions": [{ "id": "career-transition", "title": "삼성디스플레이 → Lam Research Field Process Engineer", "options": "", "hard": "", "gaveUp": "", "criteria": "", "process": "", "learned": "", "interpretation": "" }]
  },
  "context": { "goal": null, "project": null, "projects": [] }
}
```

The adapter's `snapshot` has the same shape as `demo-adapter.mjs`; related `context` is a sibling in the HTTP response and does not alter the adapter's snapshot contract. `context.projects` is read from the existing `life_projects` and `life_goals` tables, scoped to the authenticated user. The experiment can link to one owned Life project. Newly created tasks inherit that project link. If there is no Life project, the UI links to `/life` to create one.

## `POST /api/personal-os`

Every write includes a client-generated UUID in `clientMutationId`. The server stores the result under `(user_id, client_mutation_id)` in the same D1 batch as the write. Replaying an ID returns the original JSON response without repeating the write.

Habit state:

```json
{
  "operation": "habit.set",
  "clientMutationId": "3d873b3b-3379-4612-a4c1-a910a20a1ff1",
  "habitId": "wake",
  "date": "2026-11-08",
  "state": "failure",
  "causes": ["피곤함"]
}
```

```json
{ "result": { "state": "failure", "causes": ["피곤함"] } }
```

The unique key is `(user_id, habit_id, day)`. `unknown` deletes the row. `success`, `failure`, and `not_applicable` are persisted by upsert; missing rows are returned as unknown.

Task create:

```json
{
  "operation": "task.create",
  "clientMutationId": "51dd1fe6-afd8-49d8-9af9-e3bab15b1025",
  "task": { "title": "내일 자료 검토", "dueDate": "2026-11-09", "status": "open", "priority": true, "repeat": "none", "source": "30-day experiment" }
}
```

```json
{ "result": { "id": "<generated-id>", "title": "내일 자료 검토", "status": "open", "dueDate": "2026-11-09", "priority": true, "completedOn": null, "source": "30-day experiment", "repeat": "none", "projectId": null, "createdAt": 1794132000000 } }
```

Task updates/deletes use `operation: "task.update"` with `id` and `patch`, or `operation: "task.delete"` with `id`. Every SQL read/update/delete includes authenticated `user_id` and experiment id. Overdue open tasks remain open. When a task becomes completed, `completedOn` is calculated in `Asia/Seoul`.

Reflection save:

```json
{
  "operation": "reflection.save",
  "clientMutationId": "6df4969c-1690-4509-a4f9-0bc1e2b158e7",
  "date": "2026-11-08",
  "reflection": { "answers": ["원문 1", "", "", "", "", "내일 할 일"], "freeText": "일기 원문\n그대로" }
}
```

```json
{ "result": { "answers": ["원문 1", "", "", "", "", "내일 할 일"], "freeText": "일기 원문\n그대로" } }
```

Reflection rows upsert by `(user_id, experiment_id, day)`. No summarization or interpretation runs.

Decision update uses `operation: "decision.save"`, the `career-transition` id, and a patch containing one or more of `options`, `hard`, `gaveUp`, `criteria`, `process`, or `learned`. `interpretation` is intentionally not writable and remains empty.

Project link uses `operation: "experiment.link_project"` and `projectId` (or `null` to unlink). The selected `life_projects` row must be owned by the current user.

## Schema and limits

Additive migration `drizzle/0005_chubby_norrin_radd.sql` creates `personal_os_experiments`, `personal_os_habits`, `personal_os_habit_logs`, `personal_os_tasks`, `personal_os_reflections`, `personal_os_decisions`, and `personal_os_mutations`. It does not alter existing tables. The migration has only been applied to the in-memory SQLite test fixture in this task; it has not been applied to local persistent D1 or production.

`repeat` values are stored (`none`, `daily`, `weekday`) for UI compatibility. The server does not yet materialize recurring task instances. Habit definitions are currently the five baseline habits; user-managed habit create/edit is not implemented.

The API does not yet provide a Needs Attention/email source, independent milestone records, or a standalone weekly-review journal. Weekly Review currently summarizes persisted daily reflection/task/habit data in the Insights UI. These gaps are kept visible instead of presented as completed functionality.
