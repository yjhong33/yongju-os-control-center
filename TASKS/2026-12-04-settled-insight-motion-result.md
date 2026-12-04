# Codex Result Report — settled-insight-motion

## Outcome
- 상태: Partial — local checks passed; personal activation pending.
- Pattern light starts 88px above target (previously 28px), lands over 1800ms; completed reveals remain fixed when scrolling back.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| surface-motion.tsx | Retain furthest scroll target for cards/charts; preserve progress already played by initial entry |
| expressive-motion.css | Higher, softer endpoint arrival; static wave and breathing unchanged |
| three existing browser regressions / UI rules | Update reverse-scroll expectations to once-only progress and completed-state retention |

## 검증 결과
- Project/type/build passed.
- Combined curve/forecast tests passed in normal/system reduced/app reduced modes, including completed-state retention and full offscreen popup dismissal.
- Popup date/weekday/weather sequence, higher light arrival and fixed recovery percentage passed in normal/reduced motion.
- Shared Home touch/scroll passed at 390 Korean, 320 Korean Large and 430 English reduced motion.
- All three UI audits passed: 8-screen polish + overlays and 13-screen spacing/design.

## 완료조건 판정
- [x] Higher endpoint arrival and once-only progress without rollback.
- [ ] Final checks and personal release activation.

## 가정
- Remove rollback throughout shared scroll motion; a newly mounted route/tab still gets its normal entry playback.

## 잔여 위험
- Synthetic local OIDC/D1 / Chromium mobile emulation; physical iPhone not claimed.

## 외부 영향과 승인
- Existing personal Worker only. No data/schema/auth/resources/permissions changes. Friends unchanged. No secrets saved.

## 후속 작업
- Record final checks and active version proof.
