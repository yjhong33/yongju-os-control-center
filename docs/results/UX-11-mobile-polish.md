# UX-11 — Mobile polish: pinned bar, scroll fade, graphite colour, Tasks, calendar, Korean project tabs (Claude → Codex handoff)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-11-mobile-polish.md`](../../TASKS/2026-10-22-ux-11-mobile-polish.md).
  Worktree `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux11`, branch `claude/UX-11-mobile-polish`, based on
  `origin/codex/mobile-deploy` **2e0ecf4** (UX-10 integrated). Commits: **845f1b0** (all code, tests, evidence; verified
  below), then the docs commit that records this SHA (branch head). Integrate `2e0ecf4..claude/UX-11-mobile-polish`.
  There is no prerequisite on a Codex branch.
- **Not deployed, not pushed to `codex/mobile-deploy`, not merged.** No server route, schema, migration, auth or secret
  changed. Synthetic data only; Google Calendar responses are mocked in tests. No LLM calls.
- Contract: [`docs/contracts/ux-11-frontend.md`](../contracts/ux-11-frontend.md) (LAM Research label on the server, calendar
  write consent, LAM record edit API). Design system and glossary: [`docs/design/DESIGN_SYSTEM.md`](../design/DESIGN_SYSTEM.md)
  (graphite tokens, card roles, stacking order, UX-11 components, Korean project-tab exception).
- Skill: **UI UX Pro Max** (`~/.claude/skills/ui-ux-pro-max`). This session read its SKILL.md and ran its colour search
  ("dark charcoal graphite neutral muted calm productivity": neutral graphite plus one action accent) and UX search
  (fixed nav vs content, safe areas for fixed elements, 44px targets, 16px mobile text). Those rules are enforced by
  `tests/design-audit.browser.mjs` and the new test.

## What changed

| # | Request | Change |
|---|---|---|
| 1 | Bottom bar disappears on scroll | Chromium showed the bar pinned and no ancestor breaking `position: fixed` (probe: no transform/filter/backdrop-filter/contain/will-change ancestors, no `html`/`body` overflow; the keyboard hider only acts with a focused text field). The likely real-device cause is WebKit dropping a `position: fixed` element that also has `backdrop-filter`, inside an isolated root with a `z-index:-1` fixed background. The bar now gets its own compositing layer (`translate3d`, backface hidden) and the blur moves to `::before`. Same 5 + 48 + 5px size, 8px gap, safe area once, content clearance unchanged. Stacking order defined: fade < sticky tabs < bar < notices < popovers < dialogs (top layer); the keyboard moves the bar away. |
| 2 | Top scroll fade | One fixed 34px (+ safe area) strip fading into the page colour. It appears only after 8px of scroll (one passive listener, read per animation frame; the attribute flips only on change, no React re-render). It sits under sticky tab rows, takes no taps, and has no transition under reduced motion. No card opacity changes, so nothing is pre-faded on first view. |
| 3 | Less blue, clearer cards | Midnight is now graphite: page `#0E0F11` → card `#17181B` (hairline + shadow) → elevated `#26272B`. Neutral text `#ECECEE / #C4C5C9 / #9C9EA3`, and teal is the only action colour. Card roles (week amber, weather sky, attention coral, project teal, learning violet, schedule blue) appear as a soft top tint, a 1px highlight and the section icon. Section titles have icons too. Light is warmer neutral. Learning is violet in both themes (it was blue in Light). Tiles: Lam violet, Patent amber, YONGJU OS rose. |
| 4 | Notes → Tasks | Home **Task**, ⋯ › **New task**, desktop sidebar **New task** and `/#tasks` all open one Tasks dialog: Project (current project preselected on a project page) · Title · Details. It saves through the existing steps API and reads the task back before saying "Saved to <project>". A failure keeps the input and offers Try again (same `clientId`, so no duplicate). Closing with a draft asks "Discard this task?". **All tasks** shows every task under its project with a status badge and an Open link. The dialog is mounted from the root layout, so page data refreshes can't close it. **Notes are kept:** ⋯ › Notes and Settings › More › Notes, plus the Note archive. Unassigned notes show "Link to a project", and note edits now keep their project and goal links (before, an edit cleared both). |
| 4b | Settings › Records | Tab removed. Its Notes and Export moved into More (same components and data), and `#records`, `#memo-h` and `#export-h` links open More. Tabs: Display · Connections · More. |
| 5 | Weekly theme hierarchy | "This week · dates" is now a 12px label; the theme is the 19px/750 headline, shown in full; the note is 14px secondary, clamped to 3 lines. Needs Attention still shows on the first screen at 390×664. |
| 6 | Calendar & LAM Research | "RAM Retouch" is renamed **LAM Research** across the UI. Calendar items are neutral cards with a role accent (schedule / learning). Date detail adds **Study record**: Studied / Scheduled / No study record yet, and Revisit planned / today / passed, all from saved data. It also has **Log a session** (opens the lesson in Lam Onboarding with its log form open) and **Open Lam Onboarding**, keeps "Materials not linked" separate, and says honestly that editing a saved record isn't available. Google: the header shows "Connected · can add events" or "Connected · read only", and the add form offers **Grant calendar access** / **Connect Google Calendar** (→ `/api/calendar/connect`) when that fixes it. |
| 7 | Month titles | Short 12px titles with an ellipsis: 1 per cell below 380px, 2 below 1024px, 3 on desktop, plus "+N". All-day items are filled chips, timed items have a dot, and multi-day all-day events continue as a thin bar. Lesson cells show the topic. Full titles are in the cell's accessible name and the day view. Date touch targets and today/selected marks are unchanged. Also fixed: at 360px the "›" button was hidden under the Month/Week/Day switch (already true on 2e0ecf4); the switch now takes its own row below 380px. |
| 8 | Settings swipe | Swipe left/right on the Settings content moves Display ↔ Connections ↔ More (same gesture rules as the project tabs, now a shared `tab-swipe.ts`). Gestures starting on text fields, sliders, switches, sideways-scrolling content or a screen edge are ignored. The URL hash follows and a live region names the tab. Page dots were not added: the tab row already shows the position, so dots would duplicate the control. |
| 9 | Korean project tabs | 할 일 · 일정 · 특허 자료 · 메일 자료함 · 지원사업 · 메모 / 진행 상황 · 학습 / 개발 기록. The labels live in one file, the tablist has `lang="ko"`, and keys and `pt=` values are unchanged. Navigation, headings and buttons elsewhere stay English. `ui-english` allows exactly that file. |
| 10 | Accidental zoom | Cause: double-tap zoom on taps (there was no `touch-action`) and iOS focus-zoom on any input under 16px. Fix: `touch-action: manipulation` on the app root and every input/select/textarea at ≥16px on touch screens. The viewport has no `maximum-scale` or `user-scalable=no`; **a deliberate pinch-zoom still works**, for accessibility. |

## Verification (local: built Worker, isolated D1, synthetic owner)

Run `pnpm build`, then the commands below. Playwright and Chromium come from `.sites-runtime/pw.env`. All results are on
the final source of this branch.

| Command | Result |
|---|---|
| `node tests/ux11-mobile-polish.browser.mjs` (new) | PASS. Covers: bar pinned on 4 screens, no fixed-breaking ancestors, same size, content clears it, z-order, keyboard. Fade off → on → off, never hit-tested. Graphite page < card < elevated, role tints, weekly title leads. Needs Attention at 390×664. Tasks: injected 503 keeps input → retry saves once with read-back; All tasks shows project + status + link; unsaved-exit confirm; ⋯ New task preselects the project; the project's Tasks tab shows the task. Notes: ⋯ › Notes → link to project → edit keeps the link. Settings: 3 tabs + swipe, no empty last page, vertical drag ignored. Korean tabs plus English nav. MOCK Google: month titles 1/2/2/3 + "+N", ≥12px, ellipsis, multi-day bar, › not covered at any width, no overflow after month change, read-only badge + Grant calendar access, disabled Save. LAM study record: Studied, Log a session opens the log form, revisit with Materials not linked. Zoom: no scale lock, `touch-action: manipulation`, 16px fields. 360/390/430/1440 × Midnight/Light: no overflow. |
| ux01–ux09, `ux10-design-english`, Codex `ux10-project-alerts`, `home-weekly-concept` | All PASS. Updates: project tab names are Korean; Settings now has 3 tabs, with typed input kept across tabs and `#records` opening More; Midnight base `#0E0F11`; "Details" matched exactly, since the closed Tasks dialog also contains "Details (optional)". Every behaviour check is kept. |
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` | No findings (contrast, 12px text, 44px targets, 16px inputs, cursor, focus). |
| `node --test tests/*.test.mjs` (one file at a time) | 61/61 files pass, including `ui-english` with the Korean-tab exception. |
| `tsc --noEmit` · `pnpm lint` · `pnpm validate:project` · `pnpm build` · `git diff --check` | pass · 0 errors (31 existing warnings) · pass · pass ("data-free private HTML/RSC shells: 6") · pass |

### Before / after (`docs/evidence/ux-11/`)

Same capture script and synthetic seed, same width and theme. Before = 2e0ecf4 built in this worktree before any change.
After = this branch. Google events in the "after" calendar shots are a test mock (connected, read-only).
`before-|after-` × `home-dark-390`, `home-scrolled-dark-390` (fade + pinned bar), `home-light-390`,
`calendar-month-dark-360`, `calendar-month-dark-390`, `calendar-day-dark-390`, `calendar-month-light-1440`,
`patent-light-390` (Korean tabs), `settings-dark-390`, `settings-more-dark-390`. Also `after-tasks-all-dark-390` and
`after-home-first-dark-390x664`. The full sets for 360/390/430/1440 × both themes were reviewed locally in
`.sites-runtime/ux11-before` and `ux11-after`; they are not committed.

## Not verified / waiting

- **Real iPhone/Android and the installed PWA.** The bar fix targets a WebKit behaviour that can't be reproduced here:
  no WebKit build is available, and all checks are Chromium emulation with a safe-area inset of 0. Address-bar
  collapse, home indicator, keyboard and backdrop-blur cost still need a device check.
- **Google write consent:** the "Grant calendar access" link goes to the existing `/api/calendar/connect`. Whether that
  requests write scope incrementally, and how a cancelled consent returns, is Codex's (contract §2.2). Not tested
  against real Google.
- **Editing a saved LAM study record:** no API yet (contract §2.3). The UI says so and offers no edit.
- **Server label** "RAM Retouch journal" in search results (`lib/search/search-store.mjs`, Codex) → LAM Research (contract §2.1).
- The home Notes dialog (`/#capture`) still lives inside the page tree, as it did before UX-11, so a data refresh while it
  is open can close it. Tasks no longer has this problem. Frontend follow-up.
- VoiceOver/TalkBack reading of the Tasks dialog, the Settings swipe announcement and the month cell names.
