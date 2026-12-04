# Codex Result Report — smooth-insight-scroll

## Outcome
- 상태: Partial — local verification passed; personal deployment pending.
- Previously only below-fold charts scrubbed; initially visible graphs now retain immediate arrival and join reversible motion on scroll. Gauge and forecast added.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| surface-motion.tsx | Initially visible chart participation, 90ms frame-independent exponential follow-through without overshoot |
| expressive-motion.css | Gauge/forecast reveal, gentle landing, reduced motion |
| compact-home-swipe-scroll.browser.mjs | Habit gauge/history regression and settled scroll sampling |

## 검증 결과
- Project/type/build passed. Mobile touch/scroll regressions passed: 390 Korean, 320 Korean Large, 430 English reduced motion, including initial-visible gauge classification and history/forecast rediscovery. All three UI audits passed (8 screens + overlays, 13-screen spacing/design).

## 완료조건 판정
- [x] Broaden initially visible chart coverage; preserve actual/accessible values.
- [x] Final local verification.

## 가정
- Reverse motion follows the existing lower-viewport reveal boundary, without erasing data when content scrolls above the viewport.

## 잔여 위험
- Synthetic Chromium mobile emulation; physical Safari review not claimed.

## 외부 영향과 승인
- Existing personal Worker release only. No new data/schema/permissions. Friends not redeployed for this follow-up.
- No secrets saved.

## 후속 작업
- Verify tests and record deployment evidence.
