# Codex Result Report — Habit detail typography and spacing

## Outcome

- Status: Implementation verified; personal activation pending.
- Habit title restored to historical 22px / 28px, scoped only to habit detail. Current font family/weight retained.
- Reclaimed 12px of gauge-to-label whitespace without scaling or reshaping the gauge. Index → stage → explanation gaps increased exactly 20%, from 2px to 2.4px.
- Forecast caption-to-chart whitespace reduced by 10px for values within 0–80, by 4px for higher actual/forecast values. Score/date/guide geometry, actual and conditional paths remain unchanged.
- Companion first-viewport fix preserves Large text/target scaling while shortening only the empty landscape consistently across both project tabs.

## 변경 파일

| File | Purpose |
|---|---|
| landscape-design.css | Habit-only title and growth spacing |
| thirty-days-item-insights.tsx | Identify unused upper chart room from actual/forecast values |
| habit-detail-rhythm.browser.mjs | Low/high-score geometry, paragraph spacing, no collision/overflow in ko/en, narrow/desktop and Large |
| expressive-motion.css / insight-first-viewport.browser.mjs | Large first-viewport scenic height normalization and safe-area coverage |
| UI rules and task records | Preserve requested typography and spacing decisions |

## 검증 결과

| Check | Result |
|---|---|
| Project validation / TypeScript / production build | Pass |
| Habit geometry | Pass: 20 low/high-score cases at 320/390/430/1440 ko/en plus 320 Large ko/en; 22px title, 2.4px gaps, compact outer space, no arc/label or caption/paint collision, solid actual / dashed conditional curves and no overflow |
| Three UI audits | Pass: polish 8 screens + menus/dialog/sheet; spacing/design 13 screens × retired appearance settings |
| First viewport | Pass: 390/430 ko/en plus 390 Large ko/en, safe areas and standalone clearance; CTA-to-dock 35.7px default / 27.1px Large on 390 |
| CSS design units | Pass |

Screenshots reviewed at 320/390 with low/high scores; synthetic records only. Logs: `/tmp/habit-rhythm-{browser,viewport,polish,spacing,design,types,docs,build,css}.log`.

## 완료조건 판정

- [x] Historical habit title size restored
- [x] Outer spaces reduced; both paragraph gaps increased 20%
- [x] Final geometry/browser/UI checks
- [ ] Personal activation and owner notification

## 가정

- “20%” applies to the two existing paragraph gaps; gauge/score/stage sizes stay unchanged.

## 잔여 위험

- Headless Chromium emulation; physical iOS and signed-in production-data review not claimed.

## 외부 영향과 승인

Existing personal Worker only. Friends excluded; no schema/data migration, new API/cost/permission/publication, or external messages. Browser data are synthetic and isolated.

## 후속 작업

Finish required checks, activate exact verified source and record proof.
