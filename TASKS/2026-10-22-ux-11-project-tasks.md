# UX-11 — Project Tasks, selectable Calendar and LAM learning contracts

## 상태
- 상태: Partial — implementation/integration/final checks and approved Worker deployment verified (release543dd79, Actions39708188598, Worker d8cd317d…100%). Human login/Calendar consent and authenticated/live/device verification remain; Ready design review Pass retained.
- 담당: Codex backend/data/auth/integration; Claude frontend/design.
- Base: dc2195c (release2e0ecf4 + proof); independent codex/ux-11-project-tasks. Older main intentionally not used: approved private Worker source differs, preserve existing user worktrees.
## 1. 목표
Reuse project task and learning ledgers; enable truthful selectable-calendar creation and source-preserving UI exceptions.
## 2. 배경과 현재 상태
Project steps already support title/note/clientId/status/order/CAS. Notes are life_journal_entries with optional project_id. Records also hosts export, which must remain accessible. Calendar primary-only manual create shipped in UX-10; actual consent/live writes unverified. LAM journal append-only, linked by actual Day/date and one explicit owner Lam module.
## 3. 입력 자료와 기준 문서
User request; actual-root rules, product/architecture/state/decisions/runbook, development/quality/collaboration/mobile deployment policies; existing UX-08/09/10 contracts and final Claude handoff.
## 4. 사용자 흐름
Global Tasks chooses project → existing step API → project Tasks; old Notes remain linked/unassigned, explicit link keeps originals. Calendar distinguishes connection/create/selection permissions; explicit manual submit only. Date selects actual LAM materials/records; edit existing journal with CAS.
## 5. 기능 요구사항
No duplicate task model; global owner-scoped joined tasks; explicit note linkage/conversion retry safety. Calendar targets verified editable calendars only, minimum scopes, consent/cancel/expiry truthful, idempotent/unknown-safe. LAM Research display only; project tabs intentional Korean exception, no key/data migration. Monthly cells derive full existing event fields including multi-day KST bounds.
## 6. 데이터 모델과 상태 변화
Reuse project_steps, life_journal_entries, calendar_connection/write_ops/cache and lam_journal_entries. Prefer no migration. Conversion uses deterministic owner/source clientId and evidence reference; original note never deleted. Calendar target persisted in existing operation desired/result JSON and namespaced cache key; old primary entries stay compatible. LAM journal stable IDs with content-derived CAS and clientId retry key, no inferred completion.
## 7. API·도구·외부 연결
Existing projects/:id/steps and note PATCH retained; additive /api/tasks aggregator/link action; additive journal GET/PATCH and date-specific learning read. Calendar additive calendars endpoint/calendarId/manual submission and selection consent; Google-only transport, isolated wire fixtures. Shared contract docs/contracts/ux-11-backend.md.
## 8. 인증·권한·기밀·승인 경계
Same existing private Worker via Actions after final checks; no main merge/new resources/cost/public/delete/AI. Human OAuth only; no arbitrary real Calendar event. No service token/cookie values output. Owned account and server-verified access roles mandatory.
## 9. 오류·빈 상태·중복 실행·재시도
Existing code/status contracts; CAS409, missing/foreign404, invalid400/422, unavailable503. Stable clientId/opId kept across retries; changed payload conflicts; unknown Calendar outcome verifies same target without another create. No auto note assignment or date-passed completion.
## 10. 구현 순서
Investigate/contract → task aggregation+preservation → Calendar target/consent → LAM date/edit → affected tests → read final Claude commits → integrate → mandatory final checks/build → approved deploy/version/gates.
## 11. 테스트 시나리오
Notes byte-preservation/link/replay/isolation, tasks global/project equality/status; Calendar approved/unapproved/cancel/refresh/roles/target collision/duplicate/failure/unknown; KST/multiday/exclusive end; LAM dates/materials/edit/CAS/retry/isolation; intentional Korean project tabs only; regression and widths360/390/430/1440.
## 12. 완료조건
- [x] Contracts and real owner-scoped backend operations with preservation and negative tests.
- [x] Claude final reviewed commit integrated, real API wiring and language-exception tests.
- [x] pnpm validate:project, tsc --noEmit, lint, node --test tests/*.test.mjs, pnpm build and affected browser/strict design checks on final source.
- [x] CODEX_RESULT_TEMPLATE report, deployed source/version/traffic and explicit auth/live/device remainder.
## 13. 범위 밖 항목
Bulk conversion/translation, guessed assignment, deletion, automatic events/invites/notifications, new providers/resources/paid services/AI; native-device or real consent success claims from mocks.
## 14. 결과 보고 형식
CODEX_RESULT_TEMPLATE.md; distinguish implementation/isolated wire verification/live production.
## 15. 중단·에스컬레이션 조건
Only human auth/consent or new unapproved impact; managed restrictions not bypassed. Independent work continues. Read Claude branches directly, no other-conversation messages/user relay.
## 설계 검토
Pass — Codex 2026-10-22. Existing ledgers and additive APIs avoid migration, preserve raw content/legacy URLs and ownership; server validates selected target and persists retry target; bounded negative verification before deployment. UI ownership kept with Claude. Calendar list/role scope verified against official Google API auth/CalendarList docs (links in contract). No ready prior TASK covers this new request; this TASK maps all requested scope before implementation.

## Backend checkpoint (2026-10-22)
Source51e4b5d + shared integration checklist pushed; new12/12, built API/D1 synthetic Google, search/LAM14 and task/Gmail11 Pass. Full local integrated checks and deployment remain pending final committed Claude source. Existing frontend regression/unit process is running; not duplicated or copied. See docs/results/UX-11-project-tasks.md.

## Final integration/deployment (2026-10-22)
Backend3e1766e + final wiringf25b1eb, Claude845f1b0/0670d4a mergedf1a4448, release543dd7983cf853178259292c387f7c783e7dd812. Local and CI458 tests pass; docs/types/build pass; lint0errors30warnings; regression catalogue including recovered UX04 and strict audit pass. Actual Worker d8cd317d-8934-4628-a2ad-c9b080e1460f100%, anonymous gates pass. No DB migration/new resource/main merge. Authenticated production and human Calendar consent/write/device remain unverified; new Google account chooser handoff and original user tab preserved. See final result and integration evidence.
