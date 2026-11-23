# 지인 배포판(service edition) 배포 가이드

지인 몇 명이 Google 계정으로 로그인해 각자 자기 기록을 쓰는 배포판이다. 용주의 개인용 Sites 배포는 이 가이드와 무관하게 그대로 동작한다(D-020).

## 권장 경로: 스토어 없이 웹앱 설치 (약 40분, 0원)

몇 명이 쓰는 앱이면 Play 스토어가 필요 없다. 배포한 주소를 보내면 Android(Chrome)와 iPhone(Safari) 모두 **홈 화면 아이콘 앱으로 설치**된다. 앱 안의 설치 안내(홈 배너, 설정 → 앱으로 설치)가 방법을 보여 준다.

| 단계 | 누가 | 시간 |
|---|---|---|
| 1. Cloudflare 가입과 로그인 | 용주 | 5분 |
| 2. `pnpm service:setup` (DB 생성·마이그레이션·빌드·배포) | 용주 또는 Claude | 5분 |
| 3. Google OAuth 클라이언트 만들기 | 용주 | 15분 |
| 4. Cloudflare에 비밀값 3개 입력 | 용주 | 5분 |
| 5. 상태 확인, 본인 로그인, 지인에게 주소 전달 | 용주 | 10분 |

### 1. Cloudflare

1. https://dash.cloudflare.com 무료 가입
2. 저장소 폴더에서 `pnpm install` 후 `npx wrangler login` (브라우저에서 허용)
   - 또는: Cloudflare API 토큰(권한: Workers Scripts 편집, D1 편집, Account Settings 읽기)을 Claude Code 세션의 보안 입력창으로 전달하면 2단계를 Claude가 실행한다.

### 2. 배포

```bash
pnpm service:setup
```

D1 데이터베이스 `yongju-os-service`를 찾거나 만들고, 마이그레이션 → 빌드 → 배포까지 한 번에 한다. 끝나면 `https://yongju-os-service.<계정>.workers.dev` 주소와 다음 단계가 출력된다. 업데이트할 때도 같은 명령을 다시 실행한다.

선택 설정은 저장소 루트의 `.env.service`(git에 올라가지 않음)에 둔다.

```
APP_NAME=YONGJU OS
SUPPORT_EMAIL=문의 받을 주소
SERVICE_WORKER_NAME=yongju-os-service
```

### 3. Google 로그인 (Google Cloud Console)

1. 새 프로젝트 → **API 및 서비스 → OAuth 동의 화면**
   - 사용자 유형: 외부 / 앱 이름·지원 이메일 입력 / 로고는 올리지 않음(로고가 있으면 브랜드 검증 대상)
   - 범위: `openid`, `email`, `profile`만 (민감 범위 없음 → 앱 검증 불필요)
   - 게시 상태: **프로덕션으로 게시**
2. **사용자 인증 정보 → OAuth 클라이언트 ID → 웹 애플리케이션**
   - 승인된 리디렉션 URI: `https://yongju-os-service.<계정>.workers.dev/api/auth/google/callback`
3. 나온 클라이언트 ID와 클라이언트 보안 비밀을 4단계에 쓴다. **채팅·코드·문서에 붙여 넣지 않는다.**

### 4. 비밀값 입력 (Cloudflare 대시보드)

Workers & Pages → `yongju-os-service` → 설정 → 변수 및 비밀 → **비밀(Secret)** 으로 추가:

| 이름 | 값 |
|---|---|
| `GOOGLE_CLIENT_ID` | 3단계의 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | 3단계의 클라이언트 보안 비밀 |
| `ALLOWED_EMAILS` | 로그인을 허락할 Gmail, 쉼표로 구분 (본인 포함) |

비밀값은 저장 즉시 적용되고, 다시 배포해도 유지된다. 지인을 추가할 때는 `ALLOWED_EMAILS`만 고치면 된다.

### 5. 확인과 초대

1. `https://<앱 주소>/api/health` → `"database":"ok"`, `"googleSignIn":true`, `"inviteList":true`
2. 본인 폰으로 접속 → Google 로그인 → 첫 설정 → 메모 하나 저장 → 홈 화면에 설치
3. 지인에게 주소를 보낸다. 지인은 로그인 → 설치 안내대로 홈 화면에 추가

## 선택: Play 스토어 내부 테스트 (필요할 때만)

“스토어에서 받는 앱”이 꼭 필요할 때만 한다. 추가 비용 $25, 본인 인증 대기(며칠), 서명 키 관리가 따른다.

1. Play Console 개발자 등록과 본인 인증
2. https://www.pwabuilder.com 에 앱 주소 입력 → Android 패키지 생성 (Package ID 예: `app.yongjuos.friends`). 서명 키와 비밀번호를 두 곳에 백업
3. Cloudflare 비밀값에 `ANDROID_PACKAGE_NAME`, `ANDROID_CERT_SHA256`(Play Console → 앱 무결성의 앱 서명 키 SHA-256) 추가 → `/.well-known/assetlinks.json` 자동 생성
4. Play Console → 앱 만들기 → 앱 콘텐츠(개인정보처리방침 URL: `<앱 주소>/privacy`) → 내부 테스트에 `.aab` 업로드, 테스터 Gmail 등록 → 참여 링크 전달

## 로컬에서 service 모드 시험

```bash
SERVICE_D1_DATABASE_ID=00000000-0000-4000-8000-0000000000aa pnpm service:build
SERVICE_D1_DATABASE_ID=00000000-0000-4000-8000-0000000000aa pnpm service:migrate --local
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --local --persist-to .wrangler/state --port 8787 \
  --var GOOGLE_CLIENT_ID:<id> --var GOOGLE_CLIENT_SECRET:<secret> --var ALLOWED_EMAILS:<gmail>
```

## 설정값 전체

| 이름 | 어디에 | 필수 | 설명 |
|---|---|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Cloudflare 비밀 | 예 | Google 로그인 |
| `ALLOWED_EMAILS` | Cloudflare 비밀 | 권장 | 비우면 Google 계정이 있는 누구나 가입 가능 |
| `APP_NAME`, `SUPPORT_EMAIL`, `APP_BASE_URL` | `.env.service` | 아니요 | 앱 이름, 문의처, 주소 고정(기본은 접속 주소) |
| `SERVICE_WORKER_NAME`, `SERVICE_D1_DATABASE_NAME`, `SERVICE_D1_DATABASE_ID` | `.env.service` | 아니요 | 기본 `yongju-os-service`, ID는 자동 조회 |
| `ANDROID_PACKAGE_NAME`, `ANDROID_CERT_SHA256` | Cloudflare 비밀 | Play 경로만 | assetlinks.json |
