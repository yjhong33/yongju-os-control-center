# UX-06 — Home, header and mobile input (Claude → Codex handoff)

- Author: Claude Code, 2026-10-21. Branch: `claude/UX-06-home-header-density`, based on `origin/codex/mobile-deploy` 81d9e93.
- **Not deployed and not pushed to `codex/mobile-deploy`.** Codex integrates and deploys.
- No backend, schema, migration, auth or secret files were changed, and no new API was added. Synthetic data only.
- Separate from `claude/UX-05-gmail-flow-verify` (2ec236c, not yet integrated). The two touch different areas (UX-05: Gmail, mail requests and settings summary; UX-06: header, home and quick actions), but both add rules to `v2.css` in different places, so check that file when merging.
- The brief was cut off in section 3 (at "⋯ 메뉴와 완료 버튼은 서로"). This branch covers **sections 1–3** only. I took the cut-off line to mean "far enough apart that one isn't tapped by mistake". Later sections still need the original text.
- Design reference: the UI UX Pro Max skill (`~/.claude/skills/ui-ux-pro-max`) was available. I applied its checklist within the existing v2 tokens and components: 44px touch targets, no horizontal scroll, `keep-all` line breaking, `prefers-reduced-motion`, and checks in both themes. No new design system.

## API contract used (existing; nothing new)

| Screen | Data | Rule |
|---|---|---|
| 이번 주 도착 · mail and materials | `GET /api/library` `receivedOn` | Week = **Monday–Sunday, Asia/Seoul** (same as `project-execution-weekly.md` weekly concept). Only `weekStart ≤ receivedOn ≤ today`. `receivedOn` is the actual arrival date (Gmail imports use the mail's `internalDate` in KST, `lib/gmail/workspaces-api.mjs`), so an old mail imported today is not counted as this week's. |
| 이번 주 도착 · memos | `GET /api/life?view=life` journal `createdAt` (already in the response; only the front-end type was widened) | Memos whose creation date (KST) falls this week. `occurredAt` (the event date) is not used. |
| Project cards | `/api/projects` execution `nextStepTitle`/`nextStepDueOn`, `nextAction`, `plannedOn` | Shown: the real next to-do, plus a short due date when it exists. |

Request for Codex (optional): if the home ever has to separate an item's "arrival time" from its "import time" in the API itself, add an explicit field such as `arrivedAt`. For now `receivedOn` alone meets the requirement.

## Changes

| Area | Change |
|---|---|
| Header | "YONGJU OS" → **"홍용주"** (mark "홍"), still linking to `/`. Accessible name "홍용주 홈" contains the visible text. |
| Mobile keyboard | `keyboard-tabs.tsx`: the bottom tabs hide only when **a text field has focus, the device has a touch pointer, and the visible height has shrunk by at least 120px / 20%** (`visualViewport`, plus `innerHeight` when the page itself resizes). Date, select and checkbox inputs, focus with an external keyboard, desktop, and rotation without a focused field don't count. Changes are applied after a 120ms settle. Hidden with `visibility`/`transform` only, so the layout doesn't move. The completion notice also moves above the keyboard. |
| 이번 주 도착 | Renamed from "새로 도착". Each row shows title, source and date only, with a 2-line title and a link to the detail page; the "원문" button (44px) stays. Read items get a hollow dot; unread is also announced to screen readers. Removed the stale copy "관련 메일은 Gmail 연결 전이라…". Up to 5 items, then "N건 더 보기". |
| Project cards | Project name · short due ("기한 10/24" / "10/22 예정", only when there is an action) · the real next to-do (2 lines + **"전체 보기"/"접기"**, shown only when the text actually overflows) · **one action**: "완료" or, with no next to-do, "다음 할 일 정하기" (→ the project's 할 일 tab). Removed "다음 행동 없음 · 정하기" and the standalone "내일로". 내일로 미루기, 홈에 고정 and 프로젝트 전체 완료… moved into the ⋯ menu, placed at the far right of the card, away from 완료 (≥48px measured). |
| Completion feedback (fix) | After "완료", the refresh briefly re-renders the whole home screen and the card goes away, so **the completion message disappeared**; ux01 was failing on the baseline because of this. A module-level notice (`notice.tsx`, `role=status`) now survives the remount for 5 seconds. Wording: "‘제목’ 완료. 프로젝트는 계속 진행 중입니다." |
| Focus card | Its title uses the same 2-line + "전체 보기" pattern. |

## Verification

| Check | Result |
|---|---|
| `tests/ux06-home-header-density.browser.mjs` (new) | PASS — header name and home link; this week's arrivals (excluded: an old mail imported today, an item from last Sunday, a memo created 40 days ago; included: a memo with an old date but created today); card due date, 전체 보기/접기, 완료 and ⋯ ≥48px apart, no broken phrases, notice after completion; keyboard **Chromium mobile emulation** (focus only → tabs stay; text field + viewport shrink → hidden, save button visible above the keyboard; restored after blur and closing; ≤2 toggles; date field → stays; landscape → stays; rotation then blur → restored; desktop pointer → never hidden); 390/834/1440 × light/dark: no horizontal scroll, buttons on one line, headings not clipped, no white in dark, 0 page errors |
| `ux01-home-projects` | Failing on the baseline (completion message disappeared) → **PASS** (updated for the new labels and section name) |
| `ux04-work-projects`, `home-weekly-concept` | PASS |
| `ux02`, `ux03` | Fail as on the baseline (stale tests). Fixed on `claude/UX-05-gmail-flow-verify` |
| `note-archive-ui`, `v2-pages-ui`, `v2-personal-integrations-ui` | Fail in this environment, as on the baseline (they need a separate dev server or other environment) |
| `node --test tests/*.test.mjs` · `tsc` · `pnpm lint` · `validate:project` · `build` · `git diff --check` | 398/398 · pass · 0 errors (existing 29 warnings) · pass · pass · pass |
| Evidence | `docs/evidence/ux-06/` (before-home-390, home-390, home-dark-390, home-light-834, home-light-1440) |

**Not done on real devices:** the keyboard behavior was checked only in Chromium emulation. iOS Safari shrinks only the visual viewport and Android Chrome's behavior varies, so a check on a real iPhone/Android after deployment is still needed (memo, to-do and mail-request input fields; open and close the keyboard; rotate).
