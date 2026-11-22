# 지인 배포판(service edition) 배포 가이드

지인 몇 명이 Google 계정으로 로그인해 각자 자기 기록을 쓰는 배포판이다. 용주의 개인용 Sites 배포는 이 가이드와 무관하게 그대로 동작한다(D-020).

## 0. 두 배포판의 차이

| 항목 | personal (기본값, 기존 Sites) | service (지인 배포판) |
|---|---|---|
| 켜는 방법 | 아무것도 안 함 | 빌드 때 `SERVICE_D1_DATABASE_ID` 지정 → `APP_EDITION=service` 자동 설정 |
| 로그인 | ChatGPT Sites 헤더 | Google 로그인 (`/login`) |
| 첫 로그인 | 없음 | `/welcome`에서 이름·시간대 설정 |
| 메뉴 | 홈 · 작업실 · 나의 삶 · Lam 학습일지 | 홈 · 나의 삶 · 학습일지 · 설정 |
| AI 작업실·로드맵·Notion 진단 | 보임 | 숨김, AI 요청 API는 404 |
| 계정 삭제·로그아웃 | 없음 | 설정 화면 |
| 앱 설치(PWA) | 없음 | manifest, 아이콘, 오프라인 화면 |

## 1. Cloudflare (한 번만)

```bash
npx wrangler login
npx wrangler d1 create yongju-os-service      # 출력된 database_id를 복사
```

아래 값은 터미널에서 매번 export하거나 셸 설정에 둔다. 비밀값이 아니다.

```bash
export SERVICE_D1_DATABASE_ID=<복사한 database_id>
export SERVICE_WORKER_NAME=yongju-os-service          # 선택, 기본값 동일
export APP_NAME="YONGJU OS"                           # 선택, 앱 이름
export APP_BASE_URL=https://yongju-os-service.<계정>.workers.dev   # 운영 주소 (3단계에서 확정)
export GOOGLE_CLIENT_ID=<2단계의 클라이언트 ID>
export ALLOWED_EMAILS="a@gmail.com,b@gmail.com"       # 선택, 비우면 누구나 로그인 가능
export SUPPORT_EMAIL=<문의 받을 주소>                 # 선택, 개인정보 안내에 표시
```

DB 테이블 만들기:

```bash
pnpm service:migrate          # 원격 D1에 drizzle/0000~0005 적용 (이미 적용된 것은 건너뜀)
```

## 2. Google 로그인 (Google Cloud Console)

1. 새 프로젝트 만들기 → **API 및 서비스 → OAuth 동의 화면**
   - 사용자 유형: 외부, 앱 이름·지원 이메일 입력
   - 범위: `openid`, `email`, `profile`만 추가 (민감 범위 없음 → 앱 검증 불필요)
   - 게시 상태: **프로덕션으로 게시** (테스트 상태로 두면 테스트 사용자로 등록한 계정만 로그인 가능)
2. **사용자 인증 정보 → OAuth 클라이언트 ID 만들기** → 유형 “웹 애플리케이션”
   - 승인된 리디렉션 URI: `<APP_BASE_URL>/api/auth/google/callback`
   - 로컬 시험용으로 `http://localhost:8787/api/auth/google/callback`도 추가 가능
3. 클라이언트 ID는 `GOOGLE_CLIENT_ID`로, 클라이언트 보안 비밀은 아래처럼 Cloudflare 비밀값으로 넣는다. **코드나 문서에 붙여 넣지 않는다.**

```bash
pnpm service:build
npx wrangler secret put GOOGLE_CLIENT_SECRET --config dist/server/wrangler.json
```

## 3. 배포

```bash
pnpm service:deploy           # service 설정으로 빌드 후 wrangler deploy
```

- 처음 배포하면 `https://<SERVICE_WORKER_NAME>.<계정>.workers.dev` 주소가 생긴다.
- 도메인을 쓰려면 Cloudflare 대시보드에서 Worker에 Custom Domain을 연결한다.
- **운영 주소는 Android 앱을 만들기 전에 확정한다.** 주소를 바꾸면 `APP_BASE_URL`, Google 리디렉션 URI, Android 앱을 모두 다시 맞춰야 한다.

배포 후 확인:

1. `<주소>/login` → Google로 계속하기 → 첫 설정 → 홈
2. 메모 저장 → 새로고침해도 남아 있음
3. 다른 Gmail 계정으로 로그인해 서로의 기록이 안 보이는지 확인
4. 설정 → 계정 삭제 → 로그인 화면으로 이동

## 4. Android 앱 (TWA) 만들기

웹앱을 Chrome 기반 전체 화면 앱으로 감싼다. 로그인은 Chrome에서 그대로 동작한다.

**가장 쉬운 방법: PWABuilder (설치 없음)**

1. https://www.pwabuilder.com 에 운영 주소 입력 → Package for stores → Android
2. Package ID 예: `app.yongjuos.friends` (한 번 정하면 못 바꿈)
3. 생성된 zip에서 `.aab`(업로드용), 서명 키(`signing.keystore`)와 비밀번호 안내 파일을 받는다.
4. **서명 키와 비밀번호를 서로 다른 두 곳에 백업한다.** 잃어버리면 같은 앱으로 업데이트할 수 없다.

대안: Bubblewrap CLI (JDK·Android SDK를 자동 설치)

```bash
npx @bubblewrap/cli init --manifest=<운영 주소>/manifest.webmanifest
npx @bubblewrap/cli build
```

**주소창 없이 열리게 하기 (Digital Asset Links)**

앱 서명 인증서의 SHA-256 지문을 Worker 변수로 넣고 다시 배포하면 `/.well-known/assetlinks.json`이 자동으로 채워진다.

```bash
export ANDROID_PACKAGE_NAME=app.yongjuos.friends
export ANDROID_CERT_SHA256=AA:BB:...:FF     # Play Console → 앱 무결성 → 앱 서명 키 인증서의 SHA-256
pnpm service:deploy
curl <운영 주소>/.well-known/assetlinks.json
```

Play 앱 서명을 쓰면 Play가 다시 서명하므로 **Play Console에 표시된 지문**을 넣어야 한다. 업로드 키 지문도 함께 넣으려면 쉼표로 구분한다.

## 5. Play Console 내부 테스트

1. 앱 만들기 → 앱 이름, 기본 언어(한국어), 앱/무료
2. **앱 콘텐츠** 양식: 개인정보처리방침 URL = `<운영 주소>/privacy`, 광고 없음, 데이터 보안(이메일·이름 수집, 계정 삭제 가능), 대상 연령
3. **테스트 → 내부 테스트** → 테스터 목록에 지인 Gmail 등록 → `.aab` 업로드 → 출시
4. “테스트 참여 링크”를 지인에게 보내면 Play 스토어에서 설치할 수 있다 (최대 100명, 심사 대기 없음).

## 6. 로컬에서 service 모드 시험

```bash
export SERVICE_D1_DATABASE_ID=00000000-0000-4000-8000-0000000000aa GOOGLE_CLIENT_ID=<웹 클라이언트 ID> APP_BASE_URL=http://localhost:8787
pnpm service:build
pnpm service:migrate --local
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js dev --config dist/server/wrangler.json --local --persist-to .wrangler/state --port 8787 --var GOOGLE_CLIENT_SECRET:<비밀>
```

## 7. 변수 목록

| 이름 | 종류 | 필수 | 설명 |
|---|---|---|---|
| `SERVICE_D1_DATABASE_ID` | 빌드 | 예 | service 빌드를 켜고 D1을 연결 |
| `SERVICE_WORKER_NAME`, `SERVICE_D1_DATABASE_NAME` | 빌드 | 아니요 | 기본값 `yongju-os-service` |
| `APP_NAME` | 변수 | 아니요 | 화면·설치 앱 이름 |
| `APP_BASE_URL` | 변수 | 권장 | Google 리디렉션 URI의 기준 주소 |
| `GOOGLE_CLIENT_ID` | 변수 | 예 | OAuth 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | **비밀값** | 예 | `wrangler secret put`으로만 설정 |
| `ALLOWED_EMAILS` | 변수 | 아니요 | 로그인 허용 Gmail 목록 |
| `SUPPORT_EMAIL` | 변수 | 아니요 | 개인정보 안내의 문의처 |
| `ANDROID_PACKAGE_NAME`, `ANDROID_CERT_SHA256` | 변수 | Android 앱 사용 시 | assetlinks.json 생성 |
