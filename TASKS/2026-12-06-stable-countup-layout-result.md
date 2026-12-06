# Codex Result Report — stable-countup-layout

## Outcome
- 상태: Partial
- Reproduced comparison fraction drifting24.27px during count-up on the previous built UI. Fixed right alignment and CSS-unit width reservation; verification/deployment in progress.

## 변경 파일
- `editorial-motion.tsx`: reserve computed layout width rather than zoomed/transformed viewport rectangle; restore previous inline width/display styles.
- `expressive-motion.css`: anchor comparison number and record fraction on the right throughout count-up.
- `countup-layout.browser.mjs`: frame geometry regression, actual value changes, cleanup, reload, Large/English and both reduced modes.
- UI rules: record stable comparison geometry requirement.

## 검증 결과
- Before fix: actual browser regression fails at390 with fraction moving24.2656px.
- Types/docs/build pass; English/CSS source gates5/5 pass.
- Final browser sweep and Worker activation pending.

## 완료조건 판정
- [x] Cause reproduced and scoped fix implemented.
- [ ] Final browser sweep and existing Worker deployments complete.

## 가정
- Retain existing number timing, data and comparison design; only stabilize layout.

## 잔여 위험
- Synthetic browser fixtures; no physical-device claim.

## 외부 영향과 승인
- Existing personal/friends deployments authorized in session. No new services, resources, migrations, account data copying or actual record writes.
- 비밀값: 저장하지 않음. 추가 승인: 없음.

## 후속 작업
- Finish verification and record actual activation proof.
