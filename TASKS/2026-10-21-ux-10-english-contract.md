# UX-10 — English UI data boundaries and backend integration

## 상태
- 상태: In progress — backend implemented and checked; Claude final integration/full validation/deployment pending. Ready design review Pass, 2026-10-21. User-authorized English/design extension of UX-09; existing functionality retained.
- 담당: Codex backend/data/auth/contracts/integration; Claude frontend/design in claude/UX-10-design-system-english.
- 기준: origin/main e6a7ef0 remains older than production420c239. Independent codex/ux-10-english-contract worktree reuses verified UX-09 a4df7b1 (documentation after420c239). No main overwrite.

## 1. 목표
English app-owned UI and server messages without translating stored user or external content; integrate Claude's reviewed final design and retain all UX-09 functionality.
## 2. 배경과 현재 상태
No central i18n runtime. Modern APIs use stable error codes; legacy life/library/journal endpoints also return Korean human-readable errors. Auth fallback HTML is Korean. Claude owns current UI and integration display modules.
## 3. 입력 자료와 기준 문서
User request, AGENTS/AUTONOMOUS_WORKFLOW, product/architecture/state/decisions/runbook/development/quality/collaboration, UX-09 records, Claude UX-10 task and final handoff when available.
## 4. 사용자 흐름
Existing automatic login, calendar/lesson links, manual owned-calendar create, durable review/undo, mail threads/body/attachments and programme tracking remain unchanged; presentation is English.
## 5. 기능 요구사항
Shared glossary and source/display boundary; English backend-generated errors, notices and accessibility HTML; enum/ID/timezone/auth scopes preserved. No fabricated status or data for design.
## 6. 데이터 모델과 상태 변화
No migration or mass update. Raw mail, attachments, user titles/documents, provider events and source names remain verbatim. Reviewed is independent from Confirmed. Existing stored app-generated text is presented separately when needed.
## 7. API·도구·외부 연결
docs/contracts/ux-10-english.md is the shared language/data contract. Existing API routes and machine codes retained. No translation API, dependency, external image host or OAuth locale change.
## 8. 인증·권한·기밀·승인 경계
Only same private Worker deployment under existing approval. No main merge, new resources/costs/permissions/deletion; preserved browser session and human OAuth boundary.
## 9. 오류·빈 상태·중복 실행·재시도
English messages retain status/codes, explicit unknown/unlinked/failure states and existing idempotency/CAS. No string-based domain inference or optimistic fake success.
## 10. 구현 순서
Contract → backend string audit and implementation → affected tests → read Claude final commit/handoff → integrate → final full checks → approved deployment and evidence.
## 11. 테스트 시나리오
English auth/error/validation; Korean raw data round-trip; enum/source revision stability; UX-09 regression, English omissions/key leakage, carousel/tab/popover state/accessibility, widths360/390/430/1440, performance/assets.
## 12. 완료조건
- [ ] Backend English boundary/tests and final Claude integration.
- [ ] pnpm validate:project, tsc --noEmit, lint, node --test tests/*.test.mjs, pnpm build; affected browser checks and strict design audit on final source.
- [ ] CODEX_RESULT_TEMPLATE report, TASK/provenance and explicit human-auth/unverified handoff. Production only with actual deployment evidence.
## 13. 범위 밖 항목
User/source translation, enum/DB key rename, timezone/OAuth locale changes, AI APIs, new resources/paid services, original Sites/main migration.
## 14. 결과 보고 형식
CODEX_RESULT_TEMPLATE.md; distinguish implementation, isolated/mock validation and live external verification.
## 15. 중단·에스컬레이션 조건
Managed denials are not bypassed; only genuinely required human auth/credentials/new impact is escalated together after independent work.
## 설계 검토
Pass — 2026-10-21 Codex. Presentation-only updates, original values/IDs/review hashes retained; no D1 migration; independent worktree and frontend ownership respected. Reference images not available as attachments to this conversation; direct visual review remains unverified until supplied or found in explicit handoff assets. UXUI Pro MAX installed path exists; Claude usage must be evidenced, not inferred.

## Backend checkpoint
Backend pushed through0f62303; source-language boundary, English errors/auth HTML and project-alert scope/display checked. Existing Korean evidence/raw source preserved, same snapshot hash/dedup verified. Claude604c5f1 remains WIP with uncommitted changes and no final handoff; final integration and full checks are not complete. Production remains420c239 / version32a90b96-5dd6-40fa-a0ba-44752ab7fc6a at100%, latestActions39568863829 success; no UX-10 deploy started. Detailed evidence: docs/results/UX-10-english-contract.md.
