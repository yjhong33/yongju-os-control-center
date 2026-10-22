# UX-17 — Start screen, install-file access, Home folding, longer top fade, LAM Week/Day (Claude → handoff)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-17-mobile-start-home.md`](../../TASKS/2026-10-22-ux-17-mobile-start-home.md).
  Branch `claude/UX-17-mobile-start-home` from `origin/codex/mobile-deploy` **3e22c0e** (includes UX-16). Contract notes:
  [`docs/contracts/ux-17-frontend.md`](../contracts/ux-17-frontend.md).
- Includes the UX-15 work (cherry-picked 6f1cf91 → 8be8a97, 1a2546b → 17edbda) with its failing tests fixed here; UX-15 was
  never merged on its own.
- One reviewed cross-cutting change: the gateway (`lib/oidc/auth.mjs`, Codex-owned) now serves six data-free install files
  without a session. Everything else is frontend. No schema, migration, secret or new cost.
- The request text arrived cut off in item 5 (after "aria-expanded, 키보드, 44px 터치 영역을 지원한다."); later items were not received.

## Causes found

| Symptom | Evidence | Cause / fix |
|---|---|---|
| White screen + large Y on launch | Production, no cookies: `/manifest.webmanifest`, `/app-icon-192.png`, `/favicon.svg` → **403** | Android builds/updates the installed app from these files; refused reads leave default metadata (white). Fix: the six install files are public, read-only, cookie-free; colours `#0E0F11`; maskable icons (UX-15). Real-device refresh is not verified (see "After deploy"). |
| Separate launch page, different "YH" mark, always dark | UX-14 `launch-screen` | Replaced by the Claude-style launch: Y icon + "YH manager" serif wordmark centred on `#0E0F11`, inline-styled for the first paint, shown only on a cold start until Home's data is in, then a 180 ms fade (none with reduced motion). In-app loads use the shell skeleton. |
| Home horizontal shake / right gap | Emulation: 0 overflow on 30 screen×width×font combos (260–430 px, wide font); touch drags on 4 Home areas at 300–430 px: scrollX 0, width = screen, bar fixed, during and after | Home's only sideways scroller (the project carousel, with its own overscroll stretch on Android) is gone (UX-15 vertical cards). No page-level scroller remains on Home. `overscroll-behavior-x: none` kept; no global overflow-x hidden, touch-action none or zoom lock. Real Android not verified. |
| Home flashed back to loading on refresh | UX-15 finding | Reads keep the current screen while refreshing (cleared on error/401/URL change). |
| A tap on ⋯ during loading was lost | Found by `ux11-wiring`: the loading frame had a live menu that was replaced by the screen | Loading frame shows a same-size inert placeholder. |
| LAM status differed between views | Before LAM data loaded, lists said "materials not linked" | Status line is shared by the day list and the desktop week grid ("Lesson · studied / not studied yet", "Revisit", "materials not linked" only when known); the detail says "Checking LAM Research…" while loading. Week strip (UX-16), week list, Day view and the desktop grid show the same items. |

## What changed

| # | Request | Change |
|---|---|---|
| 1 | App name and start | Manifest/title/apple title "YH manager"; `#0E0F11` background/theme; pre-CSS page colour; Claude-style launch (above); install files public (contract §1). Light users: launch stays dark (continues the system splash) and fades into the light Home. |
| 2 | Home horizontal | Above. |
| 3 | Top fade | 44 → **84 px** (+ top safe area) on phones, 56 px on desktop, five eased stops in each theme's page colour; off at the top, never takes taps, no transition with reduced motion. |
| 4 | LAM Week/Day | Above. Google edit/ETag and End +1 h (UX-16) unchanged (calendar-edit, ux16 pass). |
| 5 | Home order, name, folding | Today → **Next Actions** → Needs Attention (DOM = screen order). Each heading is one 44 px button (`aria-expanded`, `aria-controls`, Enter/Space, focus ring, chevron); open by default; a folded section stays folded in that browser (`localStorage`, optional). |
| — | From UX-15 | YH manager brand lockup in the header (Source Serif 4, OFL 1.1, as SVG outlines: no font file, no layout shift; fallback none needed; licence in `docs/design/fonts/SourceSerif4-OFL.txt`), project cards with up to 3 open tasks + "Show all tasks · N" from one `GET /api/tasks?status=open`, Done/Undo, primed first reads. |

## Measurements (same script and seed, 390×844, 4× CPU, +100 ms latency, Chromium)

Before = base d220b32 (`docs/evidence/ux-15/measure-before.json`), after = this branch (`docs/evidence/ux-17/measure-after.json`).
The machine was shared with another worktree's test run, so single runs vary; light-theme runs were the most stable.

| Metric | Before (dark / light) | After (dark / light) |
|---|---|---|
| First paint | 660 / 356 ms | 324 / 272 ms |
| Home first reads start | 1349 / 1281 ms | ≈1170 / 945 ms (all seven together; no second wave for modules/projects/weekly) |
| Home content visible | 1715 / 1639 ms | 1516 / 1559 ms |
| Layout shift (CLS) | 0.0159 | 0.0127 |
| Touch fling frames > 33 ms | 1 / 0 | 2 / 0 (p95 17 ms both; no DOM changes during scroll) |
| Home sideways movement during drags | 0 | 0 |

Native momentum scrolling is untouched (no smooth-scroll or JS scroll handling added); iPhone/Android physics are not claimed to match.

## Verification (final source; built Worker, isolated D1, synthetic owner; Chromium emulation)

| Check | Result |
|---|---|
| Browser suites: ux01–ux06, ux08 (2), ux09 (3), ux10 (2), ux11 (3), ux12 (2), ux13, ux14, ux15, ux16, **ux17**, calendar-edit, home-weekly-concept | All PASS (25; ux02 re-run alone after a port clash with another worktree's run) |
| `AUDIT_STRICT=1` design audit | No findings |
| Unit tests (67 files, one at a time) | 67/67 (oidc-worker updated for the public favicon) |
| `tsc` · `validate:project` · `build` · `git diff --check` | pass · pass · pass · pass |
| Lint | 1 error, pre-existing in Codex's `notion-grants.tsx` (on the base); none in this branch's files |

New: `tests/ux17-mobile-start-home.browser.mjs`,
`tests/ux17-public-install-files.test.mjs`; extended: `ux15-launch-home-tasks`, `ux16-calendar-week-endtime`.
Updated stale assertions (behaviour kept): ux06 (notes no longer on Home since UX-12), ux08 (due date on the task row; card
height per task row), ux11 (84 px fade), ux11-wiring (old note inserted into D1; the note API is retired), ux14 (launch screen),
oidc-auth / oidc-worker (`/favicon.svg` is now public; other files stay 403). `oidc-static-shell` and `oidc-mobile` look for a
"Google로 로그인" button that no longer exists in the app (pre-existing, unchanged). Lint: 1 error in
`app/components/v2/project/notion-grants.tsx` (Codex, present on the base), none in this branch's files.

## After deploy — installed app

Android refreshes the installed app's metadata when Chrome next checks it (about once a day while opened online). If the
white screen remains after a day: remove the YH manager icon, open the site in Chrome, sign in, ⋮ → Install app. No data is lost.

## Not verified

- Real Android installed app: system splash after refresh, WebAPK update timing, horizontal gestures/elastic edge, address bar.
- iPhone/WebKit. Large system text on a real device (approximated with 300–320 px widths and a wide font).
