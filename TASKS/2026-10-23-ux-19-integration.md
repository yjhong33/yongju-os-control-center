# TASK — UX-19 最終 UI/backend 통합

## 상태
- 상태: Completed — Codex 2026-10-23 로컬 통합·검증·배포 준비 완료. 원격 적용·배포는 별도 승인/인증 대기. 구현 전 내부 Ready/설계 검토 Pass를 기록했다.
- 독립 브랜치/worktree: codex/ux-19-integration, .sites-runtime/ux-19-integration.

## 목표·근거
사용자 UX-19 최종 인계 확인·중복 없는 backend 통합·전체 검증·승인된 운영 범위 확인 요청. Claude dab2ea6의 Done TASK/최종 결과/커밋된 화면 증거와 clean worktree를 직접 확인. backend 7dbca7c/e58e14e의 stable patch-id 동일 및 backend file diff 없음. cf62f0e는 미포함이므로 문서만 a243b1d로 통합. 원본 worktree 보존.

## 범위·흐름·계약
Confirm·전체 집계·카드 간격·YH 시작/manifest를 기존 docs/contracts/mail-confirmation.md에 맞춰 검토한다. 발견된 통합 결함과 테스트 환경 문제만 최소 수정. backend/data 기존 원장/권한 유지. 확인 상태는 업무 승인/외부 발송/Gmail read와 무관.

## 설계 검토
Pass — source/user/message 식별·additive 0025·first timestamp·archive/read 분리 확인. 100행 뒤 확인과 첫 페이지 서버 집계 갱신의 시점 차이를 검사해 UI가 서버 집계를 중복 차감하지 않도록 한다. UX-06 기존 실패를 재현·원인 판별하며 단언을 삭제하거나 skip으로 숨기지 않는다. 기존 0024 승인을 0025로 확대하지 않는다.

## 승인·중단
기존 비공개 trial Worker yongju-os-private-trial, DB e04c7fec-66e9-439c-8c06-4ffd786b3bf1. docs/MOBILE_DEPLOY.md의 코드 배포 승인만 확인, 새 0025 승인은 기존 인계에서 명시 미승인. 원격 migration/배포는 승인 범위가 확인되지 않으면 준비/정확한 패킷만 작성. 원문 변경·삭제·공개 확대·권한·비용·메일 발송·AI 없음.

## 오류·복구
보관/확인 원장 보존. 로컬 합성 D1/브라우저만 자동 쓰기. 실패는 코드/사용자 상태를 유지하고 수동 재시도; 무한 재시도 없음. rollback은 이전 Worker 코드만, 확인 컬럼/행 보존.

## 필수 검증·완료조건
- [x] 최종 integration validate:project, tsc, lint, build, node --test tests/*.test.mjs.
- [x] built Worker UX19 browser 및 UX06 차단 해소 검증. UI/source 변경 영향에 해당하는 기존 browser suite 재검사; 같은 소스의 유효 Claude 증거 재사용.
- [x] 최종 branch/commit·계약·실제 검증 범위·승인 패킷·배포 준비를 CODEX_RESULT_TEMPLATE 형식 docs/results/UX-19-integration.md에 기록.

## 인계
Claude 원본과 다른 대화에 메시지 없이 공유 저장소 문서·커밋으로 인계. main 병합 없음. 실기기 OS splash는 에뮬레이터 성공과 구분.
