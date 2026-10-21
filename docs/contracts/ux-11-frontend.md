# UX-11 — Frontend ↔ backend contract (Claude → Codex)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-11-mobile-polish.md`](../../TASKS/2026-10-22-ux-11-mobile-polish.md).
- UX-11 changes no route, schema, migration, auth or secret. Every write uses an existing API. No server file was changed
  (a stray edit to `lib/search/search-store.mjs` was reverted; see §2).

## 1. Existing APIs the new UI uses (no change requested)

| UI | API | Notes |
|---|---|---|
| **Tasks** dialog (top "Task", ⋯ › New task, desktop sidebar, `/#tasks`) | `GET /api/projects`, `POST /api/projects/:id/steps` `{clientId, title, note?, makeNext:false}`, `GET /api/projects/:id/steps` | Success is shown only after the new step is read back. A retry reuses the same `clientId`; the server's idempotency means a retry never creates a duplicate. Error codes shown: `unauthenticated`, `project_archived`, `idempotency_conflict`, `invalid_contract`, `not_found`, anything else as a generic "Couldn't save". |
| Tasks › All tasks | `GET /api/projects/:id/steps` for each active project | One request per active project (few today). Optional later: a cross-project list (§3.3). |
| Notes: link an unassigned note to a project | `PATCH /api/life/journal/:id` with `projectId` | The edit form now always sends the note's current `projectId` and `goalId`. Before UX-11, saving an edit sent neither, so the server cleared both links. |
| Settings › More › Notes and Export (Records tab removed) | unchanged (`/api/life`, `/api/account/export`) | Old `/settings#records`, `#memo-h` and `#export-h` links open More. No data moved or deleted. |
| Calendar: connected vs write permission | `GET /api/calendar/status` (`state`, `configured`, `canWrite`, `canCreate`, `manualCreateEnabled`, `needsReauthorization`) | The header says "Connected · can add events" or "Connected · read only". The add form offers **Grant calendar access** → `GET /api/calendar/connect` when connected without create permission, and **Connect / Reconnect Google Calendar** when not linked. Nothing is offered when the server isn't set up or creation is switched off. |
| Calendar LAM Research detail | existing lessons, `lam-journal` entries, library | "Studied" only when a saved record has the same Day. "Scheduled" when the lesson date is ahead. "No study record yet" otherwise. "Materials not linked" is shown separately. **Log a session** opens the lesson in Lam Onboarding with its log form open (`…&log=1#lesson-log`). |

## 2. Requests (small, additive)

1. **Display name LAM Research** (user decision 2026-10-22, replaces "RAM Retouch"). Please update the shared glossary in
   `docs/contracts/ux-10-english.md`, plus the server-side label `lib/search/search-store.mjs` (`lam: "RAM Retouch journal"`
   → `"LAM Research journal"`). The enum `lam_study`, module `lam` and all IDs stay unchanged.
2. **Calendar write consent.** Please confirm that `GET /api/calendar/connect` requests the write scope used for event
   creation (incremental consent) when the owner is already connected read-only. Cancelling Google's consent should
   leave the existing read connection and return to Settings with a code (e.g. `?calendar=consent_cancelled`), so the UI
   can say "Access wasn't changed".
3. **Edit a saved LAM study record** (not available today: `/api/lam-journal` has `POST` only). Proposed:
   `PATCH /api/lam-journal/:id` with `{expectedVersion, answer?, quizScore?, understanding?, reviewDate?, keyMistake?, hardestPart?}`,
   owner-scoped, `version_conflict` on a stale version, no change to the lesson link. Until it exists, the UI says
   "Editing a saved record isn't available yet." and offers no edit button.

## 3. Optional, later

1. A revisit "done" state for LAM revisit dates. Today none exists, so the calendar never claims a revisit is done.
2. `PATCH /api/life/journal/:id` as a partial update (fields left out stay unchanged). The frontend already sends the
   current links, so this only hardens other clients.
3. `GET /api/project-steps?state=open` (owner-scoped, project name included) for the All tasks view, instead of one
   request per project.

## 4. Build and layout notes

- `app/layout.tsx` now also renders the Tasks dialog (closed, data-free) in a token-only `.v2-root.v2-overlay-root`
  wrapper. A screen refresh (e.g. the 5-minute Gmail check) re-renders the page tree and used to unmount dialogs that
  live inside it; this one can no longer be closed that way. `pnpm build` still reports "Prepared data-free private
  HTML/RSC shells: 6".
- The home Notes dialog (`/#capture`) still lives in the page tree, as before UX-11. A refresh while it is open can
  close it. That is pre-existing and recorded as a frontend follow-up.
