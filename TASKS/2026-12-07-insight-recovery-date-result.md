# Codex Result Report — recovery/date clarity

## Outcome
- 상태: Completed
- Wet-weather calendar marker explained and labelled. Pattern date rail initially selects/centers today. Recovery and hard-day share one collection/chapter with actual return arc and axis-labelled streak-day bar chart, retaining real data/gates and legacy links. Verified locally and activated in both existing Workers.

## 변경 파일
- PatternRecordExplorer centers via relative rendered geometry converted to layout units, synchronous first placement and resize handling, today selection with safe no-today fallback.
- Shared StreakContinuationChart plots actual streak positions/rates/counts, no invented calendar dates or interpolation,0/50/100 guides and labelled streak-day axis. Existing viewport autoplay/reduced handling.
- One recovery card and detail contain both metrics; prior hardday URL maps to recovery. Project-period caption, risk/day/case labels and log-tab alert retained. Flat/no-risk data still draws available observations.
- Wet-weather legend and accessible day labels retain day drill-in. No API/schema/read/write change. Explicit upstream golden-time withdrawal preserved.

## 검증 결과
- Types/docs/build pass;13 focused source gates pass. Initial browser390ko/320Large/430en/1440en passes today selection/visibility/reentry, keyboard/date selection, unified card/detail and old link, exact observation count, weather legend/day sheet, no overflow/browser errors. Final personal browser390ko/320Large+reduced/430en/1440en+reduced also passes, with settled captures (real 94% return arc and distinct streak-day values/axes) reviewed390/1440 and320date. New plots follow existing viewport start/reduced controls, and title remains fully visible after arrival. Friends build and bundle pass; same full four-case browser also passes on the friends build, plus local API-free insight Escape/focus/gate/320Large browser. Both existing Worker activations verified.
- Local spacing/design audits pass. First polish run overlapped an asset rebuild and timed out on a sheet after blank screens; rerun against immutable final build passes (`/tmp/recovery-date-polish-final.log`). The existing broad editorial browser's expected overview count is updated6→5; it is not claimed as a new full pass.

## 완료조건 판정
- [x] Explanation, initial today, combined true graphs implemented.
- [x] Final checks and both existing Worker activations.

## 가정
- The marked bottom-left blue/purple item-calendar dot is precipitation (rain/snow), independent of completion. Red top-right dots are stored miss metadata, not the indicated weather dot.
- Streak-day aggregated rates use consecutive practice position on x, not a fictitious calendar date. Real project dates are shown separately.

## 잔여 위험
- Physical Safari/live OAuth not claimed. Synthetic DB/Chromium fixtures only.

## 외부 영향과 승인
- Existing two Worker rollouts authorized in session; no new resources/permissions/private copying/migrations. Golden-time task was explicitly withdrawn in the latest upstream owner handoff and remains unimplemented.

## 후속 작업
- None. Proof-only successor stays on task branch, without another runtime rollout.

## Tested source
- Runtime verified at6c03cfe. Subsequent commits update test overview count/report only; both final builds and browser proofs remain valid for the same runtime. No golden-time/server-field implementation.

## Actual activation proof
- Same runtime verified at6c03cfe, final release source `34cb12e34ac76c0eaea46cfca7b92562e62d9dd0`, promoted atomically without force to both existing release refs. Preserves upstream3e40a3c and its golden-time withdrawal, sheet title opacity, habit-type and log alert work.
- Personal run47942845092/job147060535773: success,891/891; migration history, Secret/D1, activation and private-access steps pass. Worker `1ad95fb5-d07a-43e2-8352-75521550a983` activated for this source.
- Friends run47942844440/job147060534070: success,7/7; bundle passes, no migrations to apply. Worker `951c952f-dc4e-4ab2-97fc-bcaedc4ed666` deployed.
- UI personal run47942844735/job147060535598 and friends run47942844419/job147060536798: success, polish/spacing pass.
- No schema/new resources/permissions, private-record copying or auth bypass; physical phone/live OAuth not claimed. No checkTimes API field introduced because the owner explicitly withdrew that feature in upstream handoff.
