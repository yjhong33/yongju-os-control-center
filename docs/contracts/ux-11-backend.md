# UX-11 shared backend/UI contract — 2026-10-22

Supersedes RAM Retouch display with **LAM Research**. Only project-detail tab captions are intentionally Korean: actual Tasks→할 일, Schedule→일정, Patent Resources→특허 자료, Mail Library→메일 자료함; other existing tabs use actual project meaning (learning→학습, progress→진행 상황, notes→메모, grants→지원 사업, documents→문서). Routes/pt values, enums/DB IDs and user/source titles stay unchanged. English audit must allowlist exact project-tab captions in their tablist, never all Hangul globally. Claude owns frontend files; Codex owns APIs/data/worker and this contract.

## Tasks and old Notes

Use existing `project_steps` ledger and existing `/api/projects/:projectId/steps` POST/PATCH/reorder/make-next. title160, note1500, clientId stable per draft, existing status/position/version/doneAt unchanged. `GET /api/tasks?projectId=<optional>&status=all|open|done` joins actual owner projects and returns same step + projectId/projectTitle. Global order: open before done, pinned/recent projects, existing position/id. No fake notes-as-tasks.

`POST /api/tasks` accepts existing create fields plus required projectId, optional sourceNoteId. Ordinary draft requires stable clientId. With sourceNoteId server derives deterministic owner+note clientId, validates active owned source note and project and atomically links the original note's existing project_id and new step's evidence `{kind:'note',ref:noteId}`. User supplies title/note explicitly; original full note/body/occurredAt/source/createdAt never replaced or truncated. Already linked different project→422; same source retry→same step; different target→409. No bulk/guessed assignment. Concurrent retry may409 safely then re-query/retry same key; never invent new key.

Legacy note edit `/api/life/journal/:id` and `/api/life` reads remain. An explicit note-project link without task conversion can use existing note PATCH with full preserved fields/projectId. Unassigned notes remain accessible, labeled Project not assigned. Keep `/settings#memo-h` or a real redirected replacement plus `/archive` and old note links. **Records also contains export**: move/retain export in Settings More; do not remove `/api/account/export`, archived notes or APIs when hiding the tab.

## Selectable Google Calendar

Existing manual primary-calendar create is already shipped. `canCreate` means granted manual-create path, `canWrite/canEdit` remain legacy edit permissions (false in private manual-only Worker). Connected ≠ writable. No real owner-token/consent success inferred from prior fixture tests.

Existing `/api/calendar/connect` retains owned-primary scopes. New explicit `/api/calendar/connect?select=true` requests only `calendar.events`, `calendar.calendarlist.readonly`, `userinfo.email` so editable shared calendars as well as owned calendars can be selected. It does not request full calendar/ACL/settings scope. The broader event grant requires the user's actual consent. Scope selection is sealed with PKCE state and checked on callback, not accepted from callback query. Cancellation/insufficient scope leaves previous connection intact; state is single-use. OAuth provider/account locale not modified.

Official references: [scopes](https://developers.google.com/workspace/calendar/api/auth), [CalendarList roles](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList), [list permission](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list).

Status adds `canSelectCalendar`, `needsCalendarSelectionAuthorization`; existing `needsReauthorization` refers to missing create grant. `GET /api/calendar/calendars` returns actual `{id,title,primary,accessRole,timeZone,canCreate}`; readonly/freebusy calendars are visible but cannot be selected. Old primary-only grants return primary-only fallback and `needsReauthorization:true` for selection. Show upgrade link without disconnecting/logging out existing app session. Never show selectable grant before consent.

Manual POST `/api/calendar/events` adds optional calendarId (defaults primary), retains intent/manual_create/opId/eventId/title/description/location/allDay/start/end/timeZone/`sendUpdates:none`. Server verifies same signed-in account + fresh CalendarList owner/writer access on selected target before dispatch, then re-reads same calendar+event. No invite/notification/default reminder, delete or arbitrary update path. Token refresh compares saved scopes; unknown/permission/expiry errors preserved. Calendar target is part of digest and stored desired/result JSON. Same opId different target conflicts. Unknown result verifies original saved target, never blindly repeats create. Nonprimary cached keys are namespaced, old primary keys/data remain compatible. No migration.

After save, use existing events re-read; optionally `sync(from,to,calendarId)` for chosen target. Cached events include calendarId; do not key only by eventId across calendars. Existing helper source exposes calendars(), selectionConnectUrl, sync third argument.

## Monthly event cells

Existing GET events returns full title/allDay/start/end/timeZone/status plus calendarId, not only counts. `calendarDayItems(events,from,to)` expands each event to occupied Asia/Seoul days (timed/all-day exclusive end, multi-day continuation,92-day bound), preserves original title/time/source and supplies unique per-calendar/per-event/per-day id. Month cells may truncate visually but day detail must use full list and text. No change to provider titles or original timestamps.

## LAM dates/records/materials

Existing owner-wide lam_journal_entries remains the single ledger. One explicit owner `project_module_links.module_id=lam` project is its view; validate supplied projectId, never title-match. `GET /api/lam-journal?projectId=<optional>&date=YYYY-MM-DD` returns `{ok,projectId,date,entries,lessons,unlinked,mappingState,timeZone}`. Entries are actual studyDate; lessons use actual parsed/Gmail lessonDate, never arrival fallback. Match records by actual explicit Day as existing buildLessonIndex; completion is a real saved record, never passed date. No mapping→materials_unlinked; undated materials remain unlinked with original URL. Calendar/project consume same response/ledger. GET without projectId resolves the saved owner Lam module ID (not its title), so Calendar and project material scope agree; if none exists, unassigned materials retain library detail links. Foreign/different module project404. Raw Korean topics/answers/materials retained.

POST existing journal fields (studyDate/topic/answer required, other existing journal values optional), optional projectId/clientId. Stable clientId creates deterministic owner-scoped ID: retry identical entry returns replay, changed content409. Legacy POST without clientId still works. Return `{ok,entry}` with content-derived version and original fields/createdAt. PATCH same endpoint with `id,expectedVersion,projectId?` and complete existing journal fields: CAS409 preserves editor input. No new status enum; studyDate is actual completion, reviewDate is plan. GET date returns records studied that date and linked lesson records separately, so class date/arrival/actual completion stay distinct. No new duplicate journal table or inferred materials.

## Validation and handoff

TASK UX-11: raw Notes link/replay/isolation, existing task state, selected Calendar grants/cancel/roles/target and unknown verification, KST/multiday, LAM create/edit/retry/date/project boundaries. Final full tests/build/types/docs/lint and affected browser checks after Claude final commit. No real Calendar test write without approved target. Human auth-only procedures grouped after independent work. No messages to other conversations.
