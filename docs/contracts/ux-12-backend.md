# UX-12 shared backend/frontend contract

Status: Ready design Pass; investigation/implementation in codex/ux-12-calendar-learning, based on UX11 release543dd79 + proofde6bb6a. Latest request supersedes standalone Notes menus/editing but preserves old data. Claude owns layout/scroll/swipe/learning UI; this contract is shared via committed branch, no cross-conversation messaging.

## Calendar
Existing /api/calendar/connect and ?select=true remain real OAuth routes. Primary owned scope or selected-calendar event+CalendarList readonly scope plus verified account email, no OAuth account/language/timezone forced. Returned grant may include identity/old scopes: require needed scope set, persist actual grant, don't claim write before verified callback. Cancel/fail preserves old connection; flow state/PKCE/redirect validation retained.

Existing status adds explicit bounded manual-edit capability; canWrite legacy broad-write meaning must not enable unrelated external behavior. Editors should read canEdit explicitly. Explicit PATCH /api/calendar/events/:eventId body {intent:'manual_update',calendarId,opId,etag,changes,scope:'single',sendUpdates:'none'} is the only new personal edit path; field changes retain existing title/description/location/start/end/allDay/timeZone contract. Verify own connected account and actual owner/writer calendar on every manual write. Existing organizer/no-other-guests/nonrecurring and ETag constraints remain; no invite/delete/series/notification. Preserve op ID and target across retry/unknown; verify only when unknown. Structured existing codes stay, errors shown honestly. Google read/create/edit capability are separate from connection presence and readonly CalendarList entries.

## Learning and source modes
Existing /api/lam-journal?projectId=&date= is the canonical owner-scoped journal/material read, with single-entry versioned edit. Its actual lessonDate, receivedOn and journal studyDate/reviewDate stay distinct. No arrival-date fallback for Calendar. Source UI exactly Google or LAM Research (defaultGoogle); old multi-filter URLs normalize deterministically, date/view retained. Fetch state keyed to source/range; ignore late replies. Undated source materials remain accessible in LAM Onboarding project. Preserve source text, IDs, study answers/completion; only app-owned Lam Onboarding label becomes LAM Onboarding.

## Tasks preserved records / retirement
Existing /api/tasks and project steps remain authoritative. Shared life journal table/API also backs project memos and archive/export: do not drop or globally disable it. Minimal legacy preserved Notes read + explicit project link belongs inside Tasks, not a separate My Note menu or editor. No new independent note create/update UI. Keep existing record content/timestamps/links, no inferred conversion; legacy URL/hash routes to Tasks preserved-record path. Owner, target-project and existing goal/link invariants apply. Final endpoints/wire examples updated after investigation.

## Patent tabs
Keep route IDs; one shared ordered key list for click/swipe/deep link: todo / grants / schedule / materials / patent / journal (confirm exact existing keys before implementation). Labels respectively 할 일 / 지원 사업 / 일정 / 메일 자료함 / 특허/자료 / 메모. Swipe left next, right previous; vertical/table/inputs/edges remain native. Other project-specific tab arrays are unchanged. Exact Korean project-tab label exception only.

## Data audit
Gmail connector reads actual matched messages, not diary references. Day27 is not assumed. Current initial search found eight actual lesson emails for Days1,3,4,5,6(two),7,8; directDay27 subject search empty. Full-body/ledger comparison and precise per-Day audit follow. Profile matches the app owner account. No original mail or personal answer copied into committed test fixtures; use synthetic fixtures for code tests. Final import state must distinguish connector discovery from actual app D1 persistence.
