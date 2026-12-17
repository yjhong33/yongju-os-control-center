# 30 Days — iPhone app

현재 상태: **출시 준비 중인 로컬 앱 기반**. 앱스토어 제출/실기기 검증 완료본이 아니다. 기존 개인용/친구용 웹 배포와 기록은 변경하지 않는다.

## 실행

저장소 루트에서 Node24 및 고정 pnpm 버전으로 기존 의존성을 설치한다.

```sh
pnpm install --frozen-lockfile
npm ci --prefix native
npm run assets --prefix native
npm run sync --prefix native
npm run open:ios --prefix native
```

Xcode의 App 타깃에서 본인의 Team을 선택한다. `dev.thirtydays.app`은 임시 bundle ID이며 등록/확보하지 않았다. iOS16 이상, 세로/가로 및 iPad 기본 대응. 실기기와 TestFlight는 실제 서명 설정 후 검증한다.

## 포함된 기능

현재 friends 앱의 실제 `/guest` 클라이언트를 앱에 번들한다. 서버 URL을 WebView에서 열지 않는다. 기존 온보딩, 습관/할 일/프로젝트 CRUD, 기기 기록, 로컬 패턴 화면과 기존 배경/폰트를 재사용한다. IndexedDB는 앱의 로컬 origin에 저장한다. 웹 브라우저의 기록이나 기존 서버 계정의 기록을 자동으로 가져오지 않는다.

설정의 매일 알림은 켤 때만 권한을 요청한다. 한 개의 반복 로컬 알림을 같은 ID로 갱신/취소한다. 정확한 시각 보장을 위한 추가 권한이나 서버 푸시는 사용하지 않는다. 내보내기는 JSON을 기기 공유 시트로 전달한다. 공유를 받는 앱을 위해 캐시 파일을 즉시 지우지 않고 다음 내보내기 때 하루 지난 파일만 정리한다.

현재 `웹 계정`은 기존 소비자 웹앱을 시스템 브라우저에서 연다. **네이티브 앱 로그인/동기화가 아니다.** 기기 기록을 서버에 연결했다고 표시하거나 원본을 옮기지 않는다. 계정용 캘린더·메일·실제 계정 Insights는 네이티브 통합이 아직 필요하다. 이 차이를 해결하기 전에는 기존 웹 전체와 동일한 앱이라고 홍보/제출하지 않는다.

## 재현 및 검증

```sh
pnpm typecheck
npm run typecheck --prefix native
pnpm validate:project
npm test --prefix native
node tests/native-app.browser.mjs
```

브라우저 검사는 로컬 정적 번들을 제공하고 외부 네트워크와 모든 서버 API를 차단한다. 네이티브 플러그인은 명시적 합성 mock으로 검사한다. 따라서 실제 iOS 알림 수신/공유/서명/WKWebView 검증을 대체하지 않는다. Worker fixture 검사는 웹 빌드의 임시 prerender entry 교체가 끝난 **뒤에** 실행한다.

Mac에서 서명 없이 시뮬레이터 빌드:

```sh
bash scripts/native/ios-simulator.sh
```

기본 브랜치에 통합된 뒤 수동 실행할 수 있는 선택적 GitHub workflow `.github/workflows/ios-simulator-build.yml`은 기존 무료 사용 범위가 확인된 `IOS_SIMULATOR_FREE_CONFIRMED=true`일 때만 Mac 작업을 시작한다. 이 TASK는 그 설정을 만들거나 유료 실행을 승인하지 않는다. 저장소 변수/무료 사용량은 현재 연결의 읽기 권한으로 확인하지 못했으며, 자동 실행 트리거는 없다. 빌드가 통과해도 Simulator.app은 iPhone 설치용 IPA가 아니다.

## 출시 전 남은 일

1. 실제 웹 계정과 동일한 화면/데이터 접근: 시스템 인증 세션 + 검증된 일회용 PKCE 연결, Keychain 보관, 만료/로그아웃/계정 전환. 세션 토큰을 URL이나 localStorage에 넣지 않는다. 서버 인증/데이터 모델 변경은 별도 검토한다.
2. Apple 로그인 적용 필요 여부, 계정 생성이 있으면 앱 내 계정 삭제 경로, 개인정보처리방침/지원 URL과 실제 수집 항목 확정. 현재 privacy manifest는 로컬 번들의 실제 파일 접근만 선언하며 클라우드 기능이 생기면 재검토한다.
3. Apple Developer/App Store Connect 연결, 최종 앱 이름·bundle ID·Team·서명, TestFlight 배포. 비밀키/인증서는 채팅이나 Git에 저장하지 않는다.
4. 실기기 콜드 시작, 재시작/업데이트 후 기록 보존, 시간대/서머타임 변경과 알림 거부/재허용, 공유 취소/실패, 키보드/safe area, 접근성, 계정 전환과 오프라인 회복 검증.
5. 실제 앱에서 스크린샷/사용 영상 촬영, 지원/개인정보 URL 확인, 연령 등급과 App Privacy 응답 확정 후 심사 제출.

이미 배포된 웹에는 이 기반 작업을 덮어씌우지 않는다. 별도 개발 브랜치에서 검증하며, 배포/계정 삭제/가입 결제/스토어 제출은 수행하지 않았다.
