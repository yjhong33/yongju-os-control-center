# UX-20 결과 — 설치형 앱 정체성: Curlio

2026-10-23, Claude Code. TASK: `TASKS/2026-10-23-ux-20-curlio-app-identity.md`.

## 위치

- Branch/worktree: `claude/UX-20-curlio-app-identity`, `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux20`
- 기준: `claude/UX-19-cards-mail-confirm-start` `dab2ea6`. UX-19 브랜치는 변경하지 않음.

## 바뀐 것

| 위치 | 이전 | 이후 |
|---|---|---|
| 설치 이름 (manifest `name`/`short_name`, iOS `apple-mobile-web-app-title`, `<title>`) | YH manager | **Curlio** |
| 홈 화면 아이콘 `public/app-icon-{192,512}.png`, maskable 2개 (같은 파일명) | YH | Moment 마크 `#E39A5B` on `#0E0F11` (any 40%, maskable 32% — 사용자 선택: 스플래시 심볼을 줄이려고) |
| 시작 화면 `launch-screen.tsx` | YH 중앙 | Moment 마크 + "Curlio"(Fraunces 외곽선) 정중앙, 하단 "Moment Lab" |
| 모션 (`app/layout.tsx` PAINT_BOOT) | 없음 | 첫 장면 = 시스템 스플래시(마크만 중앙, 약 77px) → 마크가 한 바퀴 돌며 작아져 자리로(100–800ms), 이름·하단 상승 → Home이 늦으면 대기(마크만 1.6s 회전 반복 + "Just a moment") |

헤더 아이콘·favicon: Moment 마크 타일(2차 요청). 헤더 이름 "Yongju Hong"은 그대로.

## 검증

- `pnpm validate:project` 통과, `tsc --noEmit` 오류 없음, 변경 파일 eslint 경고 없음, `pnpm build` 성공.
- `tests/ux20-curlio-start.browser.mjs` PASS: manifest·제목·iOS 제목, 아이콘 4개 서빙 = 저장소 파일, 잠금 정중앙(±1px),
  첫 장면 = splash(마크만 중앙 77px, 이름 숨김), 하단 72px, 인트로 후 이름·하단 표시·대기 문구 없음, 대기 시 문구 표시·궤도 회전, dark / Light 탭 / 동작 줄이기, 이후 Home.
- 회귀 PASS: `ux14-swipe-reopen`, `ux15-launch-home-tasks`, `ux18-home-cards-grants`, `ux19-cards-confirm-start` (이름·잠금 기준으로 기대값 갱신).
- 스크린샷: `docs/evidence/ux-20/start-{dark,light,dark-reduced}-{intro,waiting}.png`.

## 한계·가정

- 실기기 미확인(설치 Chrome 에뮬레이션). 배포 후 기존 설치 앱은 지우고 다시 설치해야 이름·아이콘이 바뀐다(특히 iOS).
- 시스템 splash → 시작 화면은 첫 장면을 splash와 같게(마크만 중앙, 32% × 240dp ≈ 77px) 맞춰 이어진다. splash 아이콘 크기는 기기·런처마다 달라 근사치이며, 실기기 확인 필요.
- 아이콘 속 심볼을 줄인 만큼 홈 화면 아이콘의 심볼도 작아진다(같은 파일). iOS는 any 아이콘(40%)을 쓴다.
- 캔버스 배경 `#161616` 대신 앱 Midnight `#0E0F11`(한 색 이어짐). 대기 문구는 영문 UI 규칙으로 "Just a moment".
- Backend 인계 없음. apple-touch-icon·iOS startup image를 추가하려면 인증 허용 목록(`lib/oidc/auth.mjs`) 변경이 필요 → Codex.

## 배포 후 수정 (2026-10-24, 사용자 실기기 확인)

- 증상: 대기 중 시작 화면 전체(마크 이동·이름 상승)가 처음부터 다시 재생됨.
- 원인: Home 로딩 단계마다 시작 화면이 새로 마운트됨(첫 HTML → 코드 로딩 fallback → 데이터 로딩 → 페이드 cover). 새 요소는 CSS 애니메이션을 0부터 시작.
- 수정: 모든 지연에서 `--launch-e`(첫 시작 화면 이후 경과 시간)를 빼고, 나중에 마운트된 복사본은 `useLayoutEffect`로 첫 복사본의 timeline에 맞춤 → 모션은 한 번만. 대기 중에는 마크 회전만(점 맥동·문구 숨쉬기 제거).
- 검증: `ux20` 테스트가 Home 코드를 1.2s 늦춰 재마운트를 재현하고 매 프레임 감시(이름이 다시 사라지거나 마크가 다시 커지면 실패). 수정을 끈 빌드에서는 실패, 수정 후 통과. 회귀 ux14/15/18/19, 단위 527개 통과.

## 2차 요청 (2026-10-24)

1. 헤더 아이콘(사용자 표시): Y → Moment 마크 타일(`#1A1C20`, 마크 56%). `public/favicon.svg`도 같은 그림(같은 파일명).
2. Next Actions 카드 밀도: 제목 → 다음 행동 약 18px → 약 10px. 카드 내부 gap 8→4px, 첫 행 텍스트·체크 원을 6px로 올림,
   ⋯ 버튼 44px 상자를 4px 위로. 44px 터치 영역은 유지, 서로 겹치지 않음(UX-19 테스트 기대값 15–21 → 5–11px, 큰 글자 겹침·⋯/체크 순서 검사 통과).
3. 버그(사용자 보고): 텍스트 입력 후 뒤로가기로 키보드를 닫으면 하단 탭바가 떠 있음.
   원인: 탭바가 다시 올라오는 0.15s transform 도중 `visible-navigation.tsx`가 위치를 재서, transform을 잘림으로 보고 그만큼 올림(다른 이벤트가 없으면 그대로 고정).
   수정: transform을 뺀 위치로 측정 + `transitionend`에서 재측정. `ux13-visible-navigation` 테스트에 키보드 열기→닫기 3회 검사 추가(수정 전 84px 떠 있음 재현, 수정 후 8px).
