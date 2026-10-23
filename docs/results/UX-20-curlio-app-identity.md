# UX-20 결과 — 설치형 앱 정체성: Curlio

2026-10-23, Claude Code. TASK: `TASKS/2026-10-23-ux-20-curlio-app-identity.md`.

## 위치

- Branch/worktree: `claude/UX-20-curlio-app-identity`, `/Users/ray/Documents/ClaudeProjects/yongju-os-claude-ux20`
- 기준: `claude/UX-19-cards-mail-confirm-start` `dab2ea6`. UX-19 브랜치는 변경하지 않음.

## 바뀐 것

| 위치 | 이전 | 이후 |
|---|---|---|
| 설치 이름 (manifest `name`/`short_name`, iOS `apple-mobile-web-app-title`, `<title>`) | YH manager | **Curlio** |
| 홈 화면 아이콘 `public/app-icon-{192,512}.png`, maskable 2개 (같은 파일명) | YH | Moment 마크 `#E39A5B` on `#0E0F11` (any 58%, maskable 47%) |
| 시작 화면 `launch-screen.tsx` | YH 중앙 | Moment 마크 + "Curlio"(Fraunces 외곽선) 정중앙, 하단 "Moment Lab" |
| 모션 (`app/layout.tsx` PAINT_BOOT) | 없음 | 인트로 900ms → Home이 늦으면 대기(궤도 1.6s 반복 + "Just a moment") |

헤더(Y + "Yongju Hong")와 favicon은 그대로.

## 검증

- `pnpm validate:project` 통과, `tsc --noEmit` 오류 없음, 변경 파일 eslint 경고 없음, `pnpm build` 성공.
- `tests/ux20-curlio-start.browser.mjs` PASS: manifest·제목·iOS 제목, 아이콘 4개 서빙 = 저장소 파일, 잠금 정중앙(±1px),
  하단 72px, 인트로 후 이름·하단 표시·대기 문구 없음, 대기 시 문구 표시·궤도 회전, dark / Light 탭 / 동작 줄이기, 이후 Home.
- 회귀 PASS: `ux14-swipe-reopen`, `ux15-launch-home-tasks`, `ux18-home-cards-grants`, `ux19-cards-confirm-start` (이름·잠금 기준으로 기대값 갱신).
- 스크린샷: `docs/evidence/ux-20/start-{dark,light,dark-reduced}-{intro,waiting}.png`.

## 한계·가정

- 실기기 미확인(설치 Chrome 에뮬레이션). 배포 후 기존 설치 앱은 지우고 다시 설치해야 이름·아이콘이 바뀐다(특히 iOS).
- Android 시스템 splash는 마크만, 웹 시작 화면은 마크+이름이라 전환 시 마크 위치가 옮겨 보일 수 있다(아이콘 크기는 OS가 결정).
- 캔버스 배경 `#161616` 대신 앱 Midnight `#0E0F11`(한 색 이어짐). 대기 문구는 영문 UI 규칙으로 "Just a moment".
- Backend 인계 없음. apple-touch-icon·iOS startup image를 추가하려면 인증 허용 목록(`lib/oidc/auth.mjs`) 변경이 필요 → Codex.
