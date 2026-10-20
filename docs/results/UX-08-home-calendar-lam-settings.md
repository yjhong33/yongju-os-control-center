# UX-08 — Home, calendar, Lam project and settings (Claude → Codex handoff)

- Author: Claude Code, 2026-10-21. Branch: `claude/UX-08-home-calendar-lam-settings`, based on `origin/codex/mobile-deploy` **7c2d717** (already contains Claude UX-05·06·07 and Codex's Gmail refresh/project archive).
- **Not deployed, not pushed to `codex/mobile-deploy`.** Codex integrates and deploys.
- No server route, D1 schema, migration, auth or secret was changed. Synthetic data only. The API contract and the parts that wait for Codex's UX-08 backend are in [`docs/contracts/ux-08-frontend.md`](../contracts/ux-08-frontend.md).
- Design reference: UI UX Pro Max (`~/.claude/skills/ui-ux-pro-max`). Applied within the existing v2 tokens and components: 44px targets, 16px mobile fields, line-height ≥1.5, back button preserves history (`pushState`), no new theme or design system.
- Not touched: the Lam project's English name (the user will rename it), Codex's `ux-08-backend` folder and files, and the UX-07 folder.

## Changes

| Area | Before → after |
|---|---|
| Header | "홍용주" → **YONGJU HONG** (mark "YH"), still the home link; accessible name "YONGJU HONG 홈". |
| Line breaking (all v2) | Root `overflow-wrap: anywhere` → `break-word`. `anywhere` shrank a flex item's min-content, which made button labels stack letter by letter. Korean keeps `keep-all`. Headings use `text-wrap: balance`. Paragraphs and list titles use `pretty`, so a short word isn't left alone on the last line. `.v2-break-any` is for URLs, IDs and mail subjects. In 진행 상황 a tight "A·B" no longer breaks at the dot (display-only word joiner). |
| Mobile fields | Every v2 input, textarea and select is 16px below 1024px, so iOS doesn't zoom on focus. Found by the new test in the shared Lam record form, whose fields were 14px. Pinch zoom stays allowed (viewport has no `maximum-scale` or `user-scalable`). |
| Home order | 날짜·날씨·메모 → 이번 주 컨셉 → **오늘 일정 → 프로젝트 다음 행동 → 이번 주 도착**. The **지금 할 일** and **Lam 학습** sections are gone from home. No data or feature behind them is removed: to-dos stay in projects, learning in the Lam project. |
| 오늘 일정 "+" | A small "+" (accessible name **일정 추가**) beside the heading opens the existing Google event form for today. After the server re-reads the saved event, the form closes and today's list re-reads. If creation isn't allowed, the "+" explains why (not configured / not connected / re-connect for the create permission) and never shows a form that can't save. |
| Project cards | Row 1: project name · short date (`기한 10/24`, red `기한 지남 10/19`) · ⋯. Row 2: a check button and the real next to-do (2 lines + 전체 보기). Without a to-do: small text link "+ 다음 할 일 정하기", not a box button. ⋯ sits on the name row, far from the check (≥150px at 390). |
| 홈에 고정 | Checked: pinning only broke ties before, so it barely changed the order. Now **pinned projects are listed first**. The pin is a line icon (lucide `Pin`) with the text "고정됨" for screen readers and a tooltip, so color isn't the only cue. The menu item has the same icon. |
| Calendar filters | Order **Google 일정 → Lam 학습**. First visit shows Google only. The choice is kept in `?show=` (back and refresh keep it). The **목표** chip and goal items are no longer drawn; goal data is untouched. |
| Calendar Lam 학습 | Uses the **same `/api/library` + `buildLessonIndex` as the Lam project**, so Day and topic match. A lesson sits only on its 수업 날짜. Tapping it shows Day · topic · 수업 날짜 / 도착 / 학습 (kept apart) and a **수업 보기** link to the real lesson detail. "‹ 캘린더" returns to the same date, view and filters. |
| Calendar create | Create needs `canCreate` (the UX-08 field; falls back to `canWrite` until it's deployed). Editing still needs `canWrite`. When saving isn't possible, the status line says "일정 추가 불가 · 설정". Removed copy: "[저장]을 누를 때만 …". Error and required-field messages stay. |
| Project detail | Removed from the detail: **전용 화면 연결** and **프로젝트 상태·실행 예정일**. Both moved to **설정 › 추가 관리 › 프로젝트 고급 관리**, one folded row per project, same APIs and values. The name's edit and archive icons sit beside the name instead of on their own row. |
| Tabs | Lam: 할 일 · **진행 상황** (was 온보딩) · 학습 · **메모**. The Lam **자료·메일** tab is gone, and an old `pt=materials` link opens 진행 상황. Other projects: 기록 → **메모**. Patent keeps 메일·자료함. |
| 할 일 form | The "기한 (선택)" heading and yyyy-mm-dd box are gone. Now one line: to-do · **calendar icon** · 추가. After a date is picked the icon shows `10/24` plus × to clear. The native picker opens on tap (input laid over the icon; `showPicker()` on desktop). The accessible name says what the date is ("기한 선택" / "기한 10/24, 바꾸기", "기한 해제"). The same control is used when editing a to-do. |
| Lam 진행 상황 | Two lists: **확인할 날짜·요청** (with **확인** → **확인됨**, reversible, stored per account through `/api/lam-onboarding`) and **메일에 적힌 일정·요청**. Each row shows the title, then the real date/status without "기한·일시" labels, then a short **날짜 미확인** badge, **Gmail 원문** and 확인 on one line, so the title gets the full width. Status labels say 확인, not 확정; item titles quoted from the mail stay as written. Removed: "메일 조사 ○○ 기준 · 자동으로 갱신되지 않습니다 · 줄을 누르면 …". The survey scope is one folded "출처". |
| Mail in Lam | The project's mail requests (메일 → 할 일 후보 → 할 일) moved into 진행 상황 under **메일**, plus "온보딩 메일 보기" (Gmail originals) and "이 프로젝트 자료". The row button "내용·요청 확인" → **메일 보기 / 메일 닫기** (also in patent). Lesson originals stay in the lesson detail as **Gmail 원문**. |
| Lesson text | Display-only reflow (`lib/lam/lesson-reflow.mjs`, unit-tested): a hard-wrapped prose line is joined to the next, and runs of blank lines become one paragraph gap. Tables, headings, lists, quiz options (A) ① Q1), answer/explanation labels and indented lines are never joined; no character is dropped or reordered. Body text is 15/24 at full contrast, about 68 characters per line. |
| Lesson source line | "Gmail 미연결" was hard-coded. It now reads the real `/api/gmail/status` (미연결 / 첫 읽기 전 / 연결됨 / 확인 필요). |
| 메모 tab | Memos of this project only. The Lam study records that used to be listed here are in 학습. No internal settings on this tab. |
| Settings | 화면 · 연결 · 기록 관리 · 추가 관리 are now **tabs that show only one area**, and the tab row stays at the top while you scroll. The area is in the URL hash, so direct links, refresh and back work. Old anchors (`#gcal-h`, `#goals`, `#records` …) and OAuth returns (`?calendar=`, `?gmail=`) open their area. All areas stay mounted and are only hidden, so switching keeps typed input and loaded connection state. |

## Verification (local, built Worker, isolated D1, synthetic owner)

| Check | Result |
|---|---|
| `tests/ux08-home-calendar-lam-settings.browser.mjs` (new) | PASS. Header; home order and removed sections; pinned first + pin label; card rows, 44px targets, ⋯ apart; "+" without Calendar (**real**: explanation, no form); **mock** create → saved → list; calendar chips/default/no goals; lesson on class date → lesson → back keeps filters; reflow; Lam tabs, old `pt=materials`; date chip set/clear/save, one-line form; 확인 disabled without API (**real**); **mock** 확인 → 확인됨 → reload → undo, badge kept; 메모 tab; settings tabs (hash, back, refresh, old anchors, input kept, sticky); 6 screens × 390/834/1440 × light/dark: no sideways scroll, no stacked letters, no clipped headings, mobile fields ≥16px, no white in dark, 0 page errors |
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` (UX-07, 14 screens × 3 widths × 2 themes) | **No findings** |
| ux01 · ux02 · ux03 · ux04 · ux05 · ux06 · home-weekly-concept | all PASS. ux01/02/04/05/06 were updated only for the intended changes (removed 지금 할 일 section, 기록→메모, 온보딩→진행 상황, link choice in 설정, 메일 보기, YONGJU HONG, date chip label); no assertion was dropped |
| `node --test tests/*.test.mjs` (incl. new `lesson-reflow.test.mjs`) | 407/407 |
| `tsc --noEmit` · `pnpm lint` · `pnpm validate:project` · `pnpm build` · `git diff --check` | pass · 0 errors (31 warnings, all in files this branch doesn't touch) · pass · pass · pass |
| Evidence | `docs/evidence/ux-08/`: `before-*-390.png` (base 7c2d717, same synthetic data) and `after-*` (390 light; home 1440; lesson dark 390; settings dark 1440) |

**Mock vs real:** the two connected flows (calendar create, Lam 확인) were checked with Playwright request mocks in the contract's shapes. They are **not** a real Google or D1 check. The Worker used for tests has no Calendar configuration and no `/api/lam-onboarding`; their real behavior there (explanation; disabled button) is what the test checks first.

**Not checked on a real device:** iOS Safari/Android Chrome. The date chip (native picker on tap) and 16px fields were checked only in Chromium mobile emulation. After deployment, check on a real phone: the date chip in 할 일, a Lam record field (no zoom), and the settings tab row while scrolling.

## Waiting for Codex

1. Merge your UX-08 backend (`/api/lam-onboarding`, `canCreate` + `intent: "manual_create"`). The UI already calls them. Then 확인 and 일정 추가 work against the real API.
2. After deployment, with the real account: the 확인 → 새로고침 → 확인됨 flow on 진행 상황, and adding one event from home (only with your manual-create approval).
3. Optional: if some `life.journal` rows aren't memos, tell me the field and the 메모 tab will filter by it.
