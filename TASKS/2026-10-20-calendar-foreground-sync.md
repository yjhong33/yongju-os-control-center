# CALENDAR-AUTO-01 화면 활성 중 5분 자동 동기화

- Status: Ready
- 승인: 로그인 시작부터 화면을 보는 동안 5분 간격으로 변경사항을 자동 반영하라는 사용자 요청.
- 설계 검토: Pass. 기존 인증된 sync API 재사용, Google 읽기만 수행. 첫 화면 즉시/5분 간격, 숨김 중 정지, 복귀 시 지연된 1회 조회. 페이지 이동 시 중복 조회 억제. 실패 시 저장본 유지.
- 범위: 공통 앱 화면의 자동 동기화, 홈/캘린더/설정 갱신. 기본 범위 과거 7일~미래 60일. 권한 확대·백그라운드 예약·운영 DB·배포 제외.
- 검증: pnpm validate:project; pnpm build; node --test tests/calendar-auto-sync.test.mjs tests/personal-integrations.test.mjs tests/integration-adapters.test.mjs; 인증 Worker 테스트; 1440/390 화면.
