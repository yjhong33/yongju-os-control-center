# TASK — UX-22 Home calendar edit and delete

## 상태
- 상태: Completed — implementation, validation and existing private Worker deployment verified.
- 담당: Codex
- Branch: `codex/ux-22-home-calendar-actions`, base `origin/codex/mobile-deploy` 6e16e1e.

## 1. 목표
Edit and delete an existing Google event directly from Home.
## 2. 배경과 현재 상태
Home supports creation only. Calendar has an editor; backend has no DELETE operation.
## 3. 입력 자료와 기준 문서
Reuse HomeSchedule, EventEditor, Calendar API ledger, transport, isolated OIDC fixture; follow AUTONOMOUS_WORKFLOW and MOBILE_DEPLOY.
## 4. 사용자 흐름
Home event actions → edit form → Save, or Delete → named confirmation → Delete event → refresh.
## 5. 기능 요구사항
Explicit save and deletion confirmation. Preserve organizer/guest/recurrence restrictions, calendar identity, etag, auth, same-origin and unknown-result protection.
## 6. 데이터 모델과 상태 변화
Reuse calendar_write_ops (kind delete) and remove only the affected cache entry after confirmed provider deletion. No schema change. intent → succeeded/failed/unknown.
## 7. API·도구·외부 연결
DELETE /api/calendar/events/:id requires manual_delete intent, opId, calendarId, etag, confirm DELETE_EVENT, single scope, sendUpdates none. Uses existing write permission. Verify unknown operations by requery only.
## 8. 인증·권한·기밀·승인 경계
User requested feature implementation; actual personal events are untouched during development. Runtime deletion requires explicit confirmation. Existing private trial deployment authorization applies, no new permissions/resources/migrations/costs.
## 9. 오류·빈 상태·중복 실행·재시도
Keep form on failure; stale etag rejects, unknown never automatically resends; operation ID replay dispatches once. No automatic retry.
## 10. 구현 순서
Contract → transport/backend → Home controls → fixture tests → build and deployment evidence.
## 11. 테스트 시나리오
Confirmation/permission/organizer/guests/recurrence/conflict boundaries, delete replay and unknown verification; desktop 1440 and phone 390 edit/delete/cancel/error flows.
## 12. 완료조건
- [x] Home edit/delete controls and named confirmation work.
- [x] Unit/browser checks, project validation, typecheck, build pass.
- [x] Result and existing private Worker delivery recorded.
## 13. 범위 밖 항목
Real account mutation during tests, recurrence/guest support, schema migration, main merge, AI calls.
## 14. 결과 보고 형식
CODEX_RESULT_TEMPLATE.md.
## 15. 중단·에스컬레이션 조건
Stop deployment on failing cost/schema gates; continue independent verification. Human OAuth remains human-only.
## 설계 검토
Pass — Codex 2026-10-25. Reuses existing permission checks and operation ledger, explicit runtime confirmation, conditional deletion and requery-only unknown recovery. Google delete empty response and If-Match confirmed in official Events.delete and version-resources docs. No new OAuth scope or migration.

## 증거
531/531 tests, project validation, typecheck, build, 1440/390 synthetic Home browser, existing calendar-edit browser passed. Deployment run 40114128106 succeeded for e31c198; version 935a04d6-a1f8-42fd-9999-13f1b9a6b0d4. See `docs/results/UX-22-home-calendar-actions.md`.
