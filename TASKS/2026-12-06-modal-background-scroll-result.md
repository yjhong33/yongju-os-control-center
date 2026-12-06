# Codex Result Report — modal-background-scroll

## Outcome
- 상태: Partial
- Reproduced underlying document scrolling on backdrop wheel. Added native-modal document/body lock and overscroll isolation; final verification and rollout in progress.

## 변경 파일
- Expressive CSS: root/body overflow hidden while any `dialog:modal` exists; contain dialog overscroll; stable root scrollbar gutter. Automatic nested/close/unmount cleanup, without changing inner scrolling or touch handling.
- New actual-browser modal regression: backdrop/both boundaries/nesting, original opening position, unlock, long-content touch scrolling and layout stability.
- Editorial flow fixture: move only synthetic bootstrap project period around current date; fixed historical end otherwise causes422 before UI checks.
- UI rules/task/result.

## 검증 결과
- Before fix, actual390 browser backdrop wheel changes document scroll (regression fails).
- Types/docs/build pass; English/CSS gates5/5 pass.
-390 modal regression pass. Calendar390 swipe/reader and320Large last-line/safe-area/native-scroll tests pass.
- Full viewport sweep, editorial flow and shared UI audits pending.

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
