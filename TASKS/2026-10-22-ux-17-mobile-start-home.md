# TASK — UX-17 YH manager 시작 화면·설치 앱 정보 공개 경로·홈 가로 흔들림·상단 흐림·LAM Week/Day·홈 섹션 접기 (frontend + 승인된 최소 gateway 수정)

## 상태

- 상태: Review — 구현·검증 완료 후 배포 판단. 결과: `docs/results/UX-17-mobile-start-home.md`.
- 담당: Claude Code. 기준: `origin/codex/mobile-deploy` 3e22c0e (UX-16 포함). 브랜치/worktree: `claude/UX-17-mobile-start-home`, `../yongju-os-claude-ux17`.
- UX-15(`claude/UX-15-launch-home-tasks` 6f1cf91·1a2546b, 브라우저 테스트 5개 실패 상태)를 cherry-pick해 재사용하고 실패 원인을 이 브랜치에서 고친다. 실패 상태로 병합하지 않는다.

## 요청 (사용자, 2026-10-22)

1. 설치 앱 이름 "YH manager", 흰 배경 + 큰 Y 시스템 시작 화면 제거, 다크(#0E0F11) 통일, Claude 시작 화면처럼 [Y 아이콘] + "YH manager" serif 워드마크 대기 화면.
2. 홈 가로 흔들림·오른쪽 여백 제거(원인 측정 후 제거, 전역 overflow-x hidden·touch-action none·확대 차단 금지).
3. 상단 흐림 범위 44px → 72~96px(부드러운 그라데이션).
4. LAM Research의 Month 학습 내용이 Week·Day(모바일·데스크톱·상세)에서도 같은 데이터로 보이게. UX-16(End +1시간, 편집 ETag) 보존.
5. 홈 순서 Today → Next Actions → Needs Attention, "Next Actions" 이름, 세 섹션 기본 펼침 + 제목 눌러 접기(aria-expanded, 키보드, 44px).
   (요청문이 5번 항목 중간에서 잘려 이후 항목은 받지 못함 — 결과에 기록.)

## 원인 확인

- 운영 Worker에서 로그인 없이 `/manifest.webmanifest`·`/app-icon-192.png`·`/favicon.svg` → 403(2026-10-22 curl 확인). Android가 설치 앱
  정보를 만들거나 갱신할 때 이 파일을 받지 못하면 흰 기본 시작 화면이 남는다(실기기 미확인, 강한 추정).

## 범위

- gateway(`lib/oidc/auth.mjs`): 로그인하지 않은 GET/HEAD 요청 중 정확히 6개 정적 설치 파일만 쿠키·사용자 없이 정적 자산으로 전달. 다른 경로 인증 불변.
  사용자 요청이 "승인 범위 안에서 최소 수정"을 명시적으로 배정했다. Codex 소유 파일이므로 결과·계약에 기록.
- 시작 화면(`launch-screen.tsx`), 홈 섹션 접기(`home/home-section.tsx`), 상단 흐림(CSS), LAM 상태 줄(`calendar-view.tsx`), UX-15 실패 수정.
- schema·migration·secret·새 비용 없음.

## 설계 검토

- Pass (Claude): 공개 파일은 빌드 산출물(개인 데이터 없음), 쿼리스트링·쓰기·다른 확장자는 기존대로 차단, 세션 있는 요청은 기존 경로. 접기 상태는 브라우저별 편의 저장만.
