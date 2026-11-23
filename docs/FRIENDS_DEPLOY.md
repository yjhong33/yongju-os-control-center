# 지인용 Worker (friends edition)

D-018. 운영 앱과 같은 소스를 `APP_EDITION=friends`로 빌드해 별도 Worker `curlio`(https://curlio.yongju5138.workers.dev)와 별도 D1 `curlio-friends`에 배포한다. 운영 Worker·D1·`codex/mobile-deploy` 자동 배포와는 완전히 분리된다.

## 친구 빌드에서 달라지는 것

| 항목 | 운영(personal) | 친구(friends) |
|---|---|---|
| 로그인 | 소유자 Gmail 1개 | 소유자 + 초대 링크(`/join?code=…`)로 가입한 사람 + `OIDC_ALLOWED_EMAILS` |
| 상단 이름 | Yongju Hong | Curlio |
| 탭 | Home · Calendar · Attention · Projects · Settings | 같음 (각자 연결한 캘린더·Gmail) |
| 첫 실행 | 없음 | `/onboarding`: 환영 → 이름 → 캘린더 → Gmail → 준비 완료 (docs/onboarding) |
| 설정 | Calendar, Mail, Advanced 포함 | Advanced 제외, General에 Getting started |
| 프로젝트 모듈(개발기록·LAM·특허) | 연결 가능 | 제공 안 함(API 404) |
| Cron(Gmail·Notion·공고) | 실행 | 없음 |
| 소유자 데이터가 든 모듈 | 원본 | 빌드 시 빈 대체 모듈(`lib/editions/friends/`) |

데이터는 계정마다 `google:<sub>`로 분리되고, 친구 Worker의 D1에는 소유자 기록이 없다.

## 명령

```bash
export CLOUDFLARE_API_TOKEN=...      # Workers Scripts·D1 편집 권한
node scripts/friends-deploy.mjs migrate   # D1 생성(없으면) + migration 적용
node scripts/friends-deploy.mjs deploy    # 친구 빌드 + 번들 검사 + 업로드
```

## 비밀값 (Worker `curlio` → 설정 → 변수 및 비밀)

| 이름 | 값 |
|---|---|
| `GOOGLE_OIDC_CLIENT_ID` | 운영과 같은 Google OAuth 클라이언트 ID |
| `GOOGLE_OIDC_CLIENT_SECRET` | 같은 클라이언트의 보안 비밀 |
| `OIDC_SESSION_KEY` | 운영과 다른 무작위 32바이트(base64url) — 배포 때 생성 |
| `OIDC_OWNER_EMAIL` | 소유자 Gmail |
| `OIDC_ALLOWED_EMAILS` | 친구 Gmail, 쉼표로 구분. 빼면 그 사람의 기존 로그인도 즉시 끊김 |
| `GOOGLE_CALENDAR_CLIENT_ID` | 운영과 같은 캘린더용 Google OAuth 클라이언트 ID |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | 같은 클라이언트의 보안 비밀 |
| `CALENDAR_TOKEN_KEY` | 운영과 다른 무작위 32바이트(base64url) — 배포 때 생성 |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` | `YONGJU OS Gmail` OAuth 클라이언트 값 |
| `GMAIL_TOKEN_KEY` | 운영과 다른 무작위 32바이트(base64url) — 배포 때 생성 |
| `OIDC_INVITE_CODE` | 초대 링크 코드(16–64자, 영문·숫자·`-_`). 바꾸면 이전 링크는 무효, 지우면 초대 가입자 전원 차단 |

Google Cloud Console의 OAuth 클라이언트에 승인된 리디렉션 URI를 추가한다.

- 로그인: `https://curlio.yongju5138.workers.dev/auth/google/callback`
- 캘린더 연결: `https://curlio.yongju5138.workers.dev/api/calendar/callback` (`GOOGLE_CALENDAR_REDIRECT_URI`, 배포 설정에 포함)
- Gmail 연결(`YONGJU OS Gmail` 클라이언트): `https://curlio.yongju5138.workers.dev/api/gmail/callback` (`GMAIL_REDIRECT_URI`, 배포 설정에 포함)

캘린더 권한(`calendar.events.owned`)은 민감 등급이다. 검증 전에는 연결할 때 “확인되지 않은 앱” 경고가 뜨고 프로젝트 평생 100명 제한이 있다. OAuth 동의 화면이 “테스트” 상태면 연결이 7일마다 만료된다. Gmail 읽기(`gmail.readonly`)는 제한 등급이라 검증 전에는 같은 경고와 100명 제한이 적용되고, 친구 메일 정보가 이 D1에 저장된다(사용자 결정, 2026-11-23). OAuth 동의 화면이 “테스트” 상태면 테스트 사용자로 등록한 계정만 연결할 수 있으므로 “프로덕션”으로 둔다.

## 초대 링크와 가입자 관리

- 링크: `https://curlio.yongju5138.workers.dev/join?code=<OIDC_INVITE_CODE>`. 처음 한 번 Google로 가입하면 `friends_members`에 등록되어 이후에는 링크 없이 로그인한다.
- 차단: `UPDATE friends_members SET revoked_at=<ms> WHERE email=…` (curlio-friends D1). 즉시 로그아웃된다.
- 온보딩 이름·완료 시각은 `onboarding_profiles`(처음 쓸 때 생성)에 저장한다. 두 테이블 모두 drizzle 마이그레이션 없이 만들어 운영 마이그레이션 번호와 충돌하지 않는다.

## 설치

앱 스토어는 쓰지 않는다(사용자 결정, 2026-11-23). 친구는 주소를 열어 로그인한 뒤 Android Chrome의 “앱 설치” 또는 iPhone Safari의 공유 → “홈 화면에 추가”로 설치한다. 앱 이름은 manifest의 Curlio다.
