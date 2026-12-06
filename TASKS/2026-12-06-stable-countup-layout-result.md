# Codex Result Report — stable-countup-layout

## Outcome
- 상태: Completed
- Reproduced comparison fraction drifting24.27px during count-up on the previous built UI. Fixed right alignment and CSS-unit width reservation; verified and activated in both existing Workers.

## 변경 파일
- `editorial-motion.tsx`: reserve computed layout width rather than zoomed/transformed viewport rectangle; restore previous inline width/display styles.
- `expressive-motion.css`: anchor comparison number and record fraction on the right throughout count-up.
- `countup-layout.browser.mjs`: frame geometry regression, actual value changes, cleanup, reload, Large/English and both reduced modes.
- UI rules: record stable comparison geometry requirement.

## 검증 결과
- Before fix: actual browser regression fails at390 with fraction moving24.2656px.
- Types/docs/build pass; English/CSS source gates5/5 pass.
- Personal and friends actual browser frame sweeps:390Korean initial/reload,320Large,430English,1440English, app/system reduced motion all pass. Slot/fraction/text anchor movement <=1.5px through cleanup, actual animation and final fractions verified. Screens reviewed390/1440.
- Local comparison isolation pass390/320/430. Initial1440 attempt observed unrelated delayed home/calendar/display prefetch under concurrent build/audits; identical1440 assertions passed in isolated rerun, without source/assertion changes. Adjacent cards, values, scroll, API and URL/reload retained.
- UI polish, spacing and design browser audits all pass. Friends build/bundle pass.

## 완료조건 판정
- [x] Cause reproduced and scoped fix implemented.
- [x] Final browser sweep and existing Worker deployments complete.

## 가정
- Retain existing number timing, data and comparison design; only stabilize layout.

## 잔여 위험
- Synthetic browser fixtures; no physical-device claim.

## 외부 영향과 승인
- Existing personal/friends deployments authorized in session. No new services, resources, migrations, account data copying or actual record writes.
- 비밀값: 저장하지 않음. 추가 승인: 없음.

## 후속 작업
- None. Proof-only successor stays on the task branch; release refs retain the tested runtime source.

## 실제 배포 증거
- Same tested runtime source `94ee419b0faaa4a6da628c14d1dc699c14aa3120` promoted atomically without force to existing personal/friends refs.
- Personal run47648576001/job146079156251 success,881/881. Secret/D1, existing migration history, activation and private-access checks all success. Activated Worker `d6d88bf9-4b57-452f-91cc-d09b4a37ef15`.
- Friends run47648575988/job146079155798 success,7/7; bundle check pass, no pending migrations. Activated Worker `95dc6bb0-baf2-4922-b272-6e726363e476`.
- UI personal run47648576067/job146079155960 and friends run47648575962/job146079156045 success; polish/spacing pass.
- Activation proof from actual Actions; no live private-record or physical-device claims.
