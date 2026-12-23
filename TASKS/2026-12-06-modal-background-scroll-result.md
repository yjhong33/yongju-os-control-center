# Codex Result Report — modal-background-scroll

## Outcome
- 상태: Completed
- Both existing editions now lock background document scrolling during native modals. Habit-rate rows remain neutral during touch scrolling and open only on committed tap/click/keyboard activation.

## 변경 파일
| 파일 | 변경 목적 |
|---|---|
| `expressive-motion.css` | Root/body overflow lock while any native modal exists, dialog overscroll containment, stable desktop scrollbar gutter. Native inner scrolling retained; automatic cleanup on close/unmount and nested modal support. |
| `personal-os.css` | Restrict habit-row hover/active fills to fine mouse pointers. Keyboard focus remains. |
| `item-rates.tsx` | Warm habit data on mouse down or committed click, not touch-down during scroll. Existing href and return context retained. |
| `modal-background-scroll.browser.mjs` | Dense12-habit actual touch/wheel regression: backdrop, boundaries, nesting, original position, unlock, long body scroll, grip animation, held touch, synthesized hover/active, scroll/no navigation and real tap/Enter. |
| `ui-polish-audit.browser.mjs` | Wait for actual notes sheet entrance completion before settled geometry checks, preserving original thresholds. |
| UI rules/task/handoff | Preserve both owner corrections and activation evidence. |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project`, `pnpm exec tsc --noEmit` | Pass | Final runtime/docs valid. |
| `pnpm build` | Pass | Final runtime built, generated history noise excluded. |
| English/CSS source gates | Pass |5/5. |
| New modal/touch suite | Pass |390ko/320Large/430en/1440; desktop recheck waits for actual close history traversal before unlocked-scroll assertion. Genuine tap/Enter works, scrolling does not navigate or paint rows. |
| Friends build/bundle +390 suite | Pass | Same product code and full modal/touch/grip assertions. |
| Calendar390 | Pass | Actual swipe, bounds, cancellation, taps, native scroll and reader behavior retained. |
| Notes320Large bottom | Pass | Final expanded line,44px controls, safe area, touch scroll and exact-day drill-in retained. |
| UI polish/spacing/design | Pass | Final local gates and both remote UI runs. |
| Personal server CI | Pass |881/881, activation/protection verified. |
| Friends server CI | Pass |7/7, bundle and activation verified, no pending migrations. |

## 완료조건 판정
- [x] Background is fixed while any native modal is open; inner content remains scrollable.
- [x] Nested/close/grip/navigation cleanup and original return position maintained.
- [x] Habit touch scrolling never paints a selected-looking row; genuine tap/Enter still navigates.
- [x] Same tested runtime activated in both existing Workers.

## 가정
- Owner's first correction refers to the underlying screen; keep necessary scrolling inside active detailed content.

## 잔여 위험 / 검증 범위
- Headless Chromium touch and synthesized hover/active states do not constitute a physical Safari check.
- Old editorial-flow test has expired bootstrap dates and retired actual-data wave/swipe assertions. Exploratory changes were discarded; the final relevant open/close/grip behavior is covered by the dedicated new regression. Owner-approved decorative artwork and chart interaction were preserved.
- Before fix: backdrop wheel changed root scroll. Under touch media, forced hover/active painted `rgb(40,58,65)` instead of transparent. Initial Chromium real touch alone did not reproduce Safari's synthesized state; this distinction is retained.
- Initial concurrent audits sampled sheet entrance translation; audit now awaits its real finite animation rather than relaxing geometry limits. Close test awaits history traversal before testing restored page scroll.

## 외부 영향과 승인
- User authorized both existing personal/friends rollouts in session. No new services, resources, schema, permissions, real private-record test writes or personal-data copying.
- 비밀값: 저장하지 않음. 필요한 추가 승인: 없음.

## 실제 배포 증거
- Runtime source `ffe84e7f5b36527e8e6edd2d6cd18b03d1e2e061`, promoted atomically without force to both existing release refs. Final runtime product code unchanged after8d1045e; successors finalized test readiness/docs.
- Personal run47674308179/job146160419295: success,881/881. Existing migration history, Secret/D1, activation and private-access steps all success. Activated Worker `4a7294a5-da64-43ab-8012-163a463696eb`.
- Friends run47674308231/job146160419308: success,7/7; no pending migrations, bundle pass. Activated Worker `92a1a7f3-a5a0-436b-b2a5-91d441c0348b`.
- UI personal run47674308270/job146160419585 and friends run47674308413/job146160419664: success, polish/spacing pass.
- Actual activation proof through Actions; no physical-device/private-session claim.

## 후속 작업
- None for the authorized corrections. Proof-only successor stays on task branch; no repeated runtime rollout.
