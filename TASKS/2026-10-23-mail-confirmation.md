# TASK — MAIL-CONFIRM 메일 내부 확인 backend

## 상태
- 상태: Completed — backend·데이터·API·로컬 검증 및 Claude 인계 범위. 화면 통합/원격 적용/배포는 미수행.
- 담당: Codex backend·데이터·API. Claude frontend 별도.
- 브랜치: `codex/mail-confirmation`, 기준 `9537f5c` (UX-18 최신 모바일 통합본). 원격 fetch 후 main은 모바일 앱과 다름을 재확인.
- 목표 완료일: 2026-10-23

## 1. 목표
모바일 Needs Attention의 명시적 Confirm을 사용자별로 영속 저장하고 전체 목록 집계와 재조회에 제공한다.

## 2. 배경과 현재 상태
홈은 `/api/library` 최대 100행을 받아 이번 KST 주 도착 자료를 필터링하고 readAt으로 unread를 계산한다. readAt은 상세 열람에도 바뀌므로 Confirm과 구분해야 한다. Gmail project/import 원장과 library의 사용자별 dedupe가 재수집 시 같은 library ID를 유지한다. 현재 원본 worktree 미커밋 변경은 보존한다.

## 3. 입력 자료와 기준 문서
사용자 요청 2026-10-23, AGENTS·AUTONOMOUS_WORKFLOW 및 필수 프로젝트 문서, UX-18 TASK/계약/인계, library store/API, Gmail workspaces/import-store, arrival-window 재사용.

## 4. 사용자 흐름
Claude가 Confirm 클릭 → POST 내부 확인 API → 서버 UTC 시각 저장 → 응답과 전체 집계 재조회. 원문 링크·행·Archive 유지.

## 5. 기능 요구사항
확인 bool/시각, 인증·사용자 격리, 첫 시각 보존·중복 안전, 재수집 유지, 전체 집계, 실패 시 성공 가장 금지.

## 6. 데이터 모델과 상태 변화
library_items.confirmed_at nullable UTC ISO. 사용자+안정 library ID로 UPDATE; user/message unique import/dedupe 계약은 기존 그대로. null → 서버 시각 단방향, read_at·archive·원문·프로젝트 업무 상태와 무관. 기존 readAt을 확인으로 backfill하지 않는다.

## 7. API·도구·외부 연결
GET /api/library: 확인 필드. GET /api/library?view=attention: 이번 주 전체 집계와 페이지. POST /api/library/:id/confirm {}. Gmail 요청 없음. 계약 docs/contracts/mail-confirmation.md.

## 8. 인증·권한·기밀·승인 경계
기존 getChatGPTUser, user_id 제한, same-origin mutation, no-store, 로컬 additive migration 검증만. 원격 DB 적용·배포·main 병합·새 비용·권한·외부 발송·AI 없음. 실제 메일 원문/토큰 fixture 금지.

## 9. 오류·빈 상태·중복 실행·재시도
401/403/404/400/413/503 정규화. missing schema는 schema_required; unknown을 미확인으로 위장하지 않는다. 중복 POST는 첫 confirmed_at 보존. 오류 원문 출력 없음. 실패 시 UI 수동 재시도, 자동 무한 재시도 없음.

## 10. 구현 순서
계약·Ready → additive schema·store·API → 합성 D1/인증/재수집/집계/실패 검사 → 최종 검사 → commit·Claude 인계.

## 11. 테스트 시나리오
저장 재조회·다른 사용자/메일·중복/동시 요청·재로그인/재수집·보관/복원·기존 read와 분리·100건 초과 전체 집계·주간 경계·빈 결과·저장 실패·schema 없음·원문 보존.
필수: pnpm validate:project, node --test tests/*.test.mjs, pnpm exec tsc --noEmit, pnpm lint, pnpm build. build 종료 후 새 API built Worker 검사.

## 12. 완료조건
- [x] backend·데이터·API 및 계약 완료
- [x] 필수 검증 통과
- [x] Claude 인계에 브랜치·커밋·순서·검증·잔여 통합 기록

## 13. 범위 밖 항목
화면 구현(Claude), 원격 migration·배포, Gmail 읽음 변경·쓰기권한, 승인/발송, 자동 보관/삭제/숨김, 확인 취소, 새로운 메일 수집.

## 14. 결과 보고 형식
CODEX_RESULT_TEMPLATE.md 및 docs/results/MAIL-CONFIRM.md.

## 15. 중단·에스컬레이션 조건
새 권한·비용·운영 DB 적용 필요 시 해당 적용만 별도 승인. 기존 쓰기/원장 계약 충돌은 데이터 보존 후 보고. schema 미적용은 배포 차단이며 로컬 구현 계속.

## 설계 검토
Pass — Codex 2026-10-23, DESIGN_REVIEW_CHECKLIST 전 항목 검토. readAt 자동 열람과 명시 확인 충돌은 독립 컬럼으로 해소. 100행 클라이언트 집계 잘림은 서버 전체 query로 해소. 원문 URL의 thread ID를 메일 식별자로 추측하지 않고 기존 library ID/user-message 원장 유지. rollback은 이전 Worker 코드 사용·새 컬럼/확인 데이터 보존, DROP/사용자 삭제 없음. 실제 Gmail·운영 데이터 검증은 주장하지 않음.

## 최종 검증
527/527 전체 테스트, built Worker Confirm, validate:project, tsc, lint(오류 0/기존 warning 33), build, diff check Pass. 상세 증거와 통합 순서는 docs/results/MAIL-CONFIRM.md 및 MAIL-CONFIRM-claude-handoff.md. 원격 migration/배포 없음.
