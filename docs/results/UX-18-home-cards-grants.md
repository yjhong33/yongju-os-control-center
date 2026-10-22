# UX-18 — Home, project cards, calendar colours, Mail Library, 지원 사업, notes, LAM sections (Claude → handoff)

- Author: Claude Code, 2026-10-23. TASK: [`TASKS/2026-10-23-ux-18-home-cards-grants.md`](../../TASKS/2026-10-23-ux-18-home-cards-grants.md).
- Branch `claude/UX-18-home-cards-grants` (worktree `../yongju-os-claude-ux18`) from `origin/codex/mobile-deploy` 9328162.
  Commits b71141d (implementation) · c9145a9 (fixes, older tests aligned) · 8e3cfed (44px targets, audit, handoff) and this
  document commit. Pushed to `origin/claude/UX-18-home-cards-grants`. Not merged, not deployed.
- Contract notes: [`docs/contracts/ux-18-frontend.md`](../contracts/ux-18-frontend.md). Backend contracts used as written:
  Codex `ux-18-home-projects.md`, `ux-18-gmail-learning.md`, `ux-18-grants.md` (commits d151b21 · e2e2d4f · d0b4763).
- UI UX Pro Max checklist applied (44px targets, 8px gaps, no colour-only meaning, reduced motion, 4.5:1 text).


## What changed (request item → result)

| # | Request | Result |
|---|---|---|
| 1 | Brand positions | Install name / document title stay **YH manager** (manifest, `<title>`). Header (mobile top bar and desktop sidebar): Y icon + **"Yongju Hong"** (Source Serif 4 Medium outlines, same OFL asset as before; no font file). Cold start: **[Y icon][YH]** centred, inline-styled for the first paint, shown only until Home's first data (no minimum time, never again in the session; in-app loads use the skeleton), 180 ms fade (none with reduced motion). |
| 1 | Light theme start | Light browser tab: start screen repainted Light before paint (`PAINT_BOOT`), so no dark flash. Installed app in Light: stays dark (continues Android's dark system splash) and fades into Light Home. |
| 2 | Today sync | One chip beside "Today": ✓ `HH:MM` (real last success only) · ↻ Syncing · ⚠ failed (time shown is labelled as the last success). Full sentence is the accessible name/tooltip; no separate "Synced" line; wraps under the title with large text, never under +/Calendar. |
| 3 | Next Actions | Title "Next Actions"; Pin/Unpin, pin mark, "Pinned to the top of Home" and "N open" removed (the stored pin value is kept, not used for order). 2 columns at 360/390/430 (grid `minmax(max(140px, 9.3em),1fr)` → 1 column only on very narrow/large text), 4 → 2×2, 1 card uses the full row, top-aligned rows without stretching, 2-task preview + "N more", Done/Undo/Reopen unchanged, smaller gap to "+ Set the next task". |
| 4 | Card colours | Five presets (Sky, Teal, Amber, Violet, Rose; stored as Codex enums blue/green/amber/violet/rose): tinted surface + border + soft static glow (dark), small icon swatch, name in the preset ink (≥4.5:1). Meaning colours (done/blocked/deadline/selected/danger) unchanged and separate. |
| 4 | Calendar | Roles: Google event = blue, LAM Research = violet, project dates = amber; selected/today stay teal. Same in Month/Week/Day and Home Today (all-day chip in role colour with ink text, timed = role dot, Week/Day = 4px role bar + tint). |
| 5 | Edit Home | Bottom "Edit Home" → sections + Next Actions cards: drag by grip (mouse/pen/touch; only the grip starts a drag), arrow keys on the grip, Up/Down buttons. Save (whole-document PUT with version) / Cancel / Restore default order (confirm, then Undo). States: Saving…, saved notice, failure keeps the draft, 409 → Reload. "Save a material" left Home (now in each project's materials, linked to that project). |
| 6 | Project settings | One form for create/edit: name, short description (preview + Show all), 5 icons (Folder, Briefcase, Book, Flask, Target — Codex presets), 5 colours. Icons never change the module link. "Other projects"/"Dev log" groups removed: one grid in the saved order. |
| 7 | Mail Library | Label panel: linked label chips, last read (success only) / checking / expired, older-mail progress, searchable picker (labels linked here first, Gmail system labels not offered, labels of other projects not moved from here), Link, Unlink with "saved mail stays" confirmation, Fill in older mail. States: not set up · not connected · expired · no labels · label missing · couldn't load · partly imported. Mail dates: "Added from mail automatically" vs "To check / Date not confirmed", original-mail link, cancel/restore, "not to Google Calendar". |
| 8 | 지원 사업 | Korean only in this tab: status bar (자동 추적 상태, 접수 중/예정/미정/마감 counts, 마감 임박·원문 변경 to-dos), one card per notice (상태·대상 연도·접수 기간·날짜 확인 여부·핵심 요건·출처 배지·확인 시각), card opens in place (요건·준비 자료·첨부/양식·원문·날짜 확인 저장), folded: 마감된 사업, 지난 공고·참고 자료, 자동 추적 상세 (+ 기존 출처 등록 / 새 공고 확인), 공고 직접 추가. Status only from stored dates. |
| 9 | Note delete | ⋯ → "Delete note…" → confirmation naming the note (archive, restorable, mail/materials untouched) → list and count update → Undo / note archive; failure puts it back with the reason. |
| 10 | LAM | Morning-diary sections show "Morning diary section" / "from the morning diary", their own lesson date and Day (or "Day not stated"), "Mail received" separate from "Lesson date" and "Studied", completeness notes (partial reference / slides), and "Open the full mail in Gmail". Same rows in LAM Onboarding › 학습 and Calendar › LAM Research. Arrival never counts as studied. |

## Design tokens (new)

| Token | Light | Midnight |
|---|---|---|
| `--v2-pc-blue` / ink | #3B82F6 / #1D4ED8 | #38BDF8 / #9BD8FA |
| `--v2-pc-green` / ink | #14B8A6 / #0F5F57 | #2DD4BF / #8EE8DA |
| `--v2-pc-amber` / ink | #F59E0B / #8A4B00 | #F59E0B / #F7C873 |
| `--v2-pc-violet` / ink | #8B5CF6 / #5B34C2 | #A78BFA / #CDBDFC |
| `--v2-pc-rose` / ink | #F43F5E / #A3123A | #FB7185 / #FBB0BC |
| `--v2-cal-event` / ink | #2F6FDB / #1D4E9E | #6EA2F7 / #B3CEFB |
| `--v2-cal-learn` / ink | #7C4DDB / #5530A8 | #B08CFA / #D6C6FD |
| `--v2-cal-project` / ink | #C27803 / #7A4A00 | #F0B54A / #F6D08C |

Card tint: accent 12% over surface (Midnight), 10% over white (Light); border 30–32%; glow `0 10px 26px -14px` accent 55% (Midnight only, static).

## Verification (final source c9145a9 + test/CSS fixes in the last commit; built Worker, isolated D1, synthetic owner, installed Chrome emulation)

| Check | Result |
|---|---|
| `tests/ux18-home-cards-grants.browser.mjs` (new) | PASS on this branch (display-settings via TEST-ONLY contract mock) **and** PASS on a trial build with Codex's backend commits d151b21·e2e2d4f·d0b4763 (real `/api/display-settings`: 503 `schema_required` state, then real CAS saves/conflict/reset/Undo; real unified grants; real lesson fields) |
| Browser regression (24 suites: ux01–ux16, calendar-edit, home-weekly-concept) | 23 PASS. **ux06 fails at its keyboard check (line 83) — the same failure on the untouched base 9328162 in this environment** (installed Chrome + Playwright 1.56 `pointer: coarse`); not caused by UX-18 |
| `AUDIT_STRICT=1` design audit (390/834/1440 × light/dark) | No findings (after fixing 44px name/“Set the next task” targets; the audit's colour parser now reads `color(srgb …)` from `color-mix`) |
| Unit tests, one file at a time | 66/66 files pass |
| `tsc --noEmit` · `pnpm lint` · `pnpm validate:project` · `pnpm build` · `git diff --check` | pass · 0 errors (34 pre-existing warnings, none in UX-18 files) · pass · pass · pass |
| Codex UX-18 unit tests on the trial build | display-settings 3/3, gmail-learning 13/13, grants 5/5, journal-archive 8/8, ui-english 4/4; `ux18-worker.test.mjs` fails in Codex's commit (D1 `exec` rejects the pending SQL's leading comment) — Codex has an uncommitted edit to that test |

Older browser tests updated only where the request changed the UI (behaviour checks kept): header name, "Next Actions", no pin, 2-column grid, start screen on cold start, 2-task preview, "Edit project" form, one project grid, Mail Library label panel, Korean 지원 사업, "Mail received". Build artifacts that tests rewrote in other tasks' evidence folders were restored.

## Evidence

- Before (base 9328162, same seed): `docs/evidence/ux-18/before/` — home 360/390/430/1440 × dark/light, projects, grants, mail, notes, calendar, LAM.
- After: `docs/evidence/ux-18/after/` — `start-{dark,light}-390`, `today-ok-390`, `home-*`, `home-large-text-390`, `next-actions-{360,390,430}` and `next-actions-{0,1,2,4}-cards-390`, `edit-home-{390,1440}`, `project-form-390`, `projects-dark-390`, `mail-dark-390`, `grants-{dark,light}-390`, `grants-dark-1440`, `note-delete-confirm-390`, `lam-section-390`, `calendar-{month,week,day}-{dark,light}-390/1440`.
- Real-backend trial: `docs/evidence/ux-18/trial-codex-backend/` (incl. `edit-home-schema-required-390`).
- Full-page phone captures show the fixed tab bar mid-image (capture artifact).

## Backend handoff (Codex)

See [`docs/contracts/ux-18-frontend.md`](../contracts/ux-18-frontend.md). In short:
1. Turning on Edit Home / project looks in production needs the pending `account_display_settings` table applied remotely (separate approval). Until then the UI says saving isn't available and keeps the default order.
2. Two UX-18 frontends exist (this branch and `claude/ux-18-home-mail-learning` in Codex's worktree, overlapping files). This branch runs green on Codex's backend commits; suggested integration: Codex backend + this frontend.
3. Memo archive sends `{archived}` only; Codex's optional `projectId` scoping can be added once deployed.
4. `tests/ux18-worker.test.mjs` (Codex) needs the pending SQL comment stripped before `d1.exec`.

## Not verified

- Real Android: system splash (Android draws only the centred icon from the manifest; the horizontal [Y][YH] is the web start screen after it), installed-app gestures, drag with a real finger, system large-text setting (emulated with larger CSS text).
- iPhone/WebKit. Real Gmail/Calendar/Notion accounts and real morning-diary mails (synthetic endpoints; Codex owns the real-mail evidence).
- Deployment: not merged, not deployed.
