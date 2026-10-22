# UX-12 — Mobile width, pinned bar, scroll fade, project pager, single-source Calendar, LAM detail, My Note removal (Claude → Codex handoff)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-12-mobile-width-swipe.md`](../../TASKS/2026-10-22-ux-12-mobile-width-swipe.md).
  Worktree `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux12`, branch `claude/UX-12-mobile-width-swipe`, based on
  `origin/codex/mobile-deploy` **543dd79** (UX-11 integrated and deployed). Code commit **bcf8976** (verified below), then the
  docs commit that records this SHA (branch head). Integrate `543dd79..claude/UX-12-mobile-width-swipe`.
  There is no prerequisite on a Codex branch.
- **Not deployed, not pushed to `codex/mobile-deploy`, not merged.** No server route, schema, migration, auth, secret or
  server file changed. Synthetic data only. Google Calendar status and events are mocked in tests. No LLM calls.
- Contract: [`docs/contracts/ux-12-frontend.md`](../contracts/ux-12-frontend.md). Design system and glossary:
  [`docs/design/DESIGN_SYSTEM.md`](../design/DESIGN_SYSTEM.md).
- Skill: **UI UX Pro Max** guidance from UX-11 applied here (its UX rules: fixed elements vs safe areas, 44px targets,
  16px mobile fields, reduced motion). No new skill search was run in this task; the design audit enforces those rules.

## Findings (investigation before changing anything)

| Question | Evidence (Chromium emulation, 360/390/430 px, 14 screens, synthetic data) | Conclusion |
|---|---|---|
| Is the page wider than the screen? | Exactly one `meta[name=viewport]` (`width=device-width, initial-scale=1, viewport-fit=cover`). `documentElement.scrollWidth` = `body.scrollWidth` = screen width. No element extends past the screen without a scrolling or clipping ancestor (probe also included in the new test). No `100vw` widths, no fixed minimum widths. | No layout overflow in emulation. The small zoom-out the user saw is most likely the browser's normal pinch zoom / iOS rubber-band, which snaps back when content fits. One iOS-only risk was found and fixed: text inflation in landscape (`-webkit-text-size-adjust` was unset). Zoom stays available on purpose: no `maximum-scale`, no `user-scalable=no`, no `touch-action:none`, no `overflow-x:hidden` on the page. |
| Why can the bottom bar disappear? | No transform/filter/contain/will-change/perspective ancestors and no inner scroller (the document scrolls). But the bar sat inside an `isolation: isolate` root that also had a `position:fixed; z-index:-1` background layer. That combination is WebKit-sensitive and is unverifiable here without WebKit. Separately, a page zoomed away from 1× moves fixed elements outside the visible area on iOS (browser behaviour). | Structural fix: the background layer and the isolation are gone (the gradient is part of the root background). The bar now has no stacking-context, transform, clipping or fixed-layer ancestor; the test asserts this. Combined with no overflow (so no zoom-out below 1×), the bar stays at the bottom. |
| Why did swipes on the project body not change tabs? | The handler used touchstart/touchend only, under `touch-action: manipulation`. On Android Chrome, once the browser starts panning it sends `touchcancel`, so slightly diagonal swipes were dropped. | The content area is now `pan-y pinch-zoom`; horizontal movement is handled by the pager. |

## What changed

| # | Request | Change |
|---|---|---|
| 1 | Width / zoom | Overflow probe added to the tests. `text-size-adjust: 100%`. Nothing locks zoom. |
| 2 | Bottom bar | Ancestors simplified (above). The bar stays in place, uncovered, at the top, middle and bottom of the page (touch-scrolled) and in landscape. Last content clears it, popovers and dialogs sit above it, and the keyboard moves it away (UX-06). |
| 3 | Top scroll fade | 44px + safe area with eased stops, in each theme's own page colour. Off on first view, appears after scrolling, never takes taps. Reduced motion: no transition; without `color-mix()` it falls back to a plain gradient. |
| 4 | Patent tabs | **할 일 · 지원 사업 · 일정 · 메일 자료함 · 특허/자료 · 메모**. Display order and labels are separate from keys; `pt=` values, direct links, refresh and back are unchanged; other projects unchanged. |
| 5 | Project and Settings pager | Panel follows the finger (damped, more at the ends) → ≥56px or a flick changes tab → 200ms slide-in. No wrap. Ignored: vertical drags, screen edges, fields, sliders, switches, sideways scrollers (wide mail tables), selected text, small movements. One selection state for tap, swipe and keys. The active tab scrolls into view. Per-tab scroll is restored, re-applied while a re-opened tab's height settles. Inactive panels are `hidden`. Reduced motion: nothing moves. The swipe area reaches the bottom of the screen on short tabs. |
| 6 | LAM Onboarding | App labels "Lam Onboarding/onboarding" → **LAM Onboarding** (module label, Gmail category, mail tag, calendar link). IDs, routes and stored project names are unchanged. |
| 7 | Calendar source | Single-select radio group **Google Calendar \| LAM Research** (arrow keys, one always checked). `?show=google\|lam`; an old `show=google,lam` link opens Google. Date and view are kept. Switching clears the open detail. "+ Event" appears only for Google. Empty copy is source-specific. |
| 8 | LAM by date | Detail shows Day · topic, lesson date / arrived / studied, linked material, **Read the lesson** (the same `LessonContent` component as LAM Onboarding › 학습, extracted and shared), study record status, Log a session and Open LAM Onboarding. Separate states: Materials not linked, "N lessons have no class date yet", Couldn't load LAM Research (not shown as an empty day). Cells show short Day · topic. Data comes from the same `/api/lam-journal` and refreshes on the existing Gmail refresh event, so Day 27+ appears once Codex's import stores it. |
| 9 | Google write UI | One access badge (not set up / not connected / reconnect to add events / read only / can add events), the same in Settings and the Calendar header. After `/settings?calendar=connected`, the page re-reads status and reports the actual grant ("you can add events" or "read only; adding events wasn't granted"), then removes the code from the URL. Nothing says "can add events" before the server does. |
| 10 | My Note removal | Removed: home notes dialog and quick-note form, ⋯ › Notes and Note archive, the Settings › More Notes panel, and the old `notes-panel.tsx`. Kept: **Tasks › All tasks › Earlier notes** (no menu of its own): existing notes with project or "Project not assigned", **Link to project** (all fields kept; a goal mismatch is refused by the server and explained) and **Make a task** (`sourceNoteId`; the note stays). Archived notes at `/archive` ("Archived notes"). Old `/#capture`, `/settings#memo-h`, `#records` and `/life#footsteps` links land in Earlier notes. The project 메모 tab and Tasks are unchanged. No data is deleted or converted. |

## Verification (local: built Worker, isolated D1, synthetic owner; Chromium emulation)

Run `pnpm build`, then the commands below. Playwright and Chromium paths come from `.sites-runtime/pw.env`. All results are on
the final source of this branch.

| Command | Result |
|---|---|
| `node tests/ux12-mobile-width-swipe.browser.mjs` (new) | PASS. **Width:** 8 screens × 360/390/430: page = screen, nothing sticks out, one viewport meta, zoom not locked, text-size-adjust 100%. **Bar:** no fixed-breaking/stacking/clipping ancestors, no z-index:-1 fixed layer; same place and hit-tested on top at the top, middle and bottom after touch scrolling and in landscape 844×390; last content clears it; popover above it; ⋯ has no note entries. **Fade:** off → on → off, never hit. **Patent tabs:** order, direct link, refresh. **Pager:** drag feedback mid-gesture; all 6 tabs left then right; no wrap at either end; diagonal-horizontal switches; vertical/edge/small/text-field ignored; 3 rapid swipes land correctly; inner wide table keeps its gesture; scroll kept per tab; hidden panels not rendered; arrow keys; reduced motion (no transform). **Settings:** pager, no wrap. **LAM Onboarding** label. **Calendar:** radio group, old two-source link → Google, arrow keys, URL keeps date/view, no Google add for LAM, LAM detail with the shared lesson body, Materials not linked, empty vs failed (injected 503). **MOCK Google:** reconnect / read only / can add, consent return re-read, code removed. **My Note:** removed entry points, 4 old links → Earlier notes, link keeps text, goal-mismatch refused with nothing written, Make a task keeps the source note and evidence, Archived notes. **360/390/430/1440 × Midnight/Light:** no overflow. |
| ux01–ux11 browser tests (incl. Codex `ux10-project-alerts`, `ux11-wiring`, `ux11-api`), `home-weekly-concept` | All PASS (17 + the new ux12 = 18 browser suites) |
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` | No findings |
| `node --test tests/*.test.mjs` (one file at a time) | 63/63 files pass |
| `tsc --noEmit` · `pnpm lint` · `pnpm validate:project` · `pnpm build` · `git diff --check` | pass · 0 errors (29 warnings, base had 31) · pass · pass (6 data-free shells) · pass |

Updated existing tests (behaviour checks kept):

- Patent tab names and order (ux04, ux05, ux09-mobile swipe round trip, ux11).
- The calendar "Show" chips became the source radio group: ux08 selects LAM via the radio, ux09 opens with `show=lam` (LAM empty-day copy), ux11.
- Root background gradient instead of the `::before` layer (ux10).
- Archive heading "Archived notes" (ux02).
- Old #records / Notes paths now lead to Earlier notes; input-kept-across-tabs now uses the goal form in More (ux08). ux11 notes linking now runs through Earlier notes.

## Before / after

Same capture script and synthetic seed, same width and theme. Before = **543dd79** built in this worktree before any
change. After = this branch. Files in `docs/evidence/ux-12/`: `before-|after-` × `home-dark-390`, `home-mid-dark-390`,
`home-bottom-dark-390` (bar at the very bottom), `home-bottom-light-360`, `calendar-google-dark-390`, `calendar-lam-dark-390` (single source), `calendar-lam-light-1440`,
`patent-dark-390` (new order), `lam-dark-390`, `settings-more-dark-390` (no Notes panel), `top-entry-dark-390` (Tasks dialog vs the old note dialog).
Full sets (360/390/430/1440 × both themes, plus top/middle/bottom scroll) were reviewed locally in `.sites-runtime/ux12-before` and `ux12-after`.

## Not verified / waiting

- **Real devices:** no physical iPhone/Android, no installed PWA, no WebKit engine. The bar, fade, swipe, address-bar
  collapse, rotation and keyboard were verified in Chromium touch emulation only (safe-area inset 0).
- **Real Google consent and write:** only mocked status was used. Codex's `/api/calendar/connect?select=true` flow
  needs the owner's real consent.
- **Day 27 lessons:** shown as soon as Codex's Gmail import stores them; not checkable with synthetic data.
- **Lesson attachments** in place need an attachment list on `/api/library/:id` (contract §3.2).
- VoiceOver/TalkBack reading of the pager announcement and the source radio group.
