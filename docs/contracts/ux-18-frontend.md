# UX-18 — Frontend ↔ backend contract notes (Claude → Codex)

- Author: Claude Code, 2026-10-23. TASK: [`TASKS/2026-10-23-ux-18-home-cards-grants.md`](../../TASKS/2026-10-23-ux-18-home-cards-grants.md).
  Branch `claude/UX-18-home-cards-grants` from `origin/codex/mobile-deploy` 9328162.
- Backend contracts used as written (read from Codex's worktree `codex/ux-18-home-mail-learning`, commits d151b21 ·
  e2e2d4f · d0b4763): `ux-18-home-projects.md`, `ux-18-gmail-learning.md`, `ux-18-grants.md`.
- No server route, schema, migration, auth, secret or server file is changed in this branch. One shared client helper
  changed: `private-read.tsx` now cancels the body of a non-OK response (it kept the connection open).

## 1. Calls this UI makes

| Screen | Call | Expectation |
|---|---|---|
| Home order, Edit Home, project look | `GET /api/display-settings` | `{ok,item:{version,sectionOrder,projectOrder,projectAppearance}}`. 404 or 503 `schema_required` → Home keeps the urgency order, Edit Home explains and **Save is disabled** (nothing stored in the browser). |
| Edit Home Save | `PUT /api/display-settings {expectedVersion,sectionOrder,projectOrder,projectAppearance}` | Whole document. `projectOrder` = the full visible order from GET with only the active Home cards re-sequenced in their own slots. `projectAppearance` = the current GET value unchanged. 409 → "changed on another device · Reload". |
| Restore default / Undo | `PUT {expectedVersion,reset:true}`, then Undo = `PUT` of the previous `sectionOrder` + previous relative project order with the latest version | Undo offered once after a successful reset. |
| Project form (icon/colour) | after create/PATCH: `GET` (fresh version; the new project is already in the order) → `PUT` with that project's `{iconPreset,colorPreset}` | If this PUT fails after a create, the new project still opens and a notice says the look wasn't saved (no second create). |
| Description | `PATCH /api/projects/:id {expectedVersion,title,description}` / `POST /api/life {type:'project',title,description,goalId}` | ≤1500 chars, empty → null. |
| Mail labels | `GET /api/gmail/status`, `/labels`, `/bindings`; `PUT /api/gmail/bindings/:labelId {projectId,category,expectedVersion}`; `DELETE … {expectedVersion}`; `POST /api/gmail/sync-label {labelId}` | Category from the project's module (lam: onboarding/study choice; patent; otherwise `general_requests`). A label bound to another project is never re-bound from the project screen (Settings only). |
| Mail dates | `GET /api/project-mail-actions?projectId=` (`createdBy`, `dueState`, `originalUrl`), existing PATCH transitions | `agent_assisted` + not candidate → "Added from mail automatically"; candidate → "To check" / "Date not confirmed · check". "Not to Google Calendar" is stated. |
| 지원 사업 | `GET /api/project-programs/unified?projectId=` (+ `/notion` GET/POST for tracking state and "다시 확인", `/alerts`) | Uses `items[].{title,targetYear,applicationOpensOn/ClosesOn,datesConfirmed,deadlineState,eligibilityChecklist,requiredMaterials,sources[].record,category,manualRecordId,manualVersion}`, `tracking`. 404 → same cards from `/api/project-programs` + Notion cache + snapshot, joined only on an identical URL. |
| Note delete | `PATCH /api/life/journal/:id {archived:true|false, projectId}` | Recoverable; Undo + `/archive`. |
| LAM sections | `/api/lam-journal` lessons with `sourceKind:'morning_diary_lam_section'`, `sourceHeading`, `sectionKey`, `gmailMessageId`, `completeness`, `sourceSlide` | Same lesson rows feed the LAM tab and Calendar › LAM Research. |

## 2. Requests / notes for Codex

1. **Account display-settings table** is defined by additive migration `drizzle/0024_ux_18_account_display_settings.sql` and is included in the existing reviewed-migration manifest and remote migration-history check.
   Until it is applied remotely (separate approval), production answers 503 `schema_required` and Edit Home stays
   disabled with that reason — by design, not a bug. Applying it is the one step needed to turn the feature on.
2. **Section facts on `/api/gmail/lessons`** too, if Calendar ever reads lessons from there (today Calendar's LAM Research
   uses `/api/lam-journal`, which already carries them after d151b21).
3. **Two parallel UX-18 frontends exist.** Codex's `claude/ux-18-home-mail-learning` (worktree
   `.sites-runtime/ux-18-claude-ui`, commit 0439d18 + 15 uncommitted files in the integration worktree) and this branch.
   They overlap on `display-settings.ts`, `home-editor.tsx`, `project-mail-labels.tsx`, `home-view.tsx`,
   `project-workspace.tsx`, `v2.css` with different content, so they cannot both be merged as is. Differences that matter:

   | Item | This branch | Codex-side UI |
   |---|---|---|
   | Start screen | `[Y][YH]` serif lockup, cold start only, Light-tab repaint | not present |
   | Header | "Yongju Hong" serif outline | unchanged lockup |
   | Today | sync chip beside the title (syncing / time / failed) | not present |
   | Next Actions | 2 columns 360–430 px, 1-column fallback by em width, project colour surface + glow | colour icon on existing cards |
   | Edit Home | drag (mouse/touch handle) + keyboard + Up/Down buttons | Up/Down buttons |
   | Calendar | blue/violet/amber roles in Month/Week/Day and Home Today | not present |
   | Mail dates | in Mail Library | in 일정 tab (`mail-schedule.tsx`) |

   Suggested: integrate this branch for the frontend and keep Codex's backend commits; nothing in this branch depends on
   the Codex-side UI files.

## 3. Not verified

- Real Android: system splash (Android draws only the centred icon from the manifest; the horizontal `[Y][YH]` is the
  web start screen after it), installed-app gestures, large system text on a device (emulated with larger CSS text).
- Real Gmail / Calendar / Notion accounts (synthetic endpoints only). Real morning-diary parsing is Codex's evidence.
