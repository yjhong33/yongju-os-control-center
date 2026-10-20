# CALENDAR-AUTO-01 결과

- 상태: 구현·로컬 검증 완료, 운영 배포 미실행.
- 전용 브랜치: codex/calendar-foreground-sync (모바일 문구 정리 커밋 위).
- 로그인한 앱 화면 진입 시 기존 Calendar status 확인 후 연결된 계정만 즉시 sync. 화면이 보이는 동안 5분 간격. 숨김 중 타이머 정지, 복귀 시 간격이 지났으면 1회 재확인.
- 동일 탭의 페이지 이동은 마지막 시도 시각/진행 중 요청을 공유해 중복 요청 억제. 탭 간 공유는 하지 않음. 브라우저 종료 중 예약 작업 없음.
- 기존 인증·Calendar scope·읽기 sync API 사용. 새 외부 일정 생성/수정·권한 확대·운영 DB 변경 없음. 범위는 기존 수동 동기화와 같은 KST 오늘-7일 ~ +60일.
- 성공 후 Calendar 전용 갱신 이벤트로 홈·캘린더·설정 재조회. 실패 시 저장된 조회 사본과 실제 마지막 성공 시각 유지, 즉시 반복 재시도 없음. 연결 미완료·Calendar 인증 만료 시 sync 안 함.

## 검증

- pnpm validate:project: Pass (13 files).
- pnpm build: Pass.
- calendar-auto-sync / personal-integrations / integration-adapters: 36/36 Pass, fail/skip 0.
- oidc-worker: 1/1 Pass.
- 새 주기 테스트: 첫 조회, 5분 경계, KST 날짜 전환, 숨김/복귀, 페이지 이동, 미연결·인증 실패, 중복 요청·실패 시 갱신 억제.
- 빌드된 앱의 모바일 Chromium + 합성 OIDC + 모의 Calendar API: 최초 sync와 가상 5분 후 바뀐 일정 제목이 홈에 표시되는 것 확인. 실제 Google 호출 없음.
- 별도 격리 D1/시스템 Chromium 1440/390 × 4페이지 확인 (8 screenshots).
- git diff --check: Pass.

## PC 반영

이 브랜치는 이전 UI 정리 커밋 8bb48eb을 포함한다. 이전 UI 커밋을 PC에 이미 적용했다면 이번 자동 동기화 커밋 하나만 가져온다. 원격 브랜치 전체로 PC 소스를 reset하지 않는다. 기존 미커밋 변경과 배포 설정을 보존한다.

기존 PC에서 fetch 후 전용 적용 브랜치에 UI 정리(미적용 시)와 자동 동기화 커밋을 순서대로 cherry-pick하고 위 검사 및 기존 배포 명령을 실행한다. DB migration과 secret 변경은 필요 없다. 실제 Google OAuth 연결·Google 일정의 변경 반영은 배포 후 본인 계정에서 확인해야 한다.
