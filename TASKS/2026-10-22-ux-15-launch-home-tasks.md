# TASK — UX-15 YH manager 시작 경험·브랜드 워드마크·홈 순서·프로젝트별 여러 태스크·반응성·가로 이동 (frontend)

## 상태

- 상태: Completed — 로컬5ec6afd 통합·gateway·최종 검증 및 동일 Worker 배포 완료. 실제 Android OS splash는 미확인; docs/results/UX-15-integration.md 참조.
- 담당: Claude Code (frontend·디자인). Codex: gateway(인증)·manifest 공개 경로·배포.
- 기준: `origin/codex/mobile-deploy` d220b32 (UX-14 + Calendar edit 통합본)
- 브랜치/worktree: `claude/UX-15-launch-home-tasks`, `../yongju-os-claude-ux15`
- 계약: `docs/contracts/ux-15-frontend.md`

## 1. 목표

앱 실행부터 홈까지 같은 다크(또는 Light) 톤과 한 개의 로고로 이어지고, 홈은 Today → Next actions → Needs Attention 순서로
각 프로젝트의 활성 태스크를 여러 개 보여주며, 갱신 중 깜빡임과 가로 페이지 이동이 없다.

## 2. 배경 (조사)

- 설치 앱 흰 splash: Android 시스템 화면(WebAPK/바로가기 메타데이터). manifest·아이콘은 8718209에서 처음 추가됐고, gateway가
  세션 없는 `/manifest.webmanifest`·`/app-icon-*.png` 요청을 403으로 막는다(세션 15분). 설치·갱신 시 Chrome/WebAPK 서버가
  아이콘·manifest를 받지 못하면 메타데이터가 오래된 채 남거나 바로가기로 대체될 수 있다(실기기 미확인 — 계약 §1).
- 웹 내부: 별도 launch 화면(다른 "YH" 마크, 테마 무관 다크)이 약 1.1초 표시 → 홈. 갱신 이벤트마다 홈 전체가 launch로 되돌아가는
  구조(`usePrivateRead`가 갱신 중 데이터를 비움)와 섹션별 "Loading…" 재표시.
- 요청 폭포: 홈 데이터 요청이 화면 코드 다운로드 후(1.35s) 시작, 7개 요청은 첫 렌더 후 두 번째로 시작.
- 홈 카드: `execution.nextStepTitle` 하나만 표시. `GET /api/tasks?status=open`이 이미 모든 프로젝트의 활성 태스크를 한 번에 반환.
- 가로: 에뮬레이션 260–430px에서 홈 overflow 없음. `/projects`는 ≤310px에서 31px 가로 넘침(카드 grid 최소 폭).

## 3. 범위 (MUST)

1. 첫 페인트 전 배경(inline style + color-scheme), theme-color 동기화, manifest 색 통일(#0E0F11), maskable 아이콘.
2. 별도 launch 화면 제거 → 같은 앱 shell 로딩 틀(로고 한 곳), 인위적 대기 없음, 오류·재시도 유지.
3. 공통 브랜드 lockup: 기존 Y 아이콘 + "YH manager" serif 워드마크(Source Serif 4, OFL, 윤곽선). 본문 폰트 유지.
4. 홈 순서 Today → Next actions → Needs Attention (DOM = 모바일 화면 순서), 주간 컨셉·날씨 유지, 밀도 조정.
5. 프로젝트 카드에 활성 태스크 여러 개(3개 + "Show all tasks · N"), 다음 할 일 강조, 완료·보관 제외, Done/Undo, Reopen 반영.
6. 읽기 선시작(priming), 갱신 중 기존 화면 유지(stale-while-revalidate, 오류·401·URL 변경 시 비움).
7. 가로 overflow 원인 제거(`/projects`), 홈 가로 carousel 제거, 전역 overflow-x hidden·touch-action none·확대 잠금 금지.

## 4. 데이터

- 읽기: `/api/life?view=home`, `/api/library`, `/api/tasks?status=open`, `/api/project-modules`, `/api/calendar/events`,
  `/api/weekly-concepts`, `/api/projects`. 쓰기: 기존 `PATCH /api/projects/:id/steps/:stepId` (status done/todo, expectedUpdatedAt).
- 새 route·schema·migration 없음. server·auth 파일 변경 없음(gateway 공개 경로는 Codex 계약).

## 5. 검증

신규 `tests/ux15-launch-home-tasks.browser.mjs`, 측정 `tests/ux15-measure.browser.mjs`(before/after), `tests/ux15-overflow-probe.browser.mjs`,
영향 브라우저 테스트·strict 디자인 감사·unit(파일별)·tsc·lint·validate·build·diff-check. 300/360/390/430/1440 × Midnight/Light.

## 6. 승인 경계

main 병합·새 비용·schema·인증 변경 없음. 배포는 CLAUDE.md 모바일 배포 예외(검증 후 fast-forward)만, gateway 변경은 Codex.

## 7. 설계 검토

- Pass (2026-10-22, Claude): 기존 API·계약만 사용, 태스크 복제·문자열 합치기 없음(N+1 없음), 데이터 쓰기는 기존 PATCH만,
  확대·접근성 유지, 이전 사용자 데이터는 오류/401에서 비움. 헤더 브랜드 슬롯만 "YONGJU HONG" → "YH manager" lockup(일괄 치환 아님).


## Codex 통합 승인·설계 검토 (2026-10-22)
- 사용자 직접 승인: local 5ec6afd를 최신 mobile-deploy와 통합, gateway exact GET/HEAD 6 assets 무인증 제공, lint 수정, 지정 검증 후 동일 Worker 배포.
- 기준 ee7d61d, Claude local ref 5ec6afdb9013dac070dc37af2315816351cdec6c. 원격 stale ref 사용 안 함.
- 설계 검토 Pass: ASSETS 바인딩 직접 호출, 새 Request로 인증 헤더 미전달, Set-Cookie 제거, max-age=3600. 다른 경로/메서드/인증 정책 유지.
- main/schema/migration/신규 비용/권한 없음. 실기기 시스템 splash는 검증 불가 항목으로 별도 기록.

- Codex 검증: 66/66 unit files(483 tests), 24 browser suites, strict audit0, tsc/build/validate/diff Pass, lint0 errors/33 warnings. 결과: docs/results/UX-15-integration.md.

- 배포 SHA9328162, Actions39801486949 success, Worker54250e76-ba46-482c-b0fd-a6e34521c6ea. 실제 비로그인 GET/HEAD6개200, private 경계 유지 확인.
