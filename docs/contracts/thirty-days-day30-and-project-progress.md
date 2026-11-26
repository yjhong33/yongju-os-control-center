# Proposed contract: 30 Days observation data, Day 30 report, project progress in lists (Codex handoff)

Status: **backend implemented and locally verified (766/766); no remote migration/deployment.** Claude Code, 2026-11-26, from the owner's decisions in this session.
Claude does not change routes or D1 schema; the UI for each item follows once its part lands.

## Owner decisions (2026-11-26)

| # | Decision |
|---|---|
| D1 | Project purge: **(A)** soft delete + 30-day restore only; no physical purge; expired items stay hidden. |
| D2 | Apply `0037_project_delete.sql` to the trial D1 (reviewed one-off job, as for 0036). |
| D3 | Deploy delete/trash/progress cells/new-project scroll together after D2. |
| D4 | 30 Days: failure reasons (A1) and check times (A2). |
| D5 | Day 30 report and next-cycle setup (D9 + E4 / N9). |
| Ideas | Approved: N3 calendar density × habits, N4 deadline-risk on Home, N9 next 30-day cycle, N10 one-line note on a missed day. N2 (weather × habits) already exists: Insights › 달성률 추이 › 날씨별. Not now: N1, N5, N6, N7, N8. |

## C3 — Why a day was missed, and when items were checked (A1, A2, N10)

Today a missed item-day is only the absence of a row in `personal_os_day_checks` on a closed day; there is no reason.
`checked_at` already exists for done checks.

Proposal (additive):
- New table `personal_os_day_misses(user_id, item_id, date, causes_json, note, updated_at)`, PK (user_id, item_id, date),
  FK to `personal_os_day_items`. `causes_json`: array of preset keys `tired | overtime | plans | forgot | environment | other`
  (0–3, unique). `note`: ≤ 140 chars or null.
- `PUT /api/life/30days/projects/:id/day/:date/items/:itemId/miss` body `{ causes: string[], note: string|null }` →
  `{ ok, miss }`. Allowed for today and closed days within the period; `invalid_input` 422 for unknown keys or a done item-day.
  `DELETE` the same path clears it. Checking the item done clears its miss row (same batch).
- Day response (`GET …/day?date=`): each item gains `checkedAt` (ISO or null) and `miss` (`{causes, note}` or null).
- Insights record gains misses so the client can show "실패 사유 Top 3" (shown after ≥ 3 reasons).

UI (Claude): on a missed or past-unchecked item, a small "왜?" chip row (피곤 · 야근 · 약속 · 잊음 · 환경 · 기타) and one
optional line; Insights gets "실패 사유" and "체크 시각" (median time per item, e.g. 기상 06:41).

## C4 — Day 30 report in one read (D5)

The client already computes Insights from up to 8 day reads (`computeThirtyDayInsights`, pure, tested). The proposed
route in `docs/contracts/thirty-days-insights.md` (`GET …/projects/:id/insights`) is enough for the report: implement it,
including the C3 misses (top causes per item) and median check time per item. No new aggregate beyond that.

UI (Claude): "30일 리포트" opens on the last day and after the period: per-item rate, best/worst weekday and weather,
recovery, top causes, then **다음 30일** (N9): per item 유지 / 수정 / 빼기, then start the next challenge with the kept and
edited items through the existing `POST /api/life/30days/projects` (Codex: confirm it accepts an item list and a start date;
if not, extend it additively).

## C5 — Progress in the projects list (U3, N4)

Cards on Home and Projects need, per goal project, the task counts and the period, without one detail read per card.

- `GET /api/projects` items gain `progress: { done: number, total: number }` (live, non-archived steps of that project)
  next to the existing `periodStart` and `targetDate`. One grouped COUNT query; no new table.

UI (Claude): small progress cells on goal cards with a deadline (same rule as the detail), and on Home the projects that
are behind ("N칸 늦음") sort first in 프로젝트 with a warm marker.

## N3 — Calendar density × habits

Client-only once C4 lands: count each day's timed calendar events (existing calendar read) and compare item completion on
busy (≥ 4 events) vs light days in Insights. Codex: confirm the calendar read can return 30 days in one request, or add
`from/to` to it.

Implementation details and exact response fields: `docs/contracts/thirty-days-results-and-report.md`. UI remains Claude’s follow-up.
