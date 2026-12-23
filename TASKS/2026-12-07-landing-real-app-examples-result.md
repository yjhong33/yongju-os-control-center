# Codex Result Report — landing real app examples

## Outcome
- 상태: Partial
- Replaced independently authored story illustrations with the actual Home checklist, PatternRecordExplorer and recovery panels. Explicit sample labels and frozen fictional source; interactive checks are memory-only. Local verification complete; existing Worker activation pending.

## 변경 파일
- Shared HomeHabitChecklist extracted without changing guest-home actions; sample view supplies only a check callback.
- LocalInsights opt-in previewTopic filters actual example sections without auto-scrolling the introduction; default account/local rendering unchanged.
- StoryAppPreview composes production styles/components and existing synthetic records. Removed unimplemented automatic next-round claims/illustrations. Story swipe yields to interactive preview.

## 검증 결과
- Types/docs and12/12 focused source tests pass; personal/friends builds and friends bundle pass.
- Actual friends browser390ko/320koLarge+reduced/430en/1440en+reduced passes memory-only habit checks, real gauge, exact daily model readout, keyboard and native touch date inspection, weekday tab and recovery panels, no story-swipe conflict, no API calls/browser errors/device writes; setup remains reachable. `/tmp/landing-examples-browser-final.log`. Screens in friends `.sites-runtime/landing-app-examples`, reviewed390all/320Large/1440.
- First browser found a real page-turn scroll retention issue and inherited full-root minimum height. Fixed with synchronous intro scroll reset and content-fitting preview frame; final browser confirms title starts at0 and preview height stays content-sized.
- Guest setup/home regression320Large/390/430en/1440 passes name/theme/check/reload, failed-save retry and edit/missed actions. Account390ko/320koLarge/430en regression passes reflection edit/save/date/card/pulse behavior. Local polish/spacing/design audits pass. Their shared account surfaces are unchanged by the subsequent intro-only scroll/frame fix; final CI audits will run again.
- Product runtime tested atc804b70. Following changes only strengthen browser assertions and update UI rules/report; no runtime difference. Physical Safari/live OAuth not claimed.

## 완료조건 판정
- [x] Real component examples with isolated sample input.
- [ ] Final verification and existing Worker activations.

## 가정
- Owner means the three pre-setup app examples; accepted first welcome and setup sequence are preserved.

## 잔여 위험
- No live OAuth/physical Safari claim.

## 외부 영향과 승인
- Both existing Worker rollouts authorized in the session. No schema/new resources/private record copying/auth bypass or additional permissions.

## 후속 작업
- Verify final source and activation, record proof.
