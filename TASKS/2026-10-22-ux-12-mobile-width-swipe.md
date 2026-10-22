# TASK — UX-12 모바일 폭·하단 바·스크롤 페이드·프로젝트 스와이프·Calendar 단일 소스·LAM 학습·My Note 제거 (frontend)

## 상태

- 상태: Review — 구현·검증 완료(2026-10-22), Codex 최종 통합5bb3210 및 후속 계약 연결 완료; 동일 비공개 Worker에1de3f54 배포 완료, 실제 인증 확인은 보류. 증거는 docs/results/UX-12-calendar-learning.md. 결과: `docs/results/UX-12-mobile-width-swipe.md`. 내부 설계 검토 Pass(§8).
- 담당: Claude Code (frontend·디자인). Codex: OAuth·Calendar API·Gmail 수집·학습 데이터·최종 통합·배포.
- 기준: `origin/codex/mobile-deploy` 543dd79 (UX-11 통합·배포본)
- 브랜치/worktree: `claude/UX-12-mobile-width-swipe`, `../yongju-os-claude-ux12`
- 결과: `docs/results/UX-12-mobile-width-swipe.md`, 계약: `docs/contracts/ux-12-frontend.md`

## 1. 목표

기본 배율에서 화면이 모바일 폭에 정확히 맞고, 하단 바는 구조적으로 항상 보이며, 프로젝트·Settings 본문 스와이프가 실제 탭을 바꾸고, Calendar는 Google/LAM 중 하나를 고르며 LAM 날짜별 학습 내용을 프로젝트와 같은 데이터로 보여주고, 독립 My Note 진입점은 제거하되 기존 메모 데이터는 Tasks 보조 경로에서 보존한다.

## 2. 배경 (조사 결과)

- Chromium 에뮬레이션 360/390/430: viewport meta 1개, 문서·body scrollWidth = 화면 폭, 화면 밖으로 나간 비클립 요소 0개(14개 화면). iOS 전용 위험: `-webkit-text-size-adjust` 미지정(가로 회전 시 글자 확대).
- 하단 바: 조상 transform/filter/contain 없음, 내부 스크롤러 없음(문서 스크롤). WebKit 의심 조합 = isolation 루트 + `position:fixed; z-index:-1` 배경 레이어 + 고정 바. iOS에서 화면이 1배가 아닐 때(확대 상태) fixed 요소가 보이는 영역 밖에 놓이는 것은 브라우저 동작.
- 프로젝트 스와이프: touchstart/touchend만 사용 → Android Chrome은 스크롤을 시작하면 touchcancel을 보내 대각선 스와이프가 무시될 수 있다.

## 3. 범위 (MUST)

1. 폭: overflow 원인 제거(가로 넘침 0 유지), text-size-adjust, overflow-x:hidden·확대 잠금 금지.
2. 하단 바: 배경 레이어 구조 단순화(stacking context 조상 제거), safe area, 마지막 콘텐츠 여백, 키보드, 팝오버·모달 순서.
3. 상단 스크롤 페이드: Midnight/Light 배경과 연결, 초기 화면 가독성, pointer-events 없음.
4. 특허 사업화 탭: 할 일 · 지원 사업 · 일정 · 메일 자료함 · 특허/자료 · 메모 (식별자 불변).
5. 프로젝트·Settings 본문 스와이프: `touch-action: pan-y pinch-zoom` + 손가락 따라 이동 + 짧은 슬라이드, 비순환, 탭 스크롤 보존, 내부 가로 콘텐츠·입력·가장자리 제외, 접근성·reduced motion.
6. "Lam Onboarding" → "LAM Onboarding" (앱 소유 표시만).
7. Calendar 소스 단일 선택(Google Calendar | LAM Research), URL 유지.
8. LAM 날짜 상세: Day·제목·본문(프로젝트와 같은 렌더러)·자료·기록·상태·프로젝트 같은 항목 이동, 자료 없음/날짜 미연결/불러오기 실패 구분.
9. Google 쓰기 연결 UI: 연결됨/읽기 전용/쓰기 가능/재연결 필요 구분, 동의 복귀 결과 표시, 실제 권한 전 쓰기 가능 표시 금지.
10. My Note 제거: 독립 메뉴·버튼·화면·빠른 작성 제거, 기존 메모는 Tasks › Earlier notes에서 조회·프로젝트 연결, 이전 주소는 그곳으로 이동. 데이터 삭제·자동 변환 없음.

## 4. 데이터

- 읽기·쓰기 모두 기존 API: `/api/tasks`, `/api/life`(journal), `PATCH /api/life/journal/:id`, `/api/lam-journal`, `/api/library/:id`, `/api/calendar/*`. 새 route·schema 없음.

## 5. 검증

- 신규 `tests/ux12-mobile-width-swipe.browser.mjs`, 영향 범위 기존 테스트. 최종: unit(파일별)·tsc·lint·validate·build·strict 디자인 감사·ux01~11 브라우저·`git diff --check`. 360·390·430·1440 × Midnight/Light, 전후 캡처(기준 543dd79).

## 6. 승인 경계

배포·`codex/mobile-deploy` push·merge 금지. server·schema·migration·auth·secret 변경 금지. 가짜 성공·운영 mock 금지. 기존 메모 데이터 삭제·변환 금지.

## 7. 실기기

Playwright WebKit 미설치 — 실제 iPhone/Android/PWA 확인은 사용자 기기 필요. 에뮬레이션과 구분해 보고.

## 8. 설계 검토

- Pass (2026-10-22, Claude): 기존 API만 사용, 데이터 삭제 없음, 접근성 확대 유지, 탭 식별자·route 불변.
