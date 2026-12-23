# 30 Days iPhone 앱 + "오늘 지킨 일" 위젯

웹앱(Cloudflare Worker)을 그대로 띄우는 iOS 앱 껍데기(Capacitor 9)와, Home의 **오늘 지킨 일** 카드를 같은 디자인으로 옮긴 홈 화면 위젯(WidgetKit, iOS 17+)이다.

- 화면·기능은 지금 웹앱 그대로다. 웹을 배포하면 앱도 바로 바뀐다(앱 재심사 불필요).
- 위젯은 Home 카드의 색·셀·아이콘(Phosphor duotone)·접힌 모서리를 그대로 쓰고, 셀을 누르면 바로 체크된다.

## 구조

```
apps/ios-shell/
  capacitor.config.json        앱 ID·이름, 불러올 사이트(server.url)
  www/index.html               오프라인일 때만 보이는 화면
  ios/App/App/                 앱: AppBridgeViewController(위젯 링크·플러그인 등록), WidgetBridgePlugin
  ios/App/Shared/              앱과 위젯이 함께 쓰는 TodaySnapshot(App Group 저장소)
  ios/App/TodayWidget/         위젯: 화면(TodayCardView), 체크(ToggleHabitIntent), 아이콘(Icons.xcassets)
  scripts/make-icons.mjs       Phosphor 아이콘 → Icons.xcassets (웹 item-icon.tsx와 같은 목록)
  scripts/add-widget-target.rb Xcode 프로젝트에 위젯 타깃 추가(이미 적용됨, 다시 돌려도 안전)
```

웹 쪽 연결: `app/components/v2/native/widget-bridge.ts`, `app/components/v2/home/home-todo.tsx`.

## 데이터 흐름 (위젯은 서버와 직접 통신하지 않는다)

1. 앱 안의 Home이 오늘 카드를 읽으면 `WidgetBridge.publish`로 App Group에 저장 → 위젯 갱신.
2. 위젯 셀을 누르면 그 자리에서 체크 표시가 바뀌고, 탭은 App Group 대기열에 쌓인다(개수 옆 작은 점).
3. 앱을 열거나 앱으로 돌아오면 Home이 대기열을 **사용자 본인 세션으로** 서버에 저장하고(`PUT /api/life/30days/items/:id/checks/:date`), 저장된 것만 대기열에서 지운다.
4. 자정(한국 시간)이 지나면 위젯이 저장된 목록·요일로 새 날을 미리 그린다(모두 미체크).

쿠키·토큰은 위젯으로 넘기지 않는다. 그래서 위젯에서 누른 체크는 앱을 열기 전까지 다른 기기에 보이지 않는다. 앱을 열지 않아도 바로 서버에 저장하려면 위젯 전용 토큰 API가 필요하다(백엔드 작업, `TASKS/2026-12-23-ios-native-sign-in.md` 2단계).

## Mac에서 처음 빌드하기

필요: Xcode 16 이상, Node 24 이상(Capacitor 9 CLI 요구), Apple 계정.

```bash
cd apps/ios-shell
npm install
npx cap sync ios          # 웹 설정·SPM 패키지 갱신
npx cap open ios          # Xcode 열기
```

Xcode에서:

1. **Signing & Capabilities** → App, TodayWidget 두 타깃 모두 Team 선택.
2. 번들 ID `dev.yongju.thirtydays`가 이미 쓰이고 있으면 본인 것으로 바꾼다(예: `com.<이름>.thirtydays`). 바꾸면:
   - 위젯 ID는 `<앱 ID>.widget`
   - App Group `group.dev.yongju.thirtydays`도 같이 바꾸고, `Shared/TodaySnapshot.swift`의 `SharedStore.group`, 두 `.entitlements` 파일을 같은 값으로 맞춘다.
   - 스크립트로 한 번에: `APP_ID=com.<이름>.thirtydays ruby scripts/add-widget-target.rb` (번들 ID만 바꿈, App Group은 위 3곳 직접 수정)
3. iPhone 연결 → 실행. 홈 화면 길게 누르기 → 편집 → 위젯 추가 → **30 Days** → 오늘 지킨 일.

App Group(앱–위젯 데이터 공유)은 **유료 Apple Developer Program**에서 안정적으로 동작한다. 무료 계정은 7일마다 다시 설치해야 하고 App Group 등록이 막힐 수 있다.

## 지금 알려진 제한

- **로그인**: 앱 안에서 로그인 화면으로 가면 Google 로그인이 시스템 로그인 시트로 열리고, 끝나면 앱으로 돌아온다(`NativeAuthPlugin`, 서버 `/auth/native/*`). 처음에는 iOS가 "30 Days이(가) 로그인을 위해 'workers.dev'을(를) 사용하려고 합니다"를 묻는다. 세션 수명은 웹과 같아서(개인판: 30분 미사용·최대 12시간) 그 뒤에는 다시 로그인한다.
- 위젯은 다크 디자인만 있다(앱도 다크 전용).
- 여러 챌린지가 동시에 있으면 위젯 길게 누르기 → **위젯 편집**에서 챌린지를 고른다(기본: Home 첫 번째).
- 이 저장소의 Linux 세션에서는 Swift를 컴파일할 수 없다. 첫 Xcode 빌드에서 나오는 오류는 그대로 알려 주면 고친다.
