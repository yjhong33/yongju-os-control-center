# UX-13 — Calendar month cell text density (Claude → Codex handoff)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-13-calendar-month-text.md`](../../TASKS/2026-10-22-ux-13-calendar-month-text.md).
  Worktree `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux13`, branch `claude/UX-13-calendar-month-text`, based on
  `origin/codex/mobile-deploy` **1de3f54** (UX-12 integrated). Integrate `1de3f54..claude/UX-13-calendar-month-text`.
- **Not deployed, not pushed to `codex/mobile-deploy`, not merged.** CSS only; no server, route, schema, auth or data change.
  No backend contract change.

## What changed

| Where | Before (UX-11/12) | After |
|---|---|---|
| Month cell titles, mobile (<1024px) | 12px, 1 line, ellipsis | **10px, up to 2 lines**, ellipsis; tighter padding and a 4px dot |
| Month cell titles, desktop (≥1024px) | 12px, 1 line | **11px**, 1 line, ellipsis |
| "+N" | 12px | 10px mobile, 11px desktop |

Unchanged: titles per cell (1 below 380px, 2 below 1024px, 3 on desktop) and "+N", all-day chips, timed dots, multi-day
bars, the date number, today/selected states, and full titles in the cell's accessible name and the Day view.

The 12px minimum text rule now has one documented exception: these aria-hidden month-cell previews at 10–11px
(`tests/design-audit.browser.mjs`, `docs/design/DESIGN_SYSTEM.md`). Contrast is still audited for them.

## Verification (local: built Worker, isolated D1, synthetic data, MOCK Google events; Chromium)

| Command | Result |
|---|---|
| `node tests/ux11-mobile-polish.browser.mjs` | PASS — month titles 1/2/2/3 at 360/390/430/1440, 10px with 2 lines on mobile and 11px with 1 line on desktop, ellipsis, "+N", full titles in the accessible name, no sideways scroll |
| ux08-home-calendar-lam-settings, ux09-mobile-density, ux10-design-english, ux12-mobile-width-swipe | All PASS |
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` · `pnpm validate:project` · `pnpm build` · `git diff --check` | No findings · pass · pass · pass |
| Unit tests | Not re-run (CSS, design-audit and browser-test changes only) |

Before/after: `docs/evidence/ux-13/` (`before-|after-month-dark-390`, `-1440`; `after-month-dark-360`). Before = the
same ux11 capture on the UX-12 branch.

## Not verified

- Real iPhone/Android legibility of 10px text (Chromium emulation only; no WebKit).
