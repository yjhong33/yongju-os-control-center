# Deeper insights: 핵심 습관 · 고비 예측 · 습관 유형 (+ 골든 타임 handoff)
Status: Completed (frontend) · Owner: Claude · Requested by: owner 2026-12-07 ("저런 기능 있으면 좋겠는데 만들어서 추가해줘")

From the promo boards the owner wanted real features. Built from the existing insights record (no route, schema or auth change):
- 핵심 습관 (자리잡는 습관 sheet): the habit whose kept days lift the others most — network of links (%p), kept vs missed
  completion of the others, one fixed sentence. Locked until a habit has 3 kept and 3 missed days; "no clear keystone" under 10%p.
- 고비 예측 (다시 돌아오는 힘 sheet): share of tries kept on each streak day (rest days neither break nor extend), the hard day
  (lowest share among days with ≥ 3 tries), and habits whose next try is that day. In-app only; no push notifications.
- 습관 유형 (new rail topic + sheet): five 0–100 scores (꾸준함, 이어가기, 회복력, 주말, 최근 7일), type named by the top two,
  recorded days / longest streak / completion. Opens after 14 recorded days; always whole record (no period chips).
- 골든 타임: calculation and panel ready; waits for `record.checkTimes` (TASKS/2026-12-07-golden-time-check-times.md).

Associations only; no model call; sentences are fixed templates. Pure logic: `lib/personal-os/deep-insights.mjs`.

Verification: `tests/personal-os-deep-insights.test.mjs` (7) + existing insights tests pass; tsc clean; build; ui-polish (now
also opens 자리잡는 습관 and 습관 유형 sheets), ui-spacing and design audits pass; screenshots 320/390/430 ko and 390 en with
24 seeded days. insight-editorial-flow / insight-trend-swipe / local-insight-interaction fail identically on unchanged
`origin/codex/mobile-deploy` (pre-existing). Known follow-up: several older Korean-only strings in the insights panel in the
English edition (달성률 추이, 연속 기록, 다음 실험 제안 …).
