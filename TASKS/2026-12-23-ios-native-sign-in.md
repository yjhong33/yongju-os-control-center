# TASK — iPhone 앱 로그인 전달 (Google) · 위젯 직접 저장

## 상태

- 상태: 1단계 구현·배포됨 (2026-12-23, 소유자 지시 "네가 직접 구현해줘", "배포"). 소스 d87600d → 개인 run 51397128921, 친구 run 51397132339, UI audit 51397128941/51397132336 모두 성공. 실제 iPhone 확인 전. 2단계 미착수.
- 담당: Claude (1단계). 2단계는 소유자 승인 후.
- 관련: `apps/ios-shell/`, `app/components/v2/native/widget-bridge.ts`

## 1. 목표

iPhone 앱(Capacitor 셸, 개인 Worker를 WebView로 띄움) 안에서 Google 로그인을 마치고, 기존과 같은 세션 쿠키로 앱을 쓸 수 있게 한다.

## 2. 배경과 현재 상태

- 확인: 개인판 로그인은 Google OIDC뿐이다(`lib/oidc/auth.mjs`, Kakao는 초대/공개가입 판에서만).
- 확인: Google은 내장 WebView(WKWebView)의 OAuth 요청을 `disallowed_useragent`로 거부한다. 앱 셸은 로그인 화면에서 진행할 수 없다.
- 확인: 앱 셸, 위젯, 웹↔위젯 연결은 준비됨(Claude, `claude/ios-app-widget-*` 브랜치). 위젯은 쿠키·토큰 없이 App Group만 쓰고, 위젯 탭은 앱이 열릴 때 웹 페이지가 본인 세션으로 저장한다.
- 하지 않은 것: 서버 라우트, 세션 형식, 쿠키 속성, D1 스키마 변경 없음.

## 3. 제안 계약 (1단계: 로그인 전달)

시스템 브라우저 문맥(ASWebAuthenticationSession)에서 기존 Google 흐름을 그대로 돌리고, 일회용 코드로 WebView에 세션을 넘긴다. PKCE처럼 앱이 만든 검증값에 묶어서 다른 앱이 코드를 가로채도 쓸 수 없게 한다.

1. 앱: `verifier`(32바이트 랜덤) 생성, `challenge = base64url(SHA256(verifier))`.
2. 앱 → ASWebAuthenticationSession: `GET /auth/native/start?challenge=<challenge>`
   - 서버: 기존 `/auth/google/login`과 같은 flow를 만들되 seal된 flow에 `{native:true, challenge}`를 추가.
3. Google 콜백(`/auth/google/callback`) 성공 + flow.native:
   - 세션 쿠키 대신 일회용 `code`(32바이트 랜덤) 발급. 저장: `{codeHash, sub, challenge, exp: now+60s, used:false}` (D1 새 테이블 또는 seal된 값 + 사용 기록; 스키마 필요 시 별도 승인).
   - `302 thirtydays://auth?code=<code>` (스킴 고정, 다른 값 불가).
4. 앱: 코드를 받아 WebView에서 `POST /auth/native/exchange` `{code, verifier}` (same-origin, JSON).
   - 서버: `codeHash` 조회 → 미사용·미만료·`SHA256(verifier)==challenge` 확인 → used 처리 → **기존과 같은** 세션 쿠키 발급(`HttpOnly; Secure; SameSite=Lax`) → `{ok:true}`.
   - 실패는 모두 같은 `400 {error:{code:"native_sign_in_failed"}}`.
5. 앱: 성공 시 WebView를 `/`로 이동.

보안 기준: 코드 1회용·60초, verifier 바인딩, 리다이렉트 스킴 allowlist, 소유자 이메일 검사 등 기존 OIDC 검증은 그대로. 가능하면 커스텀 스킴 대신 Universal Link(`/.well-known/apple-app-site-association`)로 교체.

구현 메모: 코드는 D1/KV 없이 봉인 값으로 처리(단일 사용 대신 60초 + verifier 바인딩). 서버: `lib/oidc/auth.mjs`, 테스트 `tests/oidc-native.test.mjs`, 계약 `docs/contracts/ux-09-mobile-backend.md`. 앱: `apps/ios-shell/ios/App/App/NativeAuthPlugin.swift`가 `/auth/login`·`accounts.google.com` 이동을 가로채 시트를 열고, 교환 응답의 쿠키를 WKWebView 쿠키 저장소에 넣는다.

## 4. 제안 계약 (2단계, 선택: 위젯이 바로 저장)

지금은 위젯 탭이 앱을 열 때 저장된다. 앱을 열지 않아도 저장하려면:

- `POST /api/native/device-token` (세션 필요) → 범위가 좁은 기기 토큰(읽기: `GET /api/life/30days/today`, 쓰기: `PUT /api/life/30days/items/:id/checks/:date`만), 설정에서 폐기 가능, 90일 만료.
- 앱이 iOS Keychain 공유 그룹에 저장, 위젯 App Intent가 `Authorization: Bearer`로 사용.
- 비밀 저장·인증 범위 변경이므로 사용자 승인 후 진행.

## 5. 완료 기준

- 실제 iPhone 앱에서 Google 로그인 → Home 표시 → 체크 저장/새로고침 유지.
- 코드 재사용·만료·verifier 불일치·다른 스킴 거부 테스트.
- 기존 웹 로그인/로그아웃/세션 테스트 회귀 없음.
