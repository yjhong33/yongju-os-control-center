# PROJECTS-V2-01 — projects and concurrent habit challenges

Existing OIDC session and owner-scoped D1 only. All responses private/no-store. Existing single-30-Days routes, records, mutation UUID receipts, checks, calendar/insights and period PATCH remain compatible. Project responses add `kind: "habit" | "goal"` and `why: string|null`; kind is immutable. Legacy experiment-* projects migrate to habit; other projects default goal. Generic POST /api/life type project remains goal; targetDate:null on the existing versioned PATCH /api/projects/:id clears the due date.

## Habit challenges

`POST /api/life/30days/projects` (200), atomic and UUID-idempotent:

```json
{"title":"Morning","why":"Have a calmer day","start":"2026-11-25","end":"2026-12-24","items":[{"label":"Water","weekdays":127},{"label":"Walk","weekdays":31}],"clientMutationId":"2aca7b40-b8d9-4dbc-9a28-a6b7915bbf80"}
```

Title trimmed 1–160 characters, optional why <=5000 (null permitted), ordered ISO dates <=3651 inclusive days, 1–12 unique nonempty labels (existing 30-character rule), masks 1–127, default 127. Response `{challenge:{id,title,kind:"habit",why,start,end,dayNumber,totalDays},items:[{id,challengeId,label,sortOrder,weekdays,done:false}]}`. No tasks/demo habits/other projects are created. Concurrent distinct creations are allowed; repeating the UUID replays the first response.

`GET /api/life/30days/projects` → `{challenges:[...]}` includes unarchived habit projects, newest first, including planned/ended/paused with status. `GET /api/life/30days/projects/:id` → `{challenge:{...}}`. `PATCH /api/projects/:id` accepts `why` with existing expectedVersion for habits only. Existing title and period edit routes remain in use. Existing `/active` keeps choosing the legacy experiment first for existing clients; when there is no legacy experiment it can return the newest habit challenge. Old day/active titles and shapes for legacy experiments remain unchanged; new challenge day metadata uses its actual title.

`GET /api/life/30days/today` takes no query (server KST today):

```json
{"date":"2026-11-25","challenges":[{"id":"habit-uuid","title":"Morning","kind":"habit","why":"Have a calmer day","start":"2026-11-25","end":"2026-12-24","dayNumber":1,"totalDays":30,"status":"active"}],"items":[{"id":"item-uuid","challengeId":"habit-uuid","challengeTitle":"Morning","label":"Water","sortOrder":0,"weekdays":127,"done":false,"dayNumber":1,"totalDays":30}]}
```

Only active, unarchived challenges whose period contains today; only existing, unarchived items scheduled today. Project order is created_at DESC/id; item order within it is sort_order/created_at/id. No eligible challenges → both arrays empty. This is a bounded-day indexed read, not N calls to the full historical day endpoint.
Check with existing `PUT /api/life/30days/items/:itemId/checks/:date` `{done:true,clientMutationId:"<uuid>"}`. Server resolves the item's owner/project; never trust a client-provided challengeId. Responses and today/yesterday edit rules are unchanged. Calendar/stats/insights remain per challenge via existing project-scoped routes.

## Milestones (goal projects)

`GET /api/projects/:id/milestones` → `{ok:true,items:[{id,projectId,title,dueOn,doneAt,position,version}]}` ordered position/id. Maximum 200 milestones per goal.
`POST` same path: `{title:"Prototype",dueOn:"2026-12-01",position:0}` → `{ok:true,item:{...,version:1}}`. dueOn optional/null; done optional boolean.
`PATCH /api/projects/:id/milestones/:milestoneId`: `{expectedVersion:1,done:true}` → item version 2, server doneAt. Editable title/dueOn/position/done; false clears doneAt.
`DELETE` same item path: `{expectedVersion:2}` → `{ok:true,id:"...",deleted:true}`.
Stale/missing version → 409 version_conflict (missing malformed version →400). Foreign project/item →404. Habit project →409 wrong_project_kind. Project archive races are guarded transactionally.

## Weekly reviews

`GET /api/projects/:id/reviews/:weekStart` → `{ok:true,item:null|{projectId,weekStart,completedSummary,nextActions,version}}`.
`PUT` same path:

```json
{"expectedVersion":0,"completedSummary":"Walked four days","nextActions":["Walk Monday","Prepare water","Sleep earlier"]}
```

Monday <= server KST today; summary <=5000 characters, exactly three nonempty strings <=300 each. expectedVersion 0 creates, otherwise exact stored integer version; conflict 409. Returns item version 1 on creation. Works for either project kind. Does not overwrite existing daily reflection, weekly-kept or Personal OS weekly reflection contracts.

## Calendar colors and cached events

`GET /api/projects/:id/calendar-color` → `{ok:true,item:null|{projectId,colorId,version}}`.
`PUT` same path `{expectedVersion:0,colorId:5}` → item with version1; integer 1–11, unique per user. Existing mapping updates require its version. Color occupied by another project →409 color_in_use; no automatic reassignment. `DELETE` with expectedVersion removes only this mapping.

`GET /api/projects/:id/events?from=2026-11-25&to=2026-12-02`: ISO KST dates, [from,to), >0 and <=92 days. Returns `{ok:true,from,to,state,source:"site_db",events:[...]}` using the existing calendar event shape plus `colorId`, `projectId`, `classification:"color"|"title_tag"`.
Only current generation of the existing primary calendar cache, non-cancelled overlapping events, valid connected/configured/cached account with no failure and within existing freshness rules. No connection/unusable cache → empty events with state; no provider request or new scope. Max1000 candidate events; larger ranges return 422 range_too_large instead of silently truncating.
A mapped event color wins over all tags. If no project owns its color, fallback is the first `[exact project title]` tag that uniquely identifies an unarchived owner project (duplicate names are skipped). Case-sensitive, no fuzzy match. Another project's mapped color cannot be stolen by this project's tag. Secondary-calendar cache rows never qualify. Classification uses current mappings/titles, not a stale stored project assignment.

New project execution routes use `{ok:false,code}` errors: 400 invalid_contract, 401 unauthenticated, 403 origin_rejected, 404 not_found, 409 version_conflict/project_archived/wrong_project_kind/color_in_use/milestone_limit, 422 range_too_large, 503 storage_unavailable. Thirty-Days extensions retain `{error:{code,message}}` and existing 422 validation/UUID rules. Unsafe origin requests are rejected; unknown/duplicate query/body keys are rejected on new routes. Existing records and unknown errors are not exposed in logs.

## Account backup compatibility

The existing personal-records/v2 JSON adds optional records.project_milestones, records.project_calendar_colors and records.project_weekly_reviews arrays. Existing fields/format remain unchanged, and kind/why travel with projects. Import recognizes those new arrays after parents; credentials/calendar caches remain excluded. Pre-migration schemas may omit the three arrays, but storage/quota errors must not silently omit them.

## Migration and integration

Additional SQL migration `0037_projects_v2.sql` reserves 0036 for the independent D1-READ-BUDGET-01 work. This branch starts at 001f67c and does not reapply that separate task. Drizzle snapshot/journal follow this branch's actual history; combining independent migrations requires reconciling snapshot/journal positions before pipeline application. No remote SQL or deployment is authorized/performed here.
New owner/project/date indexes cover today, schedules/checks, milestone order, reviews, title tags and cached calendar ranges. Details and local rows_read evidence are in docs/results/PROJECTS-V2-01.md. Claude can use the new APIs after integration/migration; no UI file is changed in this task.
