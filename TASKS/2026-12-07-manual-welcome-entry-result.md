# Codex Result Report — manual-welcome-entry

## Outcome
- 상태: Completed
- Removed returning-guest root auto-redirect; welcome title, explanation and actions render immediately. Verified and activated in both existing Workers.

## 변경 파일
- Guest public entry retains only display/motion preferences, never navigates automatically.
- Landing core text/actions have no arrival fade/blur/clip; decorative loop/reduced modes unchanged.
- UI rules and source/browser regressions cover explicit entry and stored record continuity.

## 검증 결과
-15/15 source tests pass, including existing welcome/setup/translation/CSS checks and new no-auto-redirect preference/data assertions.
- Types/docs, personal build and friends build/bundle pass.
- Actual friends browser320Large/390/430system-reduced/1440: headline, explanation and actions opacity1, no animation/filter/clip; returning marker never bypasses root after delayed script/reload. Explicit guest entry creates/checks one habit, returns to welcome without auto-skip, and preserves its record on explicit reentry. JavaScript-disabled root keeps copy and links visible.390 rendered screen reviewed.
- Local UI polish, spacing and design audits all pass; remote UI runs both success.

## 완료조건 판정
- [x] Scoped fix, explicit links and existing data retained.
- [x] Final browser gates and both existing Worker activations.

## 가정
- This is a first-screen timing/manual-entry fix; broader visual redesign is deferred.

## 잔여 위험
- Physical iOS in-app browser verification not claimed.

## 외부 영향과 승인
- Existing personal/friends deployments authorized in session. No new resources/schema/permissions/private record writes or data copying. Secrets not stored; additional approval unnecessary.

## 후속 작업
- None. Proof-only successor stays on task branch; release refs retain tested runtime source.

## Actual activation proof
- Runtime source `25360bd6cc98fb06e0073aaf9da69ee8c0c0812c`, same tested source promoted atomically without force to both existing release refs.
- Personal run47750468236/job146401879289: success,883/883; existing migration history, Secret/D1, activation and private-access steps success. Activated Worker `6a3d2763-af55-409c-b138-77e003ce7983`.
- Friends run47750467566/job146401877536: success,7/7; no pending migrations, bundle pass. Activated Worker `39da635f-1b1b-4b8f-95c7-36e592ced07f`.
- UI personal run47750468515/job146401880481 and friends run47750467657/job146401877293: success, polish/spacing pass.
- Entry script is already served no-store; guest SW excludes root/entry script, so no cache or record clearing required. Direct guest/authenticated application routes preserved.
- No personal record copying/private test writes, new resources/schema or permissions. Actual proof through Actions; no physical Safari/real OAuth claim.
