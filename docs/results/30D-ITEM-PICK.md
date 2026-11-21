# 30D-ITEM-PICK · One habit, one item (2026-11-21)

Request: to-do names typed freely ("독서하기", "책 읽기") split one habit into several records; pick from a list instead,
and type only genuinely new habits. Also: per-weekday defaults (e.g. wake-up target only on weekdays).

## Done (frontend, existing API only)

- `lib/personal-os/item-match.mjs`: compares names by meaning — ignores spaces, punctuation, clock times ("06:45"),
  amounts ("20분", "1시간") and endings ("하기"), plus a catalogue of common habits with their synonyms
  (독서 = 책 읽기 = reading, 운동 = 헬스 = 러닝, 회고 = 일기 = 저널, 산책 = 걷기 …). "기상" and "기상 직후 물" stay different.
- 30 Days › 할 일 편집: under the field, chips to pick — earlier (deleted) items first (⟲; choosing one **restores the same
  item**, so its record continues), then common habits not on the list. Typing filters the chips by meaning.
- Before a typed name is saved: same as an active item → not added ("이미 목록에 있어요"); same as an earlier item → offer
  "다시 켜기" or keep typed; a common habit worded differently → offer its usual name or keep typed; otherwise added.
- Home › 오늘 지킨 일 quick add: the same rule (inline).
- Delete already existed (archive with undo; history kept in insights) — unchanged.

## Not done: per-weekday targets

Needs a server + D1 change (rates, streak and history are computed server-side and count every item every day). Proposed
contract: `docs/contracts/thirty-days-item-schedule.md` (schedule table with `effective_from`, so past rates don't change).
Owner: Codex; the remote migration needs the user's approval.

## Verification

`tests/item-match.test.mjs` (6/6, in `test:all` 694/694), `tests/thirty-days-item-pick.browser.mjs` (real API on the built
Worker + isolated D1: chips, restore keeps the item id, active duplicate blocked, preset name, new item, Home quick add),
validate / typecheck / build pass, lint unchanged from base. `personal-os-ui.browser.mjs` has the same 8 failures on the
deployed base (older habits screen touch targets, alert ambiguity) — not caused by this change.
Evidence: `docs/evidence/30d-item-pick/`.

## Round 2 — per-weekday targets (2026-11-21, user: "너가 직접 해줘")

Implemented end to end (D1 migration 0035, API, server-side rates/streak/history, edit UI). Contract and details:
`docs/contracts/thirty-days-item-schedule.md` §7. Each item's weekday button opens 월–일 + 매일/평일/주말; a change saves at
once and applies **from today** (past rates unchanged). Off days: not on the check list (shown as "쉬는 요일"), not counted,
can't be checked, `na` in history; a day with nothing scheduled doesn't break the streak.

Verification: `test:all` 698/698 (new `thirty-days-weekdays.test.mjs`; migration-count / journal / golden tests updated for
the additive table and fields), `thirty-days-weekdays.browser.mjs` (390 light, 360 dark), `thirty-days-item-pick` and
`calendar-fill-delete` pass, validate / typecheck / build pass, lint same as base, deploy guard accepts the reviewed bundle
(`scripts/mobile-deploy-migrations.json`). **Remote D1 not yet migrated** — needs the owner's approval; the deploy workflow
refuses to deploy until 0035 is applied. Evidence: `docs/evidence/30d-weekdays/`.
