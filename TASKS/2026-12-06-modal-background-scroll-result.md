# Codex Result Report — modal-background-scroll

## Outcome
- 상태: Partial
- Reproduced underlying document scrolling on backdrop wheel. Added native-modal document/body lock and overscroll isolation; final verification and rollout in progress.

## 변경 파일
- Expressive CSS: root/body overflow hidden while any `dialog:modal` exists; contain dialog overscroll; stable root scrollbar gutter. Automatic nested/close/unmount cleanup, without changing inner scrolling or touch handling.
- New actual-browser modal regression: backdrop/both boundaries/nesting, original opening position, unlock, long-content touch scrolling and layout stability.
- Legacy editorial flow is not a valid gate for the current app: bootstrap period has expired and it still expects actual-data wave attributes and old swipe ownership. Exploratory fixture/assertion changes were discarded; preserve the owner-approved fixed artwork and current chart interaction. Targeted modal regression covers the relevant close/return/grip behavior.
- UI rules/task/result.

## 검증 결과
- Before fix, actual390 browser backdrop wheel changes document scroll (regression fails).
- Types/docs/build pass; English/CSS gates5/5 pass.
-390 modal regression pass. Calendar390 swipe/reader and320Large last-line/safe-area/native-scroll tests pass.
- Full viewport modal sweep passes390/320Large/430English/1440. Shared spacing/design pass; polish retry pending after a transient entrance-frame header check under concurrent load. Grip regression pending.

## 완료조건 판정
- [x] Background scroll isolation scoped to native modal lifetime.
- [ ] Final checks and both existing Worker activations.

## 가정
- Lock the underlying screen; preserve scroll needed to read active detailed content.

## 잔여 위험
- Headless Chromium touch fixtures do not constitute a physical Safari device check.

## 외부 영향과 승인
- Both existing personal/friends rollouts authorized in session. No new resources, schema, permissions, private record writes or personal-data copying.
- 비밀값: 저장하지 않음. 필요한 추가 승인: 없음.

## 후속 작업
- Finish verification/activation and record actual evidence.

## Owner follow-up: touch scroll highlight
- Same active task now includes habit rows painting pressed/hover fills during touch scrolling. Restrict those fills to fine mouse pointers, preserve keyboard focus and real tap navigation. Prewarm on mouse down or committed click, not touch down.
- Dense12-habit fixture exercises synthesized hover/active under touch media, held finger, actual vertical scroll with unchanged route/no sticky fill, and real tap/Enter navigation. Prior built CSS fails synthesized-state test with `rgb(40,58,65)` instead of transparent. Initial real Chromium gesture alone does not reproduce Safari's synthesized state; no physical Safari check claimed.
- Touch patch types, English/CSS5/5 and docs pass; final build/browser/audits/rollout in progress. Previous background isolation390/320Large/430English/1440, grip and friends390 all passed; modal polish retry also passed after initial transient arrival-frame check.

## Final touch verification progress
-390/320Large/430English pass dense-row touch intent and genuine tap navigation alongside background lock/nesting/restoration/inner scroll.1440 keyboard case passed in isolated recheck after waiting for the close history traversal before testing unlocked scroll.
- UI audit now waits for the actual notes sheet entrance animation to finish before checking settled header geometry; retains all original geometry thresholds. Repeated fixed-delay failures showed the entrance transform under load while settled screenshots and targeted geometry remained correct.
- Final runtime build, types, docs, English/CSS5/5, spacing/design and friends build/bundle pass. Only final polish result/friends touch sweep/activation proof pending. No additional product code after8d1045e.
