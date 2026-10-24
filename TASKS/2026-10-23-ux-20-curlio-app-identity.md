# TASK — UX-20 설치형 앱 정체성: Curlio 이름 · Moment 아이콘 · 시작/대기 화면 (frontend)

## 상태

- 상태: Done(구현·로컬 검증) — 내부 설계 검토 Pass (2026-10-23, Claude). 배포·실기기 미수행. 결과: `docs/results/UX-20-curlio-app-identity.md`.
- 담당: Claude Code (frontend·디자인). Backend 변경 없음.
- 기준: `claude/UX-19-cards-mail-confirm-start` `dab2ea6` (사용자 지시: UX-19 끝에서 분기, UX-19는 건드리지 않음).
- 브랜치/worktree: `claude/UX-20-curlio-app-identity`, `../yongju-os-claude-ux20`
- 디자인 원본: 사용자와 함께 만든 Design 캔버스 "Moment Lab Splash"(첫 화면 · Launch, 대기화면 · Loading, A · App Icon).

## 1. 목표

휴대폰에 설치했을 때 보이는 앱 이름·홈 화면 아이콘과, 실행 직후 보이는 시작·대기 화면을 Curlio 디자인으로 바꾼다.

## 2. 배경과 현재 상태

- 설치 이름 "YH manager"(manifest, `appleWebApp.title`, `<title>`), 아이콘 `public/app-icon*.png` 4개(YH), 시작 화면 `launch-screen.tsx`(YH).
- 아이콘 파일명은 `lib/oidc/auth.mjs` INSTALL_ASSETS 허용 목록(인증, Codex 소유)에 고정 → 같은 파일명의 내용만 교체한다.
- 앱 헤더(Y 아이콘 + "Yongju Hong")와 favicon은 설치 정체성이 아니므로 이번 범위 밖.

## 3. 입력 자료와 기준 문서

- 캔버스 값: 마크(48 viewBox, 위가 열린 링 + 틈의 점), 포인트 `#E39A5B`, 이름 Fraunces 500 40px `#F5F2EC`, 하단 "Moment Lab" 14px 600 자간 0.22em `#9C9890`, 하단 여백 72px.
- 모션: 링 -90°→0° + 페이드 900ms, 점 0→1.35→1, 이름 350ms·하단 650ms에 8px 위로, 대기 시 1.6s 궤도 회전·점 맥동·문구 숨쉬기.
- 재사용: UX-15/18/19 시작 화면 규칙(첫 HTML 인라인, 최소 시간 없음, 한 번만, 180ms 페이드, Light 탭/설치 앱 처리).

## 4. 사용자 흐름

1. 사용자가 홈 화면의 Curlio 아이콘을 누른다.
2. Android는 manifest 아이콘·배경색으로 시스템 splash를 그린 뒤 웹 시작 화면이 같은 색으로 이어진다. 마크가 돌며 나타나고 이름과 Moment Lab이 올라온다.
3. Home 데이터가 아직이면 같은 화면이 대기 상태(마크 궤도 회전 + "Just a moment")로 이어지고, 준비되면 Home으로 페이드된다.

## 5. 기능 요구사항

- MUST: manifest `name`/`short_name`, iOS 제목, 문서 제목 = Curlio. 아이콘 4개 = Moment 마크(maskable은 안전 영역 안).
- MUST: 시작 화면은 첫 페인트부터 올바른 색·위치·모션(스타일은 PAINT_BOOT), 마크+이름 잠금은 화면 정중앙, Y 아이콘 없음.
- MUST: 동작 줄이기 = 움직임 없음, 대기 문구는 그대로 나타남. 스크린리더 이름 "Opening Curlio".
- SHOULD: Light 브라우저 탭은 Light 색(포인트 `#C4633A`), 설치 앱은 기존 규칙대로 어두운 시작.
- 문구는 영문 UI 규칙(UX-10)에 따라 "Just a moment"(캔버스의 "잠시만 기다려 주세요" 대신).

## 6. 데이터 모델과 상태 변화

- 읽기·쓰기 데이터 없음. 정적 파일과 UI만.

## 7. API·도구·외부 연결

- 없음. 글꼴은 외곽선 path로 포함(글꼴 파일 로드 없음).

## 8. 인증·권한·기밀·승인 경계

- 자동 실행: 이 worktree의 UI·CSS·정적 아이콘·테스트·문서, 격리 D1·합성 owner 검증.
- 하지 않음: 인증 파일(허용 목록) 수정, 서버 route·D1, UX-19 브랜치 수정, `codex/mobile-deploy` push(배포)는 사용자 승인 후.

## 9. 오류·빈 상태·중복 실행·재시도

- Home 로딩이 길면 대기 상태가 반복될 뿐 새 오류 상태는 없음(기존 skeleton·오류 흐름 유지).

## 10. 구현 순서

1. brand.tsx에 `MomentMark`, `CurlioMark`(외곽선) 추가, `YhMark` 제거.
2. launch-screen.tsx 레이아웃, layout.tsx 이름·PAINT_BOOT 모션/색.
3. manifest 이름, 아이콘 4개 렌더, 글꼴 라이선스·디자인 시스템 문서.
4. 기존 테스트 이름 정렬 + `tests/ux20-curlio-start.browser.mjs`.

## 11. 테스트 시나리오

- 정상: manifest/제목/iOS 제목 Curlio, 아이콘 서빙 = 저장소 파일, 인트로 → 대기, Home 전환 후 사라짐.
- 테마: dark / Light 탭 / 동작 줄이기.
- 회귀: ux14, ux15, ux18, ux19 suite, validate:project, tsc, lint, build.

## 12. 완료조건

- [x] 설치 이름·아이콘·시작/대기 화면이 Curlio 디자인
- [x] 테스트·빌드 증거(`docs/evidence/ux-20/`)
- [x] 디자인 시스템·결과 문서 갱신
- [ ] 배포 후 실기기 재설치 확인(사용자)

## 13. 범위 밖 항목

- 헤더 브랜드(Y + Yongju Hong), favicon, apple-touch-icon·iOS startup image(새 파일명은 인증 허용 목록 변경 필요 → Codex).

## 14. 결과 보고 형식

`docs/results/UX-20-curlio-app-identity.md`.

## 15. 중단·에스컬레이션 조건

- 새 정적 파일명이 필요하면 Codex에 허용 목록 변경 요청. 배포는 사용자 승인 필요.

## 설계 검토

- 검토 문서: `DESIGN_REVIEW_CHECKLIST.md`
- 판정: Pass (2026-10-23, Claude)
- 발견 결함과 수정: (사용자 검토) 시스템 splash 심볼이 커서 아이콘 심볼 47%→32%(maskable)/40%(any)로 줄이고, 시작 화면 첫 장면을 splash와 같게 한 뒤 마크가 돌며 자리로 가도록 변경. 캔버스 배경 `#161616` → 앱 Midnight `#0E0F11`로 통일(시스템 splash → 시작 → Home 한 색, UX-15 규칙). 문구 영문화(UX-10).
