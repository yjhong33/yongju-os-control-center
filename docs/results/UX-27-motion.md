# Result Report — UX-27 모바일 모션

## Outcome

- 상태: **Completed**(frontend). 배포하지 않음.
- 한 줄 결과: 화면 블록과 카드가 차례로 떠오르고, 하단 탭 표시가 누른 탭으로 바로 미끄러지며, 누름·대화상자·알림·화면 이동에 반응 모션이 생겼다. Curlio 시작 화면은 그대로다.
- 기준: `origin/codex/mobile-deploy` `4425033` · TASK: `TASKS/2026-11-06-ux-27-motion.md`

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/components/v2/motion.css` | 모션 토큰과 규칙(신규) |
| `app/components/v2/tab-bar-swipe.tsx` | 하단 탭 표시 측정·즉시 이동 |
| `app/components/v2/nav-progress.tsx` | 화면 이동 진행 막대(신규) |
| `app/layout.tsx` | import 1줄, overlay root에 NavProgress |
| `tests/ux27-motion.browser.mjs` | 신규 검증 |
| `docs/design/DESIGN_SYSTEM.md` | Motion 항목 갱신 |

## 모션 목록

| 순간 | 모션 | 길이 |
|---|---|---|
| 화면 열림 | 상단 블록이 12px 아래에서 차례로 떠오름(45ms 간격) | 420ms expo-out |
| 카드 목록(Next Actions·Projects·목록 행) | 10px + 97% 크기에서 차례로 등장. 스와이프 패널 안은 정지 | 380ms |
| 섹션 펼침 | 패널이 떠오름, 화살표 탄성 회전 | 300ms / 260ms |
| 하단 탭 | 표시가 누른 탭으로 즉시 이동(Midnight 캡슐, Light 상단 초록 선), 아이콘 한 번 튀어 오름 | 460ms spring / 520ms |
| 누름 | 90ms에 눌리고 놓으면 탄성 복귀. 완료 체크는 초록으로 차며 튐 | 420ms spring |
| 대화상자 | 28px 아래에서 떠오름, 배경 페이드 | 320ms / 240ms |
| 메뉴·알림 | 탄성 열림, 알림은 탭 바 위로 튀어 오름 | 260ms / 380ms |
| 새 작업 버튼(Light) | 회전하며 커짐, 누르면 + 90° 회전 | 460ms |
| 화면 이동 | 상단 2px 막대가 다음 화면이 그려질 때까지 진행 | 최대 10초 |

## 검증

| 명령 | 결과 |
|---|---|
| `pnpm validate:project` | Pass |
| `pnpm exec tsc --noEmit` | Pass |
| `pnpm lint` | 0 errors(기존 경고만) |
| `pnpm build` | Pass |
| `node --test tests/*.test.mjs` | 536/536 Pass |
| `tests/ux27-motion.browser.mjs` | Pass(Midnight·Light 390, reduced motion) |
| `new-task-fab`, `mobile-zoom-tabbar`, `mobile-startup` | Pass |
| `design-audit` | 변경 전과 같은 출력 |

## 한계

- 실기기(iOS Safari·Android 설치 앱)에서 확인하지 않았다. 헤드리스 Chrome 에뮬레이션만 수행.
