# UX-15 — Dark start, YH manager lockup, Home order, project task lists, responsiveness (Claude → Codex handoff)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-15-launch-home-tasks.md`](../../TASKS/2026-10-22-ux-15-launch-home-tasks.md).
  Worktree `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux15`, branch `claude/UX-15-launch-home-tasks`, based on
  `origin/codex/mobile-deploy` **d220b32**. Integrate `d220b32..claude/UX-15-launch-home-tasks` (branch head).
- **Not deployed, not merged.** No server route, schema, migration, auth, secret or server file changed. Synthetic data
  only. No LLM calls. Contract and the one backend request: [`docs/contracts/ux-15-frontend.md`](../contracts/ux-15-frontend.md).
- Skill: **UI UX Pro Max** (`~/.claude/skills/ui-ux-pro-max`) — read SKILL.md; used its typography search (serif
  pairings) and quick-reference rules (44px targets, reduced motion, content jumping, horizontal scroll). Font chosen by
  licence and fit: Source Serif 4 (OFL).

## Causes found (before changing anything)

| Problem | Evidence | Cause |
|---|---|---|
| White start screen with a big Y | User screenshot; manifest added only in 8718209; `lib/oidc/auth.mjs` returns 403 for any file path without a session (15-minute session) | The white screen is the Android system splash drawn from install metadata, not the page. The install/update path likely cannot fetch the manifest/icons without a session → old/default metadata. Not reproducible without a real device. Backend request in the contract §1. |
| A second launch screen, different logo | Screencast of the start (390, 4× CPU): 3 frames of a full-screen "YH" teal mark, then Home with "Loading…" lines that later shift | `launch-screen.tsx` shown while Home's code and data load; always dark even in Light. |
| Flash back to loading on refresh | `usePrivateRead` dropped data on every `yongju-private-refresh` → Home returned the launch page; section `PrivateReadState` re-showed "Loading…" | Refresh treated as first load. |
| Slow first screen | Home reads started at ~1.35 s (after the Home chunk), 7 more only after the first render (~1.8 s) | Request waterfall. |
| Only one task per project on Home | Cards read `execution.nextStepTitle` only | `GET /api/tasks?status=open` (all projects, one request) was not used. |
| Page wider than the screen | Overflow probe: Home none at 260–430 px; **Projects 31 px wider at ≤310 px** (large display size) | Implicit `auto` grid column sized to a long title's min-content. |
| Taps feel ignored | No `:active` state on any control | Hover styles only. |

## What changed

| # | Change |
|---|---|
| 1 Start | Static shell = real app shell (brand, tabs, page colour) + quiet blocks; Home replaces only the content. Inline pre-paint `html` background + `color-scheme`, theme-color per theme, manifest `#0E0F11` + maskable icons. No minimum display time; errors keep "Couldn’t load this screen" + Try again inside the frame. Projects/Settings use the same frame. Its ⋯ menu/New task are not rendered (a tap there would be lost when the screen mounts). |
| 2 Brand | `BrandLockup`: existing Y icon + "YH manager" in Source Serif 4 Medium outlines (no font download, no swap). Sidebar and mobile top bar; link "YH manager, Home". Only this brand slot changed (it read "YONGJU HONG"); no other names or data changed. |
| 3 Home order | Today → Next actions → Needs Attention (DOM = phone order). Weekly theme and weather kept, slightly tighter on phones. |
| 4 Tasks | Vertical project cards (2 columns ≥1280 px). Open tasks from one `/api/tasks?status=open`; next first, then due date; 3 rows + "Show all tasks · N" in place; Waiting/Blocked labels; done/cancelled excluded; Done (row leaves at once, status line survives, Undo); 0 tasks → "Set the next task"; ⋯ menu, pin, tomorrow, project link and 44 px targets kept. |
| 5 Speed | Home's reads start with its code (one-shot priming, nothing settled is cached); same-URL refresh keeps the screen; failure/401/URL change clears data. Press feedback (tint + slight scale on transform; reduced motion: tint only). No added delays, no scroll hijacking, native scrolling unchanged. |
| 6 Sideways | Home carousel removed (no sideways scroller left on Home). Projects grid fixed. `overscroll-behavior-x: none` kept; no global `overflow-x: hidden`, no `touch-action: none`, zoom not locked. |

## Measurements (before = 6f1cf91 = d220b32 app source, after = this branch; same script, seed and settings)

`tests/ux15-measure.browser.mjs`: built Worker, isolated D1, 390×844 touch, 4× CPU slowdown, +100 ms latency, both
themes, run alternately 3× each. Raw files: `docs/evidence/ux-15/measure/`.

| Measure | Before (3 runs, both themes) | After | Reading |
|---|---|---|---|
| Visible start states | launch page → Home with "Loading…" lines → Home | app frame (brand + tabs) → Home | Separate launch page and the second logo are gone (screencast: `before-/after-start-sequence-dark-390.png`). |
| Home reads that start only after Home has rendered | 7 of 9, every run | 0–1 of 10 (weather once) | The second wave of requests is gone. |
| Task requests | — (one next step per project) | 1 (`/api/tasks?status=open`) | No per-project requests. |
| Refresh flashes | whole Home → launch page; section "Loading…" | none (`ux15` test watches for any loading element during a refresh) | |
| Sideways drag on Home (scrollX / page width / bar) | 0 / 390 / fixed | 0 / 390 / fixed | No change in emulation; real-device elastic shift not reproducible here. |
| Scroll (rAF p95, frames over 33 ms) | 17 ms, 0–2 | 17 ms, 1–2 | Same; no long tasks during scrolling either way. |
| Wall-clock (FCP, Home shown, TBT) | Home 1.6–5.0 s | Home 1.9–3.9 s | **Not comparable**: the Mac was under heavy load from other apps (load average 11–12) and the same build varied 3× between runs. An earlier single pair on a quieter machine gave Home 1.72→1.62 s (dark) and 1.64→1.46 s (light), TBT 329→250 / 306→125 ms; treated as indicative only. |

JS: 37 → 38 files, 173 → 177 KB. The static Home shell grew 14 → 37 KB because it now contains the app frame and the
outlined wordmark (no user data).

## Verification (final merged source)

Merged with `origin/codex/mobile-deploy` 7d45649 (includes Calendar UX-13/UX-16 and grants–Notion sync); one conflict in a
test's PASS line, both sides kept.

| Check | Result |
|---|---|
| Browser suites (built Worker, isolated D1, synthetic owner): calendar-edit, home-weekly-concept, ux01–ux06, ux08 ×2, ux09 ×3, ux10 ×2, ux11 ×3, ux12 ×2, ux13, ux14, **ux15** (new), ux16 | All PASS on the merged source. ux12-mobile-width-swipe once failed with a synthetic-session 401 (15-minute session during a long run) and passed after Codex's auth-clock fixture fix (7d45649) and a rebuild. |
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` | No findings |
| Unit tests, one file at a time (`node --test`) | 66/66 files pass |
| `tsc --noEmit` · `pnpm lint` · `pnpm validate:project` · `pnpm build` · `git diff --check` | pass · 1 error, 33 warnings — the error is in `notion-grants.tsx` from Codex 07bcfe3 (already on the deploy branch, untouched here; the deploy workflow does not run lint); this branch adds none (29 warnings on d220b32 and on this branch before the merge) · pass · pass · pass |
| Overflow probe 300/320/360/390 × wide font + system font, 6 screens | 0 overflowing (before: Projects at ≤310 px) |

Updated existing tests (behaviour checks kept, expectations moved to the new behaviour): Home order (ux01, ux08, ux09,
ux10, ux11), brand link "YH manager, Home" (ux06, ux08), carousel → stacked cards (ux10, ux14), launch page → shell frame
and manifest colour (ux14), card date on the task row and per-row compactness (ux08). Fixtures that called the retired
standalone-note API now insert preserved notes into the isolated D1 directly (ux06, ux11-wiring; both failed before this
branch too).

## Not verified / needs a person

- Real Android installed app: system splash colour, install/update of metadata, scroll feel, sideways elastic movement, large-text setting. All checks here are Chromium touch emulation.
- Backend: public manifest/icons (contract §1) — Codex.
