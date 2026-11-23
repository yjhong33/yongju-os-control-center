# TASK — 지인용 Worker (friends edition)

## 상태

- 상태: Implemented (로컬 검증 완료)
- 담당: Claude Code (사용자 지시로 인증·배포 포함 — D-018)
- 관련: `docs/FRIENDS_DEPLOY.md`

## 1. 목표

초대한 지인 몇 명이 Google로 로그인해 자기 데이터로 홈·프로젝트·30일 실험·주간 테마를 쓰고, 소유자 개인 데이터나 연동은 보이지 않게 한다.

## 5. 기능 요구사항

- MUST: `OIDC_ALLOWED_EMAILS`가 없으면 운영 동작 불변 (테스트)
- MUST: 초대 계정만 로그인, 목록에서 빼면 기존 세션 즉시 무효 (테스트)
- MUST: 계정 간 데이터 분리 (테스트)
- MUST: 친구 빌드 번들에 소유자 문자열 없음 (`scripts/friends-bundle-check.mjs`)
- MUST: 운영 Worker·D1·자동 배포 브랜치 미변경

## 11. 테스트

- `node --test tests/*.test.mjs` 717/717 (신규 `tests/oidc-shared-access.test.mjs` 2개)
- `pnpm validate:project`, `tsc --noEmit` 0 errors, lint 기존 4 errors 동일
- 친구 빌드 + 가짜 Google 로그인으로 화면 순회: 탭 3개, 소유자 이름·문구 없음, 30일 실험 시작 정상, 페이지 오류 0

## 12. 완료조건

- [x] 코드·테스트·번들 검사
- [ ] Worker `curlio`, D1 `curlio-friends` 배포
- [ ] 사용자: Google 리디렉션 URI 추가, 비밀값 입력, 친구 목록
- [ ] 실제 Google 로그인 1회와 친구 1명 설치 확인

## 13. 범위 밖

- 계정 삭제 화면, 앱 스토어 배포(홈 화면 설치로 대체)

## 변경 이력

- 2026-11-23: 초대 링크 가입(`OIDC_INVITE_CODE`, `/join`, `friends_members`), Gmail 연결 재개, 사용자 디자인 기반 온보딩 `/onboarding`(docs/onboarding, Account 단계는 로그인 선행으로 생략·진행 3칸, 연결 버튼 아래 Google 경고 안내). 테스트: 초대·차단·초대 중단, 온보딩 프로필 저장·재방문 생략·계정 분리, 375/430px 화면 순회.
- 2026-11-23: 사용자 결정으로 친구별 Google Calendar 연결을 켬(Calendar 탭·Today·설정·빠른 추가). `TRIAL_EXTERNAL_MODE=read_only`, `GOOGLE_CALENDAR_REDIRECT_URI`는 배포 설정에 포함, 클라이언트 값과 `CALENDAR_TOKEN_KEY`는 비밀값.
