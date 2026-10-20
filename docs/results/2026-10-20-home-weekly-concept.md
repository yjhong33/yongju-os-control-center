# HOME-WEEKLY-01 결과

- 상태: 구현·로컬 검증 완료, 실제 사이트 배포 미실행.
- 홈의 기존 주간 컨셉 진입 카드를 현재 주의 저장된 제목/본문이 보이는 카드로 교체했다. 첫 화면 날짜 아래 위치 유지.
- 기존 인증된 GET /api/weekly-concepts?weekStart= API 재사용. KST 월요일 시작 주 선택, 지난 주 기록으로 자동 대체하지 않음.
- 본문 줄바꿈·전체 내용·긴 문자열 줄바꿈 유지, HTML은 텍스트로 표시. 작성/수정 링크는 해당 주 편집 화면으로 연결.
- 로딩/기록 없음/실패를 구분하고 실패 시 재시도 제공. 다른 홈 데이터 로딩을 추가로 막지 않음.
- 인증, DB, migration, 외부 연동 변경 없음. 이전 UI 정리 및 캘린더 자동 동기화 커밋 위에서 작업.

## 검증

- pnpm validate:project: Pass (13 files).
- pnpm build: Pass.
- project-weekly-integration: 6/6 Pass.
- oidc-worker: 1/1 Pass.
- tests/home-weekly-concept.browser.mjs: 실제 빌드 Worker·합성 owner·새 격리 D1에서 지난 주만 있을 때 빈 상태 → 이번 주 저장 → 홈 제목/본문 표시 → 수정/재조회 확인. 390/1440 가로 넘침 없음, 줄바꿈/긴 본문/HTML escaping 확인, 조회 실패와 재시도 복구 확인. 실제 Google/운영 DB 호출 없음.
- git diff --check: Pass.

PC에서 이 변경 커밋을 기존 배포 소스에 cherry-pick하고 빌드/기존 배포 절차를 수행해야 실제 사이트에 반영된다. 앞선 UI 정리/자동 동기화가 미적용이면 먼저 해당 커밋을 순서대로 적용한다. 전체 원격 브랜치로 reset하거나 기존 운영 설정을 덮어쓰지 않는다.
