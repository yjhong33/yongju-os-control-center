# UX-06 — Gmail 최신화·프로젝트 관리·홈/캘린더 통합

## 작업 기준과 출처

- 기준: `origin/codex/mobile-deploy` `81d9e93d9c5bb4bd99b922ea334111940639751c`
- 작업: `codex/ux-06-gmail-projects-home-calendar` / `.sites-runtime/ux-06-gmail-projects-home-calendar`
- Claude UI: `origin/claude/UX-07-design-review` `58e1733b163034cfdfcbb4b7324e51f1438f1736`. 그 조상에 UX-05 `2ec236c`, UX-06 `8952f2b`와 UX-07이 포함됨을 확인했다. Claude worktree는 수정하지 않았다.
- 변경 경계: 기존 Worker `yongju-os-private-trial`, 기존 D1만 사용한다. Gmail scope는 `gmail.readonly`; 메일 변경·새 예약 수집·외부 Calendar/Notion 쓰기는 없다.

## 구현과 검증 결과

- 앱이 열린 동안 선택된 Gmail label을 진입·복귀 및 visible 5분 간격으로 새 메일 확인한다. 서버는 연결 generation별 D1 lease와 5분 제한으로 탭·기기 중복을 막는다. 숨겨진 탭은 반복 요청을 멈춘다. 최근 메일 확인과 이전 페이지 보충은 별도 경로·커서이며 각 호출은 라벨당 최대 20건이다. `lastAttemptAt`·`lastSuccessAt`·오류/backoff를 분리한다. 앱이 닫힌 동안 수집하는 Cron은 없다.
- Study와 사용자가 선택한 Daily가 같은 Lam 학습 프로젝트에 연결되면 공통 Gmail message ID는 수업·자료 한 건만 생성하고 두 label의 출처 관계는 보존한다. 정상 빈 label 응답에서 Gmail이 `messages` 배열을 생략하는 경우도 빈 페이지 완료로 처리한다.
- 프로젝트 API의 기존 CAS를 사용해 이름 변경 및 `archived_at` 복구 가능 보관 UI를 연결했다. 보관 시 Gmail binding은 비활성화되며 메모·자료·학습·Notion/Calendar 관계는 삭제되지 않는다. 오래된 쓰기는 거절된다. 보관 대상 두 ID는 배포 후 현재 로그인 소유자 데이터와 ID를 대조한 다음에만 처리한다.
- 홈의 ‘이번 주 도착’은 Asia/Seoul 월요일 경계와 Gmail 원본 수신 시각/직접 기록 생성 시각을 사용한다. 오래된 메일의 뒤늦은 수집 시각을 도착 시각으로 쓰지 않는다. 캘린더는 Google 기본 보기를 유지하고 Lam 항목은 수업일로 연결한다.
- Claude UX-05/06/07의 화면 변경을 통합했다. 합성 계정에서 프로젝트 목록·상세·Lam 날짜/콘텐츠 보기·검색 후 뒤로가기·테마·Gmail 연결/오류/빈 label·요청 후보 흐름을 확인했다.
- 관련 브라우저 검증: `ux02-projects-settings.browser.mjs`, `ux05-gmail-flows.browser.mjs`, `ux06-home-header-density.browser.mjs`; 폭 390/834/1440 및 라이트/다크 포함. 전체 `tests/*.test.mjs`, lint, typecheck, 문서 검증, build, `git diff --check` 통과.

## D1 변경

- Append-only `0021_ux_06_gmail_refresh_leases.sql`은 Gmail label 출처 관계와 최근 갱신 lease/control만 추가한다.
- 적용 전 private export: 353,347 bytes, SHA-256 `4505d36bc050905c587240fab162fcaf01ecda925a6ed6457cf38a56cfdf9da2`; export와 격리 복원본은 Git 바깥의 권한 제한 임시 디렉터리에 있다.
- 격리 복원에서 integrity 및 FK 검사를 통과했고, 0020→0021 첫 적용과 재실행 후 기존 데이터/관계가 유지됨을 확인했다. 승인된 시험 D1에는 0021을 적용했으며, 배포 사전검사에서 실제 migration 이력 22개와 pending 0을 확인했다. 기존 DB 행 본문은 조회하지 않았다.

## 실제 Gmail 연결 및 대상 프로젝트 처리

- 로컬 합성 Gmail 테스트는 실제 Gmail 증거가 아니다. 배포 후 현재 인증 세션에서 기존 Gmail 연결 상태와 사용자가 선택한 실제 Study/Daily label 및 Lam 프로젝트를 확인한다. Daily 대상과 프로젝트가 이미 정확히 연결돼 있으면 재저장하지 않는다. 아직 연결되지 않았다면 UI에서 실제 `Daily` label을 직접 선택해 `Lam 온보딩`의 `Lam 학습`으로 저장한다. 다른 label을 추가하지 않는다.
- 최신 20개 이하의 제한된 첫 확인 후 Day 범위·누적 자료 수·남은 과거 페이지 여부를 API 상태로 확인한다. 과거 페이지는 다음 요청에서 한 번씩 이어받는다. 본문은 보고서·로그에 복사하지 않는다.
- 요청 승인된 정확한 두 project ID는 실제 owner-scoped 기록과 일치할 때만 UI의 ‘프로젝트 보관’으로 처리하고 보관 전후 project ID, archivedAt, 기존 관계 보존을 확인한다. 다른 ID가 반환되면 보관하지 않고 이 결과를 부분 완료로 남긴다.

## 배포 결과

- 배포 대상: `codex/mobile-deploy`가 배포하는 동일 private Worker. 운영 Sites, 5191/5218, 다른 Worker/D1은 변경하지 않는다.
- GitHub Actions 실행·Worker version·실제 Gmail label/Day 범위·승인된 project soft archive 결과는 배포 후 여기에 보충한다. 로컬/합성 테스트는 실제 Gmail 수집 완료로 간주하지 않는다.
