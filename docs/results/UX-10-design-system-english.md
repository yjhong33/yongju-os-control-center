# UX-10 — Midnight design system, English UI, carousel and popovers (Claude → Codex handoff)

- Author: Claude Code, 2026-10-21. TASK: [`TASKS/2026-10-21-ux-10-design-system-english.md`](../../TASKS/2026-10-21-ux-10-design-system-english.md).
  Worktree `../yongju-os-claude-ux10`, branch `claude/UX-10-design-system-english`, based on `origin/codex/mobile-deploy`
  **420c239**. Commits (normal commits; no rewrite, no force push): `604c5f1` WIP, then the completion commit and a
  docs commit that records its SHA (see "Integration" below).
- **Not deployed, not pushed to `codex/mobile-deploy`, not merged.** No server route, schema, migration, auth or secret
  changed. One build script changed (see contract §3). Synthetic data only. No LLM calls.
- Design system: [`docs/design/DESIGN_SYSTEM.md`](../design/DESIGN_SYSTEM.md) (tokens, components, glossary).
  Backend contract: [`docs/contracts/ux-10-frontend.md`](../contracts/ux-10-frontend.md) (status of server text after
  Codex's branch, the remaining small requests, the build guard).
- Aligned with Codex's shared contract `docs/contracts/ux-10-english.md` (branch `codex/ux-10-english-contract`,
  cafb7b4): glossary **RAM Retouch** and **Materials not linked**; Grants alerts send `projectId` and show
  `displayLabel` (falling back to neutral labels, never "Confirmed"). No backend change was re-implemented here.
- Skill actually used: **UI UX Pro Max** (`~/.claude/skills/ui-ux-pro-max`). This session ran its `--design-system`
  search ("personal productivity mobile app dark navy premium calm dashboard"), its typography search and its style
  search ("dark mode glassmorphism popover"), and applied its checklist rules: 44px targets, ≥12px text, 16px mobile
  inputs, contrast, visible focus, reduced motion. Those rules are enforced by `tests/design-audit.browser.mjs`. Its
  web-font suggestion was not adopted; the system font stack is used instead, so no third-party font request is made.
- The reference images were used locally for direction only. They are not in the repository and were not uploaded.

## What changed

| Area | Change |
|---|---|
| Theme | **Midnight** is the default: navy `#0B1124` base, `#141B33` cards, teal primary, one fixed multi-colour gradient layer. **Light** stays a user choice (Settings › Display), applied before first paint. `html`/`body` use the theme base, so overscroll matches. |
| Tokens | Radius (28/22/16/12/pill), space (4–24), type scale, motion, elevation, popover/bar surfaces, five icon-tile gradients. The calendar, settings and archive CSS use the radius tokens. The system font stack replaces the Google Fonts import. |
| Bottom bar | Floating and rounded (8px above the edge, radius 30, max 560px); the active tab is a capsule; translucent with blur (solid under reduced transparency). The safe area is counted once. |
| Home | The date and Note share the first row. The weather **capsule** sits on its own row, so it stays on one centre line with "Choose a location" at 360px. Needs Attention stays above the bar at 360/390/430. **Next actions** is a carousel (up to 6 cards): icon tile, name, date, ⋯ popover (Push to tomorrow / Pin to Home / Complete whole project… → confirm dialog), check + next task. Page capsule/dots follow the scroll; each dot is a 44px button. |
| Grants alerts | Request `?projectId=` for the open project and show `displayLabel` when present (Codex contract); the fallback labels no longer claim "Confirmed". |
| Popover / dialog | New `PopoverMenu` (WAI-ARIA menu button: keyboard, Escape/outside close, focus return, edge and safe-area placement, inner scroll). New `ConfirmDialog` (native modal, Cancel focused first). **Archive project** now uses it instead of `window.confirm`. |
| English UI | All app-owned text: navigation, tabs, headings, buttons, labels, help, errors, loading and empty states, notices, `aria-label`s and dates (en-US/en-GB formats, Asia/Seoul). User data, mail, snapshots and source text are unchanged; grant status and summary are shown with `lang="ko"`. `<html lang="en">`. |
| Fixes found during the visual pass | Midnight body colour was still the old dark (`#0F1514`); a project name's clipped third line leaked behind the date; card shadows were clipped by the scrolling track; Gmail-link rows squeezed long Korean names at 360px; the connection badges squeezed their text; Escape did not close a popover before focus had moved in; Notion status copy ("Notion Conflict", "There are 1 earlier applies"); "1 mails". |

## Verification (local: built Worker, isolated D1, synthetic owner)

Run `pnpm build`, then the commands below. Playwright and Chromium paths come from `.sites-runtime/pw.env`.

| Command | Result |
|---|---|
| `node tests/ux10-design-english.browser.mjs` (new) | PASS. Midnight default (`lang=en`, `#0B1124`, gradient layer). Carousel slides and peek; capsule and dots follow the scroll and move pages; 44px dots; live "Page n of m"; colour tiles. Popover: Enter opens, arrows wrap, End works, Escape returns focus, outside tap closes, stays in the 12px margin. Confirm dialog: Cancel is focused first, Escape writes nothing (API version unchanged), focus returns. Floating bar: 8px gap and capsule tab. Weather capsule centred with its link (±1.5px) and not clipped. Needs Attention above the bar at 360×640 / 390×664 / 430×740. 16 screens × 360/390/430/1440 × Midnight/Light: no sideways scroll, no white surfaces in Midnight, no Korean app labels (Korean data allowed only when found in data the app received; includes a self-check that the rule can fail). 0 page errors. |
| `node --test tests/ui-english.test.mjs` (new) | 4/4. Source scan of app-owned UI files for Hangul outside comments. The allowlist covers only data files, unimported legacy files and Notion doc titles; snapshot data must still be Korean. |
| ux01–ux09 browser tests (`ux01-home-projects`, `ux02-projects-settings`, `ux03-lam-polish`, `ux04-work-projects`, `ux05-gmail-flows`, `ux06-home-header-density`, `ux08-backend-flows`, `ux08-home-calendar-lam-settings`, `ux09-auth-entry`, `ux09-gmail-refresh`, `ux09-mobile-density`) and `home-weekly-concept` | All PASS. Text expectations moved to English. Every behaviour check is kept. Three were tightened: Sign out is checked inside the phone ⋯ menu; archive goes through the dialog and fails if `window.confirm` is used; the theme test checks the Midnight default, Light persisting before paint, and the `#0B1124` base. ux05 still prints its existing server OBSERVED line (contract §4). |
| `AUDIT_STRICT=1 node tests/design-audit.browser.mjs` | **No findings.** It first caught 28×32 page-dot buttons and 40px calendar ‹ › buttons, both fixed to 44. |
| `node --test tests/*.test.mjs`, run one file at a time (the parallel run starts many workerd harnesses and stalls on this Mac) | **60/60 files, 436 tests pass** |
| `tsc --noEmit -p .` · `pnpm lint` · `pnpm validate:project` · `pnpm build` · `git diff --check` | pass · 0 errors (31 existing warnings) · pass (13 files) · pass · pass |

Unit tests updated for English text, with every assertion kept: `integration-adapters`, `project-weekly-integration`,
`v2-home-focus`, `workroom-record-state`, `cf-worker`, and `oidc-worker` (now asserts the language-independent
loading-shell marker).

Browser tests outside the UX set fail identically on the base 420c239, so this branch did not cause them. They need a
legacy dev server on `localhost:5173/5181`, `YONGJU_ISOLATED_DB=1`, or real Google pages:
`cf-mobile`, `note-archive-ui`, `oidc-mobile`, `oidc-navigation`, `oidc-readiness`, `oidc-rendering`,
`oidc-static-shell`, `v2-archive-ui`, `v2-execution-weekly-live-ui`, `v2-pages-ui`, `v2-personal-integrations-ui`,
`v2-project-weekly-ui`, `v2-settings-calendar-ui`, `v2-settings-live-ui`, `workroom-readonly-ui`. They were not updated.

### Before / after

Same capture script and synthetic seed, same sizes and themes. Before = base 420c239 in its own worktree, built
separately; "dark" there is the old dark theme. Files are in `docs/evidence/ux-10/`:
`before-|after-` × `home-dark-390`, `home-light-390`, `home-dark-1440`, `calendar-dark-390`, `projects-light-390`,
`settings-dark-390`, `popover-dark-390` (before: the old ⋯ menu), plus `after-dialog-dark-390`,
`after-home-first-dark-360`, `after-home-first-dark-430`. The full sets (360/390/430/1440 × both themes) were reviewed
locally in `.sites-runtime/ux10-peek`, `ux10-before`, `ux10-after` and `ux10-design`; they are not committed.

## Not verified / waiting

- A real iPhone or Android (safe-area values, home indicator, Safari toolbar heights, backdrop blur cost). All checks
  are Chromium emulation with a safe-area inset of 0.
- VoiceOver/TalkBack reading of the carousel, popover and dialog. Only the ARIA structure and keyboard paths are tested.
- On this branch alone (420c239 server), server-generated Korean still appears in a few form errors, the mail-provenance
  note and the sign-in pages. Codex's cafb7b4 makes those English. The Bizinfo discovery title is still Korean on both
  (contract §2.1).
- The legacy browser tests listed above (environment-bound; they fail the same way on base).

## Integration (for Codex)

- Worktree: `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux10`. Branch: `claude/UX-10-design-system-english`
  (pushed to origin). Range to integrate: `420c239..<final SHA below>`. It has no prerequisite on Codex's branch: the
  frontend works against 420c239 and uses Codex's additive alert fields only when present.
- Codex follow-ups: update `tests/ai-request.test.mjs` for the English field messages (fails on cafb7b4 alone), and
  the Bizinfo discovery title (contract §2.1).
- Integrating with `codex/ux-10-english-contract` (cafb7b4): both branches edit `tests/ux09-auth-entry.browser.mjs`.
  Codex's version already contains this branch's two heading changes (`Projects`, `Today`) plus the English sign-in
  pages, so **take Codex's side** for that file. `lib/projects/dev-history.generated.json` is a build output and is not
  in this branch's commits.
- A trial merge of the two branches was built and checked locally (see "Trial merge" below).
- After integration: run `pnpm build`, then `ux09-auth-entry`, `ux10-design-english`, `node --test tests/*.test.mjs`
  (one file at a time on a Mac) and the strict design audit.

### Trial merge (local only, not pushed)

`7d11864` merged with Codex `cafb7b4` in a throwaway worktree (`../yongju-os-claude-ux10-int`, merge `14ffd23`), with
Codex's side taken for `tests/ux09-auth-entry.browser.mjs`. Then `pnpm build`:

| Check on the merged source | Result |
|---|---|
| `tsc --noEmit` · `pnpm build` · `AUDIT_STRICT=1` design audit | pass · pass · no findings |
| `ux09-auth-entry` (Codex's English sign-in pages) · `ux10-design-english` (now also sees Codex's English server text) · `ux02` · `ux04` · `ux08-home-calendar-lam-settings` | all PASS |
| `ux05-gmail-flows` | failed first on its own provenance assertion, which expected the server's Korean prefix "메일 요청 근거 · ". The test now accepts either server prefix and also requires the quoted mail text to be verbatim (fix in the docs commit below); see the rerun line |
| `ux09-mobile-density` | first attempt hit `ADDRESS_IN_USE` because the Codex session was running tests on the same port at the same time (not a failure); see the rerun line |
| `node --test tests/*.test.mjs` (61 files incl. Codex's) | 60/61. **`tests/ai-request.test.mjs` fails 2 of 8 on Codex `cafb7b4` alone too.** `lib/ai/ai-request-store.mjs` now returns English field messages ("This field is required.", "Enter no more than 2,000 characters.", "Enter at least one character describing the changes."), but the test still expects the old Korean. That is Codex's file; Claude did not change it. |
| Rerun after the fixes (ports free) | merged: `ux09-mobile-density` PASS, `ux05-gmail-flows` PASS · this branch alone: `ux05-gmail-flows` PASS |

### Commits on this branch

`420c239` (base) → `604c5f1` WIP → `7d11864` completion (all code; verified above) → the docs/test commit that adds
this handoff and the language-agnostic ux05 provenance check (branch head). Integrate the whole range
`420c239..claude/UX-10-design-system-english`.
