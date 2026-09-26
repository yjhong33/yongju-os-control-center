# YONGJU OS 개발 규칙

## 새 세션 시작 순서

1. `PRODUCT.md`, `ARCHITECTURE.md`, `PROJECT_STATE.md`, `DECISIONS.md`, `RUNBOOK.md`를 읽는다.
2. 배정된 `TASKS` 문서를 읽고 상태, 범위, 완료조건, 승인 경계를 확인한다.
3. TASK가 Ready가 아니면 구현하지 않고 설계 검토로 되돌린다.
4. Ready TASK의 범위만 독립 브랜치에서 구현한다.
5. `pnpm validate:project`와 TASK에 지정된 테스트, `pnpm build`를 실행한다.
6. `CODEX_RESULT_TEMPLATE.md` 형식으로 결과를 반환하고 상태·증거를 갱신한다.

## 프로젝트 한 줄

YONGJU OS Control Center는 사용자가 명령·프로젝트·검색·승인·실행 이력을 한 비공개 사이트에서 통제하는 개인용 실행 운영체제다.

## 현재 단계와 첫 작업

- 현재 단계: Phase 0 문서·품질 체계 완료, GitHub/Codex 실제 연결 전
- 첫 Ready 작업: `TASKS/READY-001-codex-roundtrip-status-card.md`
- 실제 연결 전까지 GitHub, Codex Cloud, Notion을 연결됨으로 표시하지 않는다.

## 금지

- 승인 없는 메일 발송, 외부 공유, 결제, 계약, 제출
- 비밀값을 코드·문서·클라이언트에 저장
- 사용자 데이터 삭제 또는 공개 범위 확대
- 기존 기능과 사용자 변경을 근거 없이 재작성
- 테스트 실패 상태를 완료로 보고

## 기본 판단

가역적이고 내부적이며 비용 없는 선택은 합리적인 기본값으로 실행한다. 외부 영향, 민감 권한, 비용, 삭제와 비가역적 변경만 PMO에 인계한다.

## 변경과 검토

- 브랜치·커밋·PR·병합은 `DEVELOPMENT_POLICY.md`를 따른다.
- 설계 검토는 `DESIGN_REVIEW_CHECKLIST.md`, 품질 차단은 `QUALITY_GATES.md`를 따른다.
- PR 검토자는 요구사항 충족과 승인 경계를 우선 확인하고, 테스트 실패나 불명확한 외부 영향이 있으면 병합하지 않는다.
