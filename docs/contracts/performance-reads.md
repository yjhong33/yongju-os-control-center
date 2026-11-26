# Performance reads — 2026-11-26

No schema, permission, provider scope, global private cache or scheduler changes. Existing authenticated owner predicates and private/no-store responses remain.

## Home

`GET /api/home/bootstrap?date=YYYY-MM-DD&sections=life,tasks,attention,week,thirtyDays`

`sections` is optional: absence retains the existing five-section behavior/body. A supplied comma-separated non-empty subset must use exact unique names; unknown names, empty/duplicate values or repeated sections/date parameters return 400 before data work. Unselected section values remain null and have no error. Authentication failure is still whole-response 401, while selected section storage errors stay isolated and sanitized.

Cold Home starts two parallel requests: `sections=life` and `sections=tasks,attention,week,thirtyDays`. Only Life and the existing layout-settings readiness gate unlock the first screen. This intentionally adds one HTTP request compared with the previous combined bootstrap, removing its slowest-optional-section dependency rather than increasing backend work. Calendar/provider behavior is unchanged. The default bootstrap still supports old clients.

Home's Lam summaries fetch only existing displayed metadata, omitting long answers/quiz details from the DB result. Other Lam/footprint/detail contracts remain full.

## Shared Insights

`GET /api/life/30days/projects/:id/insights?period=all&include=record`

Only `include=record` is accepted (otherwise 422). Without include, the previous response is unchanged. With include, append the already-built bounded owner-scoped `record:{items:[{itemId,label,byDate}],weekly}`. Existing date/item/calculation bounds still apply. Records contain only the data already exposed through the owner's day history; no extra DB query or provider request is needed.

Insights, report, observations and calendar-density panels use the same request key. They share pending work only; successful/error payloads are not retained by this new coordinator. Mutations invalidate pending associations before and after writing. A superseded task cannot remove a newer pending task. Last-request-wins guards prevent an older Insights refresh overwriting a newer one. Component state retains the local record as before, so changing all/week/d7 filters has no network round trip. No new localStorage/IndexedDB/Worker/CDN caching is introduced.

## Calendar

The existing events endpoint retains from/to, KST overlap, exclusive to, cancellation, source and owner semantics. Projected start/end filter data in SQL before payload transfer/JSON parsing. A 1ms candidate margin preserves the existing JS filter around rounded projections, and null projections retain the original JS fallback. No new range index is claimed; improving index scans across multiple calendars is a separate migration decision.
