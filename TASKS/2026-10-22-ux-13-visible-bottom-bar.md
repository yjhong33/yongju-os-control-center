# TASK — UX-13 visible mobile navigation and LAM title

## 상태
- 상태: Review — 구현 및 로컬 검증 통과, 배포/실기기 확인은 결과 문서 참조
- 담당: Codex
- 사용자 승인: 2026-10-22 실제 Android 스크린샷의 하단 바 잘림 수정 및 LAM Onboarding 표기 수정.

## 범위와 설계 검토
- 기존 UX-12 성공은 실제 사용자 재현을 해소하지 못함. 홈 스크린샷에서는 라벨이 보이는 화면 아래로 잘림.
- visual viewport와 layout viewport가 다른 경우 실제 바 경계를 측정해 필요한 만큼만 보정. 원인 확정이나 실기기 성공을 가정하지 않음.
- pinch zoom/키보드 동작은 보존. viewport 변화·스크롤·복귀 시 갱신, cleanup.
- 정확히 Lam Onboarding인 프로젝트 제목만 표시 정규화. DB/원문/사용자 확장 제목 보존.
- 내부 설계 검토: Pass. 기존 권한·인증·데이터 계약 변경 없음.

## 완료조건과 검사
- 축소된 visual viewport에서 바 전체와 라벨이 보이는 경계 안에 위치. 스크롤/viewport 복원 시 정상 복귀.
- 프로젝트 목록/상세에 LAM Onboarding 표시. 원본 저장값 불변.
- node --test tests/ux13-visible-navigation.test.mjs, UX-13 browser check, pnpm validate:project, pnpm exec tsc --noEmit, pnpm build.
- 실제 사용자 기기 확인은 별도로 기록. 동일 승인 비공개 Worker만 배포 가능.
