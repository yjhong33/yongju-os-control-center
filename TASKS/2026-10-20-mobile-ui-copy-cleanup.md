# MOBILE-UI-01 모바일 화면 문구 정리

- Status: Ready
- 승인: 사용자 스크린샷 기반 요청 — 상단 안내와 테스트 자료 노출 정리, 나의 삶 표현 제거.
- 설계 검토: Pass. 안내와 테스트 자료 진입점은 설정 안으로 이동하고 데이터·인증은 유지한다.
- 범위: 공통 화면, 설정, 프로젝트 관련 표시 문구. 운영 DB 삭제·배포·외부 쓰기는 제외.
- 완료조건: 상단 안내와 공통 테스트 메뉴 제거, 설정에서 안내/테스트 자료 접근 유지, 프로젝트 명칭 통일, build 및 관련 검사와 1440/390 확인.
- 검증: pnpm validate:project; pnpm build; node --import ./scripts/sites-env.mjs --test tests/record-provenance.test.mjs tests/oidc-worker.test.mjs; node .sites-runtime/cloud-ui-check.mjs; git diff --check.
- 잔여: 사진 속 출처 미확인 합성 테스트 기록은 운영 DB 접근 없이 삭제/재분류하지 않음.
