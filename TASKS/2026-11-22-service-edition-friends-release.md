# TASK — 지인 배포판: Google 로그인·사용자 설정·계정 삭제·설치형 앱

## 상태

- 상태: Implemented (코드·테스트·로컬 검증 완료, 배포 전)
- 담당: Claude Code (사용자 지시로 backend 포함 — D-020)
- 목표 완료일: 2026-12-13 (Play 내부 테스트 배포)
- 관련: 배포 체크리스트 Step 1–3의 코드 항목

## 1. 목표

지인이 Play 스토어(내부 테스트)에서 앱을 설치해 Google로 로그인하고, 현재 기능을 자기 시간대와 자기 데이터로 쓸 수 있게 한다. 용주의 개인용 배포는 바뀌지 않는다.

## 2. 배경과 현재 상태

- 기존: 모든 테이블이 `user_id`로 분리되어 있었으나 로그인은 ChatGPT Sites 헤더, 배포는 owner-only Sites, 시간대는 `Asia/Seoul` 고정, 개인 전용 문구·메뉴가 하드코딩.
- 이번 변경: `APP_EDITION` 기반 에디션 분리와 service 전용 기능 추가. 실제 Google·Cloudflare·Play 계정 연결과 배포는 사용자 작업으로 남는다.

## 3. 입력 자료와 기준 문서

- 배포 계획: 지인 배포판 3주 계획(2026-11-22 대화), `docs/deploy/service-edition.md`
- 계약: `docs/contracts/service-accounts.md`

## 4. 사용자 흐름

1. 지인이 앱을 열면 `/login` → Google로 계속하기
2. 첫 로그인이면 `/welcome`에서 이름·시간대 확인 → 홈
3. 홈·나의 삶·학습일지·검색을 자기 데이터로 사용
4. 설정에서 이름·시간대 변경, 로그아웃, 계정 삭제

## 5. 기능 요구사항

- MUST: personal 에디션 동작·화면 불변 (확인함)
- MUST: service 에디션에서 Google 로그인, 세션, 로그아웃
- MUST: 사용자별 시간대로 "오늘"과 날짜 표시
- MUST: 앱 안에서 계정과 모든 기록 삭제
- MUST: 다른 사용자 데이터 비노출
- SHOULD: 허용 Gmail 목록, PWA 설치·오프라인 안내, assetlinks.json

## 6. 데이터 모델과 상태 변화

- 추가 전용 migration `0005_service_accounts`: `auth_users`, `auth_sessions`, `user_settings`
- 기존 테이블 변경 없음. personal 배포에서 0005가 적용되지 않아도 기본값으로 동작

## 7. API·도구·외부 연결

- Google OAuth 2.0 / OpenID Connect (토큰 엔드포인트만 서버에서 호출)
- 생성형 AI API 호출 없음 (D-016 유지)

## 8. 인증·권한·기밀·승인 경계

- `GOOGLE_CLIENT_SECRET`은 `wrangler secret put`으로만 설정, 코드·문서에 없음
- 세션 토큰은 SHA-256 해시만 저장, 쿠키 `__Host-` + HttpOnly + Secure + SameSite=Lax
- 사용자 승인 필요: Cloudflare 계정·D1 생성, Google Cloud 프로젝트, Play 개발자 등록($25), 실제 배포

## 9. 오류·빈 상태·중복 실행·재시도

- 로그인 실패 7종 코드를 `/login`에 문장으로 표시
- 계정 삭제는 D1 batch로 전부 성공하거나 전부 취소
- 설정 저장 실패 시 입력값 유지, 자동 재시도 없음

## 10. 구현 순서

1. 스키마·migration → 2. 에디션 설정·시간대 도우미 → 3. OAuth·세션·설정·삭제 모듈 → 4. 인증 교체 → 5. 화면 → 6. PWA·assetlinks → 7. 배포 도우미 → 8. 테스트·로컬 검증

## 11. 테스트 시나리오

- `pnpm test:service` 14개, 전체 118개 통과
- 로컬 service 빌드 + wrangler dev + Playwright: 로그인 리디렉션, 콜백 오류, 첫 설정, 메모 저장·새로고침, 사용자 격리, 작업실 차단, 계정 삭제, 로그아웃
- 로컬 personal 빌드(0000–0004만 적용한 DB): 기존 화면·메뉴 유지, 설정 탭·manifest 없음, 계정 삭제 404, 메모 저장 정상

## 12. 완료조건

- [x] service 에디션 화면과 API 구현
- [x] personal 에디션 회귀 없음
- [x] `pnpm validate:project`, `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm service:build` 통과, 신규 타입 오류 0
- [ ] 실제 Google OAuth 로그인 1회 (사용자 Google Cloud 설정 후)
- [ ] 본인 Cloudflare 배포와 원격 D1 migration (`pnpm service:setup`)
- [ ] 지인 1명이 홈 화면에 설치해 로그인·저장 확인
- [ ] (선택) Android 앱 빌드와 Play 내부 테스트 설치

## 13. 범위 밖 항목

- 2026-11-23 재검토: 몇 명 규모에서는 Play 스토어 없이 웹앱 설치(PWA)로 충분하다고 판단해 Play 경로를 선택 사항으로 내렸다. 앱 안 설치 안내, `pnpm service:setup` 한 번 배포, 비밀값 기반 설정, `/api/health`를 추가했다.

- Play 정식 출시, iOS TestFlight, Calendar·Gmail·Notion 연동, 결제, 재설계 IMPL-01~05, 기존 개인 기록 이전

## 14. 결과 보고 형식

PR 본문에 사용자 변화, 검증 증거, 남은 사용자 작업을 적는다.

## 15. 중단·에스컬레이션 조건

- Google 정책상 기본 scope에도 검증이 요구되는 경우
- Vinext 빌드가 사용자 Cloudflare 계정에서 배포되지 않는 경우

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: 사용자 직접 지시로 구현 후 검토 요청 (Codex 검토 권장: 인증·스키마)
- 알려진 문제: vinext 링크 미리 불러오기 콘솔 오류(`RSC prefetch setup error`)가 모든 페이지에서 발생. 기존 페이지에서도 동일하며 이동은 정상.
