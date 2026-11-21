# 30D-MANAGE-UX · 할 일 관리 usability redesign (2026-11-22)

Request: "좋은데 뭔가 불편해 — 사용성 관점에서 비판적으로 다시 검토하고 최대한 보완" (as a first-time user; what people expect
from habit apps; design, verify, iterate).

## Review of the previous edit screen (as a new user)

| # | Problem | Effect |
|---|---|---|
| 1 | Every row: open text field + set button + red delete | Felt like filling a form; 11 red buttons; easy accidental rename/delete |
| 2 | Moving items into Routine/Weekend one at a time (2 taps each) | ~22 taps to set up 11 items → sets stay unused |
| 3 | "매일" repeated on every row | Noise; schedule matters only when it isn't the default |
| 4 | No view of the daily load (weekday vs weekend) | The purpose of sets was invisible |
| 5 | No feedback at 9–11 items a day | Overload is a top reason people stop; habit apps keep a small core |
| 6 | Editing on whatever date was open (e.g. yesterday) | Mixed "today's record" with "my list" |

## Changes (common habit-app patterns)

- **Read-only grouped list** (매일 / Routine / Weekend / 직접 고른 요일); a row opens a **sheet**: name, schedule
  (매일 · Routine 월–금 · Weekend 토·일 · 직접), one 저장; **delete is last and small, with undo**.
- **여러 개 옮기기**: tick rows, then one tap moves them to a set.
- **Load line**: "평일 N개 | 주말 M개"; above 8 a day a gentle note (never a limit).
- **새 항목 sheet**: set + name + suggestions + the one-habit-one-item check together; an earlier item comes back with its
  record into the chosen set. Each set has its own "+".
- Opening the manager jumps to today. The 할 일 header shows Routine / Weekend for the day when sets are used.
- Schedules still apply from today; past days keep their rule (no schema change; uses 0035).

## Iterations

1. Built and screenshotted (390 light / 360 dark): flow worked; "매일" shown twice in the schedule picker, long notes.
2. "모든 요일" subtitle, shorter heavy-day note, Routine/Weekend label on the record header.

## Verification

`tests/thirty-days-manage.browser.mjs` (read-only rows, item sheet rename + Routine, bulk → Weekend, add sheet restores an
earlier item into Weekend with the same id, delete + undo, add cell opens the add sheet, no sideways scroll; 390 light,
360 dark), `thirty-days-item-pick.browser.mjs` (moved to the add sheet), `personal-os-ui.browser.mjs` 30 Days steps pass
(its other 8 failures are pre-existing on the older habits screen), `test:all` 709/709, validate / typecheck / build pass,
lint unchanged. Evidence: `docs/evidence/30d-manage/`.
