# 계약 · 지인 배포판 계정 (Google 로그인, 사용자 설정, 계정 삭제)

**상태:** 구현됨 (Claude Code, 사용자 요청에 따른 교차 영역 변경 — D-020). Codex 검토 대상.
**적용 범위:** `APP_EDITION=service`일 때만 활성. personal 에디션은 기존 ChatGPT Sites 인증을 그대로 쓴다.

## 데이터 (migration `0005_service_accounts`, 추가 전용)

| 테이블 | 키 | 내용 |
|---|---|---|
| `auth_users` | `id` (`usr_<uuid>`), unique(`provider`, `provider_subject`) | Google `sub`, 이메일, 이름, 생성·마지막 로그인 시각 |
| `auth_sessions` | `token_hash` (SHA-256 hex) | `user_id`, 만료 30일. 원본 토큰은 쿠키에만 존재 |
| `user_settings` | `user_id` | 표시 이름, IANA 시간대, 첫 설정 완료 시각(최초 1회만 기록) |

## 인증 흐름

| 경로 | 메서드 | 동작 |
|---|---|---|
| `/api/auth/google/start?return_to=` | GET | state·PKCE verifier를 `__Host-yos_oauth` 쿠키(10분)에 담고 Google 동의 화면으로 302. scope `openid email profile` |
| `/api/auth/google/callback` | GET | state 비교 → code 교환(client secret + verifier) → ID 토큰의 iss·aud·exp·email_verified 검증 → `ALLOWED_EMAILS` 확인 → 사용자 upsert → 세션 생성 → `__Host-yos_session` 쿠키(HttpOnly, Secure, SameSite=Lax, 30일) → `return_to`로 302 |
| `/api/auth/logout` | POST | 세션 행 삭제, 쿠키 만료, `/login?signed_out=1`로 303 |

실패 시 `/login?error=<code>`: `not_configured`, `cancelled`, `expired`, `google_failed`, `email_unverified`, `not_invited`, `storage_unavailable`. `return_to`는 앱 내부 상대 경로만 허용한다.

## API

공통: `getCurrentUser()` 인증(없으면 401), 오류 본문 `{ error, fields? }`.

- `PUT /api/settings` `{ displayName (1–40자), timeZone (IANA), completeOnboarding? }` → 200 `{ settings }` / 422 `{ fields }` / 503
- `DELETE /api/account` `{ confirmation: "삭제" }` → service만. 200(세션 쿠키 만료) / 404(personal) / 422(확인 문구 불일치) / 503(삭제 실패 시 아무것도 지우지 않음 — D1 batch)
  - 삭제 대상: `lib/account/account-deletion.mjs`의 `USER_SCOPED_TABLES` 전부 + `auth_users`. `user_id` 열이 있는 테이블이 이 목록에서 빠지면 테스트가 실패한다.
- `/api/ai-requests*` → service 에디션에서 404.
- `GET /api/health` (공개, 캐시 없음) → `{ edition, database: ok|missing_tables|unavailable, googleSignIn, inviteList, androidAppLinks }`. 값은 노출하지 않고 설정 여부만 boolean으로 알린다.

## 설정값 위치

`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS`, `ANDROID_*`는 Worker 비밀값으로만 넣는다(빌드 산출물에 포함하지 않음, 재배포 없이 변경). 빌드 변수는 `APP_EDITION`, `APP_NAME`, `APP_BASE_URL`, `SUPPORT_EMAIL`뿐이다.

## 화면

- `/login` (공개): Google로 계속하기, 오류·로그아웃·삭제 완료 안내
- `/welcome`: 첫 로그인 시 이름·시간대 (기기 시간대 제안)
- `/settings`: 프로필, 앱으로 설치, 계정(이메일, 로그아웃), 계정 삭제(“삭제” 입력 확인)
- 홈: 설치 안내 배너(설치 전 기기에서만, 닫으면 이 브라우저에서 다시 안 보임)
- `/privacy` (공개): 수집 항목, 보관 위치, 삭제 방법
- `/manifest.webmanifest`, `/sw.js`, `/offline.html`, `/.well-known/assetlinks.json`

## 테스트

`pnpm test:service` (14개): 에디션 기본값, 허용 목록, 시간대 계산, PKCE(RFC 7636 예시값), 리디렉션 경로 제한, ID 토큰 검증, 토큰 교환 실패 처리, 쿠키 속성, 세션 해시·만료·삭제, 설정 저장, 계정 삭제 범위와 사용자 격리, manifest·assetlinks.
