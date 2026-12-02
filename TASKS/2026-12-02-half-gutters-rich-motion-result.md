# Codex Result Report — Culio cards, chapter insights and natural motion

## Outcome

- 상태: Completed. Personal source `e580b6ddaa923a044c0ac9356808034a0d4ffbe9` is activated and verified; friends remains untouched.
- Half horizontal page gutters, restored Home two-column projects, mineral gradient cards with actual completion percentages, expressive motion, single-date record selection, bookmark chapters and an insight preview/detail collection. Rain now uses individually phased droplets instead of a stripe texture.
- Delivery scope: personal app only. The owner explicitly excluded friends deployment; `claude/friends-edition` / curlio are not updated.

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `expressive-motion.css`, `surface-motion.tsx`, app shell | Shared 8/18px gutters, synchronized safe-area/zoom bleed, richer route/viewport/press/chart/disclosure motion |
| Calendar/attention styles | Replace offsets coupled to the old 16px gutters; retain native scrolling and safe edge insets |
| Project cards/facts/progress | Saved-colour mineral gradients, actual task/daily habit percentages, unknown denominators, Home two-column collection |
| `thirty-days-screen.tsx`, Personal OS styles | One selected date; request/save refresh isolation; block stale-day writes while loading; move bookmark tabs under the scene and remove duplicate header progress cells |
| `record-wave.mjs`, `record-wave.tsx`, discovery | Grain/blue wave from actual closed daily values, with unknown dates left as gaps |
| `insight-explorer.tsx`, insight panels/report/rates | Native sideways topic collection; one representative graphic and short copy; focused native-modal details; history/Back/Escape and habit drill-in return |
| `rain-particles.tsx`, Home hero/styles | Stable varied positions, depth, length, width, phase, speed and wind/sway; 40 rain / 54 storm drops; CSS-only animation |
| Tests, design docs and UI review rules | Calculation, paint bounds, gestures, date races, progressive disclosure and weather-state evidence |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm exec tsc --noEmit` | Pass | Final runtime source |
| `pnpm validate:project` | Pass | Project documentation |
| English/CSS/wave focused unit tests | Pass | 7/7, including 2 new closed-day/gap/bounds cases |
| `pnpm build` | Pass | Final production personal bundle |
| `tests/insight-editorial-flow.browser.mjs` | Pass | 10 ko/en viewport/text-size cases; Home → Insights → native chapter → Habit → Back; modal bounds, bookmark position, actual native horizontal touch, browser Back, private habit drill-in return, chart ownership, primary swipes, drafts, full bleed and reduced motion |
| `tests/home-card-consistency.browser.mjs` | Pass | 320/390/430/1440 ko/en and 320 Large; two-column Home, full-width Projects, gradient/anatomy/insets, 4/6 = 67%, live habit 0 → 33 → 0% |
| `tests/half-gutters-motion.browser.mjs` | Pass | Eight routes, 8px / 18px padding, asymmetric safe areas, actual dynamically observed surface playback and app/system motion cancellation |
| `tests/habit-date-selection.browser.mjs` | Pass | Separate today/yesterday checks/reflections; rapid delayed responses, reload, late save refresh and failed cached refresh retain the chosen date |
| `tests/weather-rain.browser.mjs` | Pass | 40/54 drops; varied position/length/speed/delay/wind/angle, actual movement, no repeating stripe background or page overflow, clear and motion-reduction states |
| Polish / spacing / design browser audits | Pass | Final chapter source passes 13-route style/inset checks; final rain source also passes polish. Added exact existing author citation to the names allowlist, not product-copy exemptions. |
| Guest-only local explorer suite | Not applicable | `/guest` is intentionally absent from the personal build. The new suite requires an explicit locally built friends edition; friends delivery is outside the owner's current scope. |
| Visual review | Pass | Synthetic mobile/desktop/large-text fixtures; chapter overview, detail, selected date, Home cards and independent rain screenshots in ignored runtime outputs |

## 완료조건 판정

- [x] Halve shared outer horizontal gutters with safe areas and consistent bleed offsets.
- [x] Restore Home two-column projects and show truthful lower-right completion in gradient cards.
- [x] Increase normal motion while honoring explicit accessibility preferences.
- [x] Select one record date and keep loaded records aligned with the last tap.
- [x] Remove duplicate header sticks and promote bookmark-like chapter tabs.
- [x] Replace the long insight stack with topic previews and focused details without deleting graphs, records or next-cycle planning.
- [x] Replace uniform rain stripes with independently varied, naturally drifting droplets.
- [x] Keep friends deployment excluded.

## 가정

- The percentage on a habit card means today's completed/scheduled habits; a goal card means actual completed/total tasks. It never means elapsed days. Missing denominators show a dash.
- Existing matching tree/mountain assets and data graphics supply the reference tone; no new image-generation dependency or decorative statistical values.

## 잔여 위험

- Chromium mobile emulation is verified; a physical iOS Safari session is not available here. Native dialog/disclosure fallbacks remain functional without discrete interpolation.
- Direct live signed-in inspection is restricted by the environment proxy; exact-source CI, activation and access-check logs are used for release proof.

## 외부 영향과 승인

- Established personal Worker deployment only. No friends branch push/deployment, main merge, new API/schema/resource/cost/permission, real record deletion or external messages.
- Test record writes are confined to isolated D1 fixtures. 비밀값 저장: 없음. 추가 승인: 없음.

## 후속 작업

- Record the exact-source personal deployment and automatic audit result. Friends remains at its previous source.

## 배포 증거

- Personal deployment run `46985552178`, job `143838168976`: success; 854 tests / 854 pass / 0 fail.
- Activated Worker version `cb680c88-cf3d-4a3a-b0aa-81c44dd802e1` for exact source `e580b6ddaa923a044c0ac9356808034a0d4ffbe9`. Secret/D1 binding checks, activation and private-access checks all succeeded.
- Automatic UI audit run `46985552278`, job `143838169126`: success; polish and 13-screen spacing audit passed.
- App: https://yongju-os-private-trial.yongju5138.workers.dev/
- Remote friends branch remains `ad0c7f693cfd43500c648278f56678fa9b964085`; no friends deployment was requested or triggered.
- The owner's standing request to always announce deployment completion is recorded in `docs/MOBILE_DEPLOY.md`. This evidence/notification-policy update is documentation only; the deployed runtime source above is unchanged.
