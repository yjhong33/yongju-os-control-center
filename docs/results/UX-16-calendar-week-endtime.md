# UX-16 — Calendar week title previews, compact month titles, new-event end time (Claude → Codex handoff)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-16-calendar-week-endtime.md`](../../TASKS/2026-10-22-ux-16-calendar-week-endtime.md).
  Branch `claude/UX-16-calendar-week-endtime` from `origin/codex/mobile-deploy` **d220b32**. It includes the UX-13 month change
  (cherry-picked as 9beff06 from 460f6ed, which had not been integrated, so phones still showed the 12px titles).
- Frontend only. No server, route, schema, auth or data change. Google Calendar responses in tests are mocks.

## What changed

| Area | Change |
|---|---|
| Month (UX-13) | Cell titles 10px with up to 2 lines on phones, 11px on one line on desktop, each with an ellipsis; "+N" unchanged. |
| Week, phones (<1024px) | Each day in the date strip shows up to three short titles (same pills as the month: all-day chips, timed dots, multi-day bars, 10px, ≤2 lines) and "+N". Works for **Google Calendar** and **LAM Research** (same per-date items as the month). The selected day uses the month's soft highlight so titles stay readable; the date dot is replaced by the titles. Full titles are in each day's accessible name and the list below. Desktop keeps the week grid and hides strip titles. |
| New event | Choosing **Start** sets **End** to one hour later. 23:00 or later moves the end date to the next day (when the event ended on its start day); moving Start back undoes that. A manual End stays until Start changes again. Editing an existing event never moves its End (title-only edits still send no time fields). |

## Verification (built Worker, isolated D1, synthetic owner, Chromium emulation)

| Command | Result |
|---|---|
| `node tests/ux16-calendar-week-endtime.browser.mjs` (new) | PASS 360/390/430/1440 × Midnight/Light: month 10px (11px desktop); week strip 3 titles at 10px, ≤2 lines, ellipsis, "+1", inside the day, full titles in the name, no sideways scroll; LAM Research week shows the same items as the month at 10px (REAL lam-journal/library data); desktop strip has no titles and the grid shows LAM; new event 14:30→15:30, manual end kept, 23:30→00:30 next day, 09:15→10:15 same day, create payload 09:15–10:15 (MOCK); existing event end unchanged. |
| ux08 (both), ux09, ux10, ux11, ux12, ux13-visible-navigation, ux14 browser suites | All PASS |
| `AUDIT_STRICT=1` design audit · unit tests (65 files, one at a time) · `tsc` · lint · `validate:project` · `build` · `git diff --check` | No findings · 65/65 · pass · 0 errors (30 warnings) · pass · pass · pass |

Captures: `docs/evidence/ux-16/` (week-360-dark, week-lam-390-light, week-1440-dark).

## Not verified

- Real Android/iPhone reading of 10px titles; native time pickers (the test fills the input).
