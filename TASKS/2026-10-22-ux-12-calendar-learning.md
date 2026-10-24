# UX-12 — Calendar write recovery, LAM learning coverage and retired My Note

## 상태
- 상태: Review — implementation/Claude final integration and local checks complete; deployed1de3f54 / Workerf6b57714…100%; live owner auth/import and evidence tracked in docs/results/UX-12-calendar-learning.md. Initial Ready design review Pass, 2026-10-22; latest user request authorizes bounded manual Calendar create/update and confirmed Gmail learning import, with independent work continuing across human-auth boundaries.
- Owner: Codex data/API/OAuth/Gmail/final integration; Claude layout/scroll/swipe/learning UI. Base de6bb6a (release543dd79 plus proof), independent codex/ux-12-calendar-learning worktree. Main is distinct and remains untouched.

## 1. Goal and investigation
Audit actual deployed source/Actions, Calendar consent/grant/state/token/role/create/update failures, Gmail learning messages vs ledger and My Note shared storage. App-owned LAM Onboarding capitalization only; source names/IDs preserved. No suitable prior Ready task covers this new request; this task supersedes UX11 standalone Notes access requirements, not its preservation boundaries.

## 2. Approved scope and contracts
Use existing Calendar connection/ops/cache, gmail_imports/library and lam_journal_entries, project_steps/life_journal_entries. No new parallel storage or migration expected. Manual event update requires explicit intent, owner-account check, actual editable target, ETag, bounded nonrecurring/no-other-attendee event, sendUpdates none, stable op/target and unknown verification. Genuine granted required-scope coverage determines capability, not starting consent; extra Google identity/previous read scopes must not invalidate required scope coverage. Never enable other connector writes.

Calendar sources become exactly one of Google/LAM, date/view kept, stale response guards and distinct load/error/empty states. Calendar/project use one existing learning API/actual date mapping; undated materials accessible, arrival/planned/studied distinct. LAM display name/IDs separate.

Retire standalone My Note entry/create/edit. Preserve all old Notes and shared APIs/tables used by project memos, tasks/export/archive. Tasks provides minimal preserved-record read and explicit project link; old URLs redirect there. No inferred assignment/conversion/delete. Patent tabs keep keys with ordered labels: 할 일 / 지원 사업 / 일정 / 메일 자료함 / 특허/자료 / 메모; other projects unchanged. Shared request/response/state/error contract: docs/contracts/ux-12-backend.md.

## 3. Gmail data scope
Read-only mailbox profile/search/message/thread/attachment metadata; user authorized importing only confirmed learning materials through existing Gmail importer and stable message IDs. Compare Day1–27, record beyond27 if found, separate resend/forward/revision and thread vs Day identity. No fabricated date/body/Day, quoted diary references are not lessons. No mail send/delete/mark-read, no source body/answer/status overwrite. No raw personal email body in committed fixtures/docs. Import only via supported owner-authenticated path; auth/connector limitations recorded precisely.

## 4. Design and safety review
Pass: existing ledgers and additive capabilities avoid migrations; scoped manual-update intent retains older external-write guards; required scope subset avoids false rejection while server operation/role/account/field bounds remain authoritative. Auth cancellation preserves current connection, no logout/token disclosure. Legacy notes become bounded read/link access, no data mutation merely by viewing. Source mode races and KST boundaries tested; source labels never change stored project names.

## 5. Implementation and collaboration
Investigate → Ready/contract → backend and affected tests → inspect Claude committed final branch/handoff directly → integrate committed source once, resolve contract wiring → final checks → same approved private Worker Actions/source/version/gates. No copying WIP/other worktree mutations/messages to other conversations/user relay. If no committed frontend exists, continue independent work and bounded direct status checks; do not repeatedly end at waiting.

## 6. Verification/completion
- [x] Calendar scope superset/insufficient/cancel/state/refresh/reconnect, owner/role/ETag/target/replay/unknown create+manual update; no arbitrary personal event.
- [ ] Day1–27 coverage and actual last-confirmed Day; missing categories mail_not_found/access_unavailable/day_ambiguous/import_failed, stable ID import replay/raw records preserved.
- [x] Retired My Note write/menus/routes with retained read/link path, project Tasks/memos and user isolation.
- [x] Claude final integration; exclusive source states/races and date/material equivalence; patent tab order/click/swipe/deep links; no blanket zoom restriction/overflow hiding.
- [x] Final pnpm validate:project, tsc --noEmit, lint, node --test tests/*.test.mjs, pnpm build, affected browser/strict design/private gates. Reuse applicable unchanged evidence, distinguish real mobile/PWA vs Chromium emulation.
- [x] CODEX_RESULT_TEMPLATE result, task/evidence/source/commit/Worker/traffic and remaining mandatory human actions.

## 7. Boundaries
Same existing private Worker deployment approval, not main merge/new resource/cost/public scope/DB migration/delete/AI API. Human OAuth/sign-in only by user; preserve sessions/tabs and bundle final human requirements. Managed refusal never bypassed; complete unrelated work. Old My Note data remains untouched; Gmail confirmed lesson import is explicitly authorized by current user, separate from deployment approval.
