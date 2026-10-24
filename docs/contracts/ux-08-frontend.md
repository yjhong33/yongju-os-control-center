# UX-08 — Frontend ↔ backend contract (Claude → Codex)

- Author: Claude Code, 2026-10-21. Frontend branch: `claude/UX-08-home-calendar-lam-settings`.
- No server route, schema, migration, auth or secret was changed on this branch. Everything below is either an existing
  API or the UX-08 backend that Codex had **in progress, uncommitted** in `.sites-runtime/ux-08-backend` when this was
  written (read-only check; nothing in that folder was modified). If the final backend differs, only the call sites
  listed here need to change.

## 1. Lam 진행 상황 "확인" — `GET/PUT /api/lam-onboarding` (Codex UX-08 backend, not deployed yet)

Used by `LamProgress` in `app/components/v2/lam/lam-project.tsx` (`useOnboardingReviews`).

| Call | Request | Response used by the UI |
|---|---|---|
| Read | `GET /api/lam-onboarding?projectId=<lam project id>` | `{ ok: true, items: [{ ...survey item, sourceId, sourceRevision, reviewed, reviewedAt, needsReview, version }] }` |
| Toggle | `PUT /api/lam-onboarding/<sourceId>` body `{ projectId, sourceRevision, reviewed: boolean, expectedVersion }` | `{ ok: true, item: { …same row… } }` — the row replaces the one on screen |

UI rules (implemented):

- "확인" is shown only on items whose `certainty !== "confirmed"` ("확인할 날짜·요청"). Pressing it saves `reviewed: true` and the button becomes **확인됨** (`aria-pressed`). Pressing again saves `reviewed: false` (undo). Survives reload because it is read back from GET.
- 확인 ≠ 확정: after the owner checks an item, its **날짜 미확인** badge stays. No mail, task or date is changed.
- `needsReview: true` → badge "내용 바뀜 · 다시 확인".
- Errors: `version_conflict` / `source_revision_conflict` (409) → message + re-read; `unauthenticated` → re-login message; anything else → "확인을 저장하지 못했습니다".
- **Until this route is deployed** the GET returns 404 (not `project_not_found`): the buttons are disabled and the screen says "확인 저장은 서버 연결 후 사용할 수 있습니다." Nothing is saved in the browser. `404 project_not_found` → "이 프로젝트가 Lam 전용 화면에 연결돼 있어야 확인을 저장할 수 있습니다."
- While the API is missing, items come from `ONBOARDING_ITEMS` (snapshot); once it answers, the API rows (with `sourceId`) are shown.

Request for Codex: keep `sourceId` stable per item (your snapshot change adds it), and keep the 404 code `project_not_found` distinct from "route missing".

## 2. 일정 추가 (home "+", /calendar "+ 일정") — `GET /api/calendar/status`, `POST /api/calendar/events`

Used by `createPermission()` in `app/components/v2/calendar/create-permission.ts`, `HomeSchedule` (home) and `CalendarLive`.

- Create is offered when `status.canCreate === true` (your UX-08 field). While that field is absent (current deploy), `canWrite` is the fallback signal. Editing an existing event still requires `canWrite`.
- When create isn't possible, "+" explains why instead of opening a form: `configured === false` → server not set up; not connected / `error` → connect first; `needsReauthorization` → "일정 추가 권한이 없습니다. 설정에서 Google Calendar를 다시 연결해 주세요."; `manualCreateEnabled === false` → "일정 추가가 아직 켜져 있지 않습니다."
- The form is the existing `EventEditor` (same opId/eventId retry, `calendar_unknown` → verify only). Home uses `closeOnSave`: after the server re-reads the event, the form closes, a notice says it was added, and today's list re-reads (`/api/calendar/events?from=today&to=tomorrow`).
- `intent: "manual_create"`: your change to `createCalendarHttpSource().create` in `lib/integrations/calendar.mjs` adds it. **This branch did not touch that file**, so after you merge it, both create buttons send it automatically.
- Removed copy: "[저장]을 누를 때만 Google Calendar 기본 캘린더에 씁니다 …". Errors/required-field messages are unchanged.

## 3. Calendar "Lam 학습" — same lesson data as the Lam project

- `CalendarLive` now reads `GET /api/library` (learning sheets) and runs the **same `buildLessonIndex`** as the Lam project's 학습 tab, instead of `/api/gmail/lessons`. Day, topic, supplement and lesson IDs therefore match the project exactly.
- A lesson is placed **only on its 수업 날짜** (`lessonDate`, or the date in the subject). A lesson without one is not drawn (never on its arrival or study date). The detail shows 수업 날짜 · 도착 · 학습 separately; 학습 comes from Lam journal entries with the same Day (passed from `app/calendar/page.tsx`, which already loaded them).
- "수업 보기" → `/projects?module=lam&pt=learning&lesson=<library id>&from=calendar`; "‹ 캘린더" returns to the same date/view/filters.
- `/api/gmail/lessons` and `buildLamLessonDateItems` are left in place (unused by the UI now). Please keep `lessonDate`, `dayNumber`, `gmailRelation` on Gmail-imported library items.
- Goal dates are no longer drawn on the calendar (`category: "project"` filtered out in the view); `buildAppDateItems` and the goal data are unchanged.

## 4. No new API needed

- **메모 tab** (was 기록): shows only `life.journal` entries with this `projectId`. The Lam study records that used to be listed there are reached in 학습 (date/content views), so nothing disappears. If you know of journal rows that aren't memos, tell me and the tab will filter by type.
- **전용 화면 연결 / 상태·실행 예정일** moved to 설정 › 추가 관리 › 프로젝트 고급 관리, using the same `PUT/DELETE /api/project-modules/:id` and `PATCH /api/projects/:id` (`ExecutionPanel`). Values and links are untouched.
- **Settings tabs** are client-only (URL hash). Callback redirects `/settings?calendar=…`, `/settings?gmail=…`, `/settings?notion=…` open 연결; `#gcal-h`, `#goals`, `#records`, etc. open their area.

## Merge notes

- Files this branch changes that your UX-08 backend also touches: **none** (checked against your uncommitted file list: `AGENTS.md`, `db/schema.ts`, `drizzle/*`, `lib/calendar/api.mjs`, `lib/calendar/transport.mjs`, `lib/integrations/calendar.mjs`, `lib/projects/lam-onboarding-snapshot.mjs`, `worker/private-api.mjs`, `app/api/lam-onboarding/*`, `lib/projects/lam-review-api.mjs`).
- `tests/ux08-home-calendar-lam-settings.browser.mjs` mocks the two flows above with your contract shapes. After your backend is merged, its REAL parts (404 → disabled; not configured → explanation) will change. Replace them with real checks rather than deleting them.
