# 30 Days Project insights — proposed API contract (Claude → Codex handoff)

Status: aggregate Insights route is **implemented locally** (2026-11-26); remote rollout pending. Implemented reads in this branch: reflections list, daily weather. Frontend is unchanged; the sections below identify the new API handoffs.

## Current Insights computation (frontend only)

- `app/components/v2/personal-os/thirty-days-insights.tsx` calls the existing `GET /api/life/30days/projects/:id/day?date=` once per 4 elapsed days (`coverageDates`, at most 8 calls for 30 days). Each response's `history` covers the selected date and the 3 days before it.
- `lib/personal-os/thirty-days-insights.mjs` merges the responses (`mergeDayViews`) and computes everything (`computeThirtyDayInsights`). It is pure and deterministic, covered by `tests/personal-os-30days-insights.test.mjs`. There is no model call and no generated text; sentences are fixed templates.
- The definitions follow `docs/design/30days/HANDOFF.md` §6: today is never scored, ripple effect returns sample days and `lowConfidence` when either side is under 7 days, and the weekday pattern is `null` below 14 recorded days.

## Proposed route

`GET /api/life/30days/projects/:id/insights?period=all|week|d7&base=<itemId>`. Session-scoped like the other 30days routes, read only.
The response is the return value of `computeThirtyDayInsights(experiment, record, { period, baseItemId, activeItemIds })`, where `record` is built directly from `personal_os_day_items` / `personal_os_day_checks` / `personal_os_day_weekly_keeps` instead of from day responses. Errors: 401 unauthorized, 404 not_found, 422 invalid_input (unknown period).

## Gaps the server route would close

1. **Fewer requests.** One request replaces up to 8 day requests.
2. **Reflection keywords** (design §3.3 ⑦) are not shown. There is no endpoint that lists reflections across dates. Keyword counting would need an agreed rule; no LLM.
3. **Rename history** (`personal_os_day_item_revisions`) is not shown in Insights.

No D1 schema change is needed for 1. Once the route exists, the frontend swaps `load()` to call it and keeps the same rendering.

## Implemented: reflections list (frontend handoff to Codex, 2026-11-15)

Insights now shows "회고 모아보기" (every day reflection written so far). The list route is now implemented. The unchanged client still reads the
existing `GET /api/life/30days/projects/:id/day?date=` once per elapsed day (≤ 30 reads, five at a time, only when the
section scrolls into view). Implemented replacement, read-only and owner-scoped like the day route:

`GET /api/life/30days/projects/:id/reflections?from=YYYY-MM-DD&to=YYYY-MM-DD`
→ `200 { reflections: Array<{ date: string; dayNumber: number; body: string; updatedAt: number }> }` (non-empty bodies only,
newest first; `from`/`to` default to the experiment period, clamped to today). Errors follow the day route (401, 404 for
another user's project). When it ships, `thirty-days-reflections.tsx` switches to one request; nothing else changes.

## Implemented: daily weather for "날씨별 패턴" (frontend handoff to Codex, 2026-11-20)

The user asked to show the day's weather as an icon in 30 Days insights and to compare completion by weather. Today the
app previously kept only the *current* weather (`weather_cache`, one row per user, replaced every 15 minutes). The implemented daily API now retains closed-day data by location revision, read-only and owner-scoped, using the saved weather location:

`GET /api/weather/daily?from=YYYY-MM-DD&to=YYYY-MM-DD`
→ `200 { ok: true, location: { label }, days: Array<{ date: string; code: number; tempMax: number; tempMin: number; precipitationMm: number }> }`
(KST dates; ≤ 62 days; past days from the provider's historical/archive endpoint, stored once per date so a day is never
fetched twice; missing days omitted; 404 `weather_location_missing` when no location is saved). No new provider keys.

Frontend plan once it exists: a weather icon under each date in 달성률 추이 (날짜별), and a third view "날씨별" grouping
closed days by condition (맑음 / 흐림 / 비·눈) with the average completion of each (shown after ≥ 3 days per group).

### Implemented: day historyDays

`GET …/projects/:id/day?date=YYYY-MM-DD&historyDays=4..14` selects history[].days length; default 4. The historyDays parameter preserves legacy fields; the later C3 contract adds checkedAt and miss. Invalid counts return 422 invalid_input. Reflections ranges are inclusive, default to experiment period and clamp to the period and KST today; empty/whitespace-only bodies are omitted. Invalid/reversed ranges return 422, missing/foreign projects 404. Both routes use existing OIDC and owner predicates; no schema/provider/UI change.

Implementation: `lib/weather/daily-api.mjs`, contract: `docs/contracts/weather-daily.md`. Today/future dates are omitted; closed-day results are immutable per location revision. API implementation does not change frontend.

Server route implemented from the existing pure function; C3 miss data and KST median times are additive. See `docs/contracts/thirty-days-results-and-report.md` for the final contract.

## Proposed: per-check times for 골든 타임 (Claude → Codex handoff, 2026-12-07)

The owner asked for a "golden time" insight: when habits actually get done (weekday × 2-hour block) and how the whole
day goes by the time of its first check. The insights response only carries one `medianCheckTime` per item, so the
frontend cannot see individual check times. Additive, read-only, no schema change (`personal_os_day_checks.checked_at`
already exists):

`GET /api/life/30days/projects/:id/insights?…&include=record` → `record.checkTimes: Array<{ itemId: string; date: string; minute: number }>`

- One entry per check row in the period, `minute` = minutes since 00:00 KST (0–1439) of `checked_at`.
- Only checks made **on their own date** in KST (a check for yesterday made today is left out — its time says nothing about
  that day), and only for items whose record status on that date is `done`. Same owner predicate as the rest of the route.
- Omitted entirely (not `[]`) when `include=record` is absent, so older clients are unaffected.

Frontend (already in `claude/insight-premium-*`): `goldenTime()` in `lib/personal-os/deep-insights.mjs` (tested in
`tests/personal-os-deep-insights.test.mjs`) and a 골든 타임 panel in 패턴 리듬 that renders only when `record.checkTimes` is
present, locked until 7 days have a same-day check. Nothing else changes when the field ships.
