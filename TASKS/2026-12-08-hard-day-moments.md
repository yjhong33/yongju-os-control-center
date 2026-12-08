# 고비 moments: once-a-day sheet and the pass capsule
Status: Done (2026-12-08) · Owner: Claude (frontend) · Requested by: owner 2026-12-08 ("웅 너가해줘", design canvas A1/A2)

Frontend only, from the record the insights tab already reads (`dropoffCurve`). No route, schema or setting change.

- **A1 sheet** (`hard-day-moments.tsx` › `HardDaySheet`): on the 30 Days screen, when today is the hard day for a habit
  that is still unchecked, a bottom sheet "오늘의 고비" shows "{habit}, 오늘이 N일째예요", the record line
  "지난 기록에서 N일째에 T번 중 B번 끊겼어요." and the streak chart, with 나중에 | 지금 체크 (모두 체크 for several).
  Decided once per visit on the first report; shown at most once per challenge per day (localStorage
  `v2-hardday-seen:<project>:<date>`, older marks pruned; no storage → never shown). Not shown while editing or in
  챌린지 설정; closes itself when the habits get checked elsewhere.
- **A2 capsule** (`HardDayPass`): checking a habit on its hard day shows a dark top capsule "N일째 고비 넘겼어요 ·
  {habit} · 이제 N+1일째로" with a short burst; leaves after 3.6 s or on a tap; unchecking removes it. Live status
  region; no motion and no burst under reduced motion.

Verified: `tests/hard-day-moments.browser.mjs` (seeded hard day; 390 dark ko, 430 light ko reduced motion, 390 en):
sheet text and chart, 44 px actions, 지금 체크 checks the habit and shows the capsule, capsule fits, no second sheet
after uncheck + reload, no sideways scroll, no page errors.

Not in scope: Home (the hard-day data is computed in the challenge screen), lock-screen push (see
`2026-12-08-hard-day-push.md`), native widgets.
