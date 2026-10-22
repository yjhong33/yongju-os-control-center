# UX-12 — Frontend ↔ backend contract (Claude → Codex)

- Author: Claude Code, 2026-10-22. TASK: [`TASKS/2026-10-22-ux-12-mobile-width-swipe.md`](../../TASKS/2026-10-22-ux-12-mobile-width-swipe.md).
- No route, schema, migration, auth or secret changed, and no server file was touched. Everything below uses APIs that
  Codex shipped in UX-11 (`docs/contracts/ux-11-backend.md`).

## 1. APIs used by the new UI (no change requested)

| UI | API | Notes |
|---|---|---|
| Tasks › All tasks › **Earlier notes** (replaces the standalone My Note menu, panel and quick-write dialog) | `GET /api/life?view=life` (journal), `PATCH /api/life/journal/:id` | Read-only list of existing notes, newest first, labelled with their project or "Project not assigned". **Link to project** sends every existing field back unchanged (`occurredAt`, `title`, `body`, `goalId`) plus the new `projectId`. A 422 for a note under a goal says the project isn't under that goal and nothing changed. No create, no delete, no bulk or automatic conversion. |
| Earlier note → **Make a task** | `POST /api/tasks` `{projectId, sourceNoteId, title, note?, makeNext:false}` | Prefilled, editable draft. The server derives the retry key from the note, links the note to the project and stores evidence `{kind:'note', ref:noteId}`. The note's own text is never changed. `invalid_relation` (note already linked elsewhere) is explained in the form. |
| Calendar **LAM Research** source | `GET /api/lam-journal` (`entries`, `lessons`, `unlinked`) | Shows lessons on their class date and study records. `unlinked.length` drives "N lessons have no class date yet". Load failure and empty day are separate states. |
| Calendar LAM detail › **Read the lesson** | `GET /api/library/:id` | The same `LessonContent` component as LAM Onboarding › 학습 (same parser and blocks: lesson, references, quiz, folded answers, material page, Gmail original). Loaded only when opened. |
| Google Calendar access | `GET /api/calendar/status`, `GET /api/calendar/connect`, `…?select=true` | One access badge: Not set up · Not connected / error · Connected · reconnect to add events · Connected · read only · Connected · can add events. After `/settings?calendar=connected` the page re-reads status and only then reports what was granted; the code is removed from the URL. Cancel and failure stay on the server's HTML page with its Settings link (UX-11 contract). |

## 2. Old My Note addresses (frontend redirects)

| Old address | Now |
|---|---|
| `/#capture` (home notes dialog) | Opens Tasks › Earlier notes |
| `/settings#memo-h`, `/settings#records` | Settings › More, with Tasks › Earlier notes open (`#tasks-notes`) |
| `/life#footsteps` (search results for notes) | `/#tasks-notes` → Earlier notes |
| `/archive` | Unchanged. Reached from Earlier notes › Archived notes (no menu entry). Heading: "Archived notes". |

## 3. Requests (small)

1. `GET /api/tasks` still returns `legacyNotesUrl: '/settings#memo-h'`. It works through the redirect above, but the
   direct value is now `/#tasks-notes`.
2. **Lesson attachments:** `GET /api/library/:id` has no attachment list for learning sheets. The calendar and project
   offer "Open in Gmail" for the original instead. To list attachments in place, please add
   `attachments: [{name, size, contentType, href}]` (owner-scoped links, like project mail).
3. **Day 27 and later:** nothing to change on the frontend. Calendar and LAM Onboarding read the same
   `/api/lam-journal` response and re-read it on the existing `yongju-gmail-refresh` event, so new lessons appear once
   the Gmail import has stored them. No Day number or date is made up client-side.

## 4. Not verified

- Real Google consent (selection / write grant) and a real event write. Only mocked status responses were used.
- Real iPhone / Android / installed PWA for the bottom bar and swipe (Chromium touch emulation only; no WebKit build).

## Final integration resolution — Codex, 2026-10-22

Claude code bcf8976/handoff f8a9949 was merged in5bb3210. Layout, pager, shared LessonContent and actual source radio UI are retained. The integrated retained-records view is **Tasks → Preserved records**, also reachable through old `#tasks-notes/#capture/#memo-h/#records` aliases and `/archive`. It uses owner-bounded `GET /api/tasks?view=records` (including archived rows, max50/cursor) and relation-only CAS `PATCH /api/tasks`, as specified by `ux-12-backend.md`. It does not resubmit original body/date/title or expose a standalone note editor, and does not automatically make a task. Shared source-note task API remains. The now-unused EarlierNotes component was removed to avoid competing read/link contracts. Project memos/export/archive storage remain.

Manual edit uses actual server `canEdit`, target calendarId/role, ETag, manual_update intent and no notifications. The editor stays mounted hidden on LAM source to keep drafts and unknown op IDs. Canonical material IDs connect to the shared lesson reader; fetch ranges and selected-source load/errors are guarded. Old multi-source links default Google consistently. These resolutions supersede the earlier frontend-only wire/URL descriptions above. Actual audited lesson mail has no attachments; saved original links remain, and no unverified in-app attachment download is invented.
