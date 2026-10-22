# Codex Result Report — UX-13

## Outcome
- 상태: Partial — implementation, local verification and approved deployment complete; actual user-device confirmation pending.
- User screenshot confirms labels clipped on Android home while project page shows complete navigation. Previous UX-12 Chromium success did not establish a real-device fix.

## 변경 파일
- visible-navigation.tsx: measure actual bar bottom against visualViewport; compensate only actual clipping on resize/scroll/pageshow; preserve keyboard and pinch zoom, clean up listeners.
- v2.css/app-shell.tsx: mount shared correction and add measured lift to existing safe-area bottom.
- projects-screen.tsx/mobile-navigation.mjs: exact legacy title display alias Lam Onboarding → LAM Onboarding in list/detail. Stored data and extended custom titles unchanged.
- tests: numeric geometry + built Worker browser coverage.

## 검증 결과
- pnpm validate:project: Pass.
- pnpm exec tsc --noEmit: Pass.
- node --test tests/*.test.mjs: Pass 470/470, 0 fail.
- targeted eslint and git diff --check: Pass.
- pnpm build: Pass; data-free private shells prepared.
- UX-13 browser: Pass 360/390/430, synthetic owner and isolated D1, installed headless Chrome.
- Explicitly injected visualViewport 64px shorter than layout viewport (not real OS occlusion): top/middle/bottom scroll, offsetTop, resize and restoration; exact title list/detail, stored title unchanged.
- Screenshots: .sites-runtime/ux13/project-{360,390,430}.png (local only). 360 image visually inspected.

## 가정과 잔여 위험
- Visible/layout viewport mismatch is a candidate mechanism supported by clipped screenshot, not a confirmed root cause on the user's device. The adjustment is measured, not a guessed device-specific fixed offset.
- Native host drawing over content without exposing visualViewport occlusion cannot be detected by this correction. Actual Android installed-app verification remains required.
- No claim of real-device success. No user data writes, schema/auth changes, external messages, new resource/cost/permissions. Existing approved private Worker deployment only.

## Deployment evidence
- Release deafff72f735f74c7f2ba630497a835897283f7a; GitHub Actions 39723708429 success.
- CI 470/470 tests, build and private gates passed.
- Worker 48066a16-c5b2-4f94-8a5d-783bb35680ee uploaded/deployed 2026-10-22 13:44 KST.
- URL https://yongju-os-private-trial.yongju5138.workers.dev/ ; fresh anonymous GET 303 (auth boundary retained).
- No authenticated production UI or real Android success claimed. User should reopen/reload existing app and compare home top/middle/bottom.
