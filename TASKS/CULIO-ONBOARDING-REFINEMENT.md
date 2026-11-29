# CULIO-ONBOARDING-REFINEMENT

- 상태: Completed (로컬 구현·검증; 운영 배포 제외)
- 사용자 요청: 2026-11-29. 첫 진입 선택지를 줄이고 작은 텍스트 둘러보기 링크로 바꾼다. 기존 앱의 실제 누적 기록 인사이트/그래프를 재사용한 목업을 먼저 보여주고 같은 방향으로 구현한다.
- 기준: codex/culio-value-first-onboarding de28eeb. 기존 local guest/분리 demo/보호된 account import 보존.
- 범위: 친구용 welcome의 단일 primary, 작은 preview/login; guest/demo의 실제 인사이트 그래프 재사용, 기존 팔레트와 동작 줄이기 준수. 예시/실제 모두 로컬 source로 계산하며 원격 호출 없음. 기존 account 화면 동작/수치 보존.
- 설계 검토: Pass. data-fetch wrapper와 기존 panels 분리, 로컬 adapter만 추가. 기존 항목/기간/계정 경계 유지. 원본 데이터/설정 삭제 없음.
- 검증: local/account 계산 동등성, 미기록·요일·사용자 경계 회귀, guest/demo 네트워크0·readonly, welcome 링크/로그인 유지; types/lint/docs/full Node/build, 실제 390px Light/Dark 및 작은 화면 캡처.
- 금지: 운영 배포/실제 데이터 이전/원격 DB/새 자원·요금·권한/main 및 배포 branch push.

- 결과: docs/results/CULIO-ONBOARDING-REFINEMENT.md. 전체816/816, types/lint/build/docs, 기존 account/guest 브라우저 및13화면×2테마 간격/디자인 통과.
