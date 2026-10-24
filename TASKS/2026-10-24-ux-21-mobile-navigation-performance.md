# TASK — UX-21 mobile navigation and screen-read performance

## Status

- Status: Complete — implementation, final-source validation and existing private Worker deployment verified.
- Owner: Codex (mobile cloud full-stack scope).
- Branch/worktree: `codex/ux-21-mobile-navigation-performance`, `.sites-runtime/ux-21-mobile-navigation-performance`.
- Base: `origin/codex/mobile-deploy` `863bfb99e648c6fd51a01143cc79bea354a9e93c`; integrated current UX-20 source through `095dd5d457a704440ae049a7d7972494de8c5dfb`.

## 1. Goal

Reduce perceived wait after an intentional mobile/desktop navigation action by starting destination JavaScript and safe same-origin reads before route content mounts, while preserving authentication, fresh-read behavior and existing navigation semantics.

## 2. Background and current state

- Main Home starts its screen reads only when its deferred page module loads; Projects starts its API reads after its deferred screen mounts.
- The bottom tab bar supports swipe navigation but waits until touch end before starting route navigation.
- `private-read.tsx` coalesces in-flight requests and hands a primed request to one consumer for up to ten seconds, but settled unused handoffs can remain in memory past that period.
- Existing Next `Link` prefetch and route behavior must remain intact. No performance telemetry or persistent private-data cache exists in scope.

## 3. Inputs and reusable assets

- `app/components/v2/private-read.tsx`, `app/home-reads.ts`, deferred screens, `app/components/v2/app-shell.tsx`, `app/components/v2/tab-bar-swipe.tsx`.
- Existing UX-09/UX-12 swipe gesture behavior and safe, authenticated `/api/*` read contracts.
- `docs/CLOUD_ENVIRONMENT.md`, `docs/MOBILE_DEPLOY.md`, `docs/results/UX-19-deployment.md`.

## 4. User flow

1. The user presses/focuses a primary destination, or begins a clearly horizontal swipe on the bottom tab bar.
2. The app starts that screen's route/RSC and JavaScript prefetch plus only its known local read-only API requests.
3. Navigation proceeds using existing links/router behavior; screen hooks consume the same in-flight request instead of waiting to start it after mount.

## 5. Requirements

- MUST start only on explicit pointer-down/keyboard focus or a horizontal swipe intent; no hover-triggered data reads.
- MUST keep route prefetch same-origin and limited to the chosen primary navigation destination.
- MUST reuse dynamic import targets and `primePrivateReads`/in-flight request coalescing.
- MUST limit prefetch to safe same-origin local reads: Home excludes Google Calendar; Settings excludes Notion, Gmail, Google Calendar, weather/provider state and any mutation; no writes.
- MUST expire and release unused primed promises at their ten-second lifetime; an expired handoff must cause a fresh read when mounted.
- MUST preserve vertical scroll, browser back/forward, Next Link semantics, route auth and loading/error states.
- MUST avoid duplicate first reads when the destination mounts.
- SHOULD start data during a deliberate swipe before touch release, once horizontal direction is established.

## 6. Data and state

- Existing private GETs only. No settled response cache, storage/schema change, user data mutation, or new telemetry.
- Primed requests are one-consumer promises, expire after ten seconds, and are released on consumption, expiry, or a later replacement.

## 7. API and external integrations

- No API contract change. Same-origin authenticated routes only.
- Never prefetch provider-backed Calendar/Gmail/Notion/weather reads.
- No external writes, AI calls, mail operations, credential changes, or data collection tasks.

## 8. Authorization and safety

- Authorized: local implementation, synthetic-fixture browser tests, build and validation. Existing mobile deployment authorization is limited to the dedicated `codex/mobile-deploy` branch and existing private trial Worker; deployment only if the final same-scope code and validation remain eligible under the existing workflow.
- Excluded: main merge, DB migration, resource/permission/cost expansion, real provider sync, live business-data mutation, public exposure.
- Logs/tests must not expose response bodies or private data.

## 9. Errors and retries

- Prefetch failures are consumed by the existing screen hook and shown through its existing loading/error/retry states.
- No custom retry loop. Normal screen retry remains authoritative.
- If route intent is abandoned, a primed handoff expires without retaining settled private data.

## 10. Implementation sequence

1. Add intent-driven route preparation for Home, Projects and Settings, separating module warming from explicitly safe local reads.
2. Start adjacent route preparation after the bottom-tab swipe locks horizontally; leave vertical scrolling unchanged.
3. Fix bounded one-shot priming lifetime and add tests for reuse, expiry and failed reads.
4. Add synthetic browser checks for viewport layouts, duplicate read avoidance, swipe/vertical gesture behavior and no pre-navigation provider reads.
5. Run project validation, TASK test suite and build on the final source; record evidence in `docs/results/UX-21-mobile-navigation-performance.md`.

## 11. Test scenarios

- Pointer-down and keyboard focus warm the intended module/read; no hover-only requests.
- Tapping a link consumes a primed read once with one GET; abandoned primed reads expire and do not become stale cache.
- 390px horizontal swipe starts adjacent-screen preparation before touch end and navigates; vertical scroll does not prepare/navigate.
- 1440px desktop links and 390px mobile navigation preserve route behavior and show no console/runtime errors.
- Calendar/Gmail/Notion/provider reads do not start before actual navigation; no POST/PATCH/PUT/DELETE is issued by prefetch.
- Existing screen failures still expose the existing retry UI.

## 12. Completion

- [x] Intent prefetch improves first destination readiness without changing route behavior.
- [x] Primed request lifecycle is bounded and stale data is never reused.
- [x] TASK browser/unit tests, `pnpm validate:project`, required full test suite and `pnpm build` pass.
- [x] Result, source commit, branch and remaining physical-device verification limit are recorded.

## 13. Out of scope

- Broad settled-data caching, service worker/offline cache, speculative third-party fetches, API/DB redesign, redesigning animation timings, real-device claims without a device run.

## 14. Reporting

Use `CODEX_RESULT_TEMPLATE.md`.

## 15. Stop conditions

- Stop external deployment if existing target/authorization or workflow cost guards cannot be verified. Continue local implementation and validation.
- No production DB or provider writes are authorized by this task.

## Design review

- Checklist: `DESIGN_REVIEW_CHECKLIST.md`.
- Verdict: Pass — route preparation starts only after direct user intent, uses existing same-origin GETs and one-shot in-flight handoffs, preserves all auth/error boundaries, and excludes Calendar/provider endpoints. Ten-second cleanup bounds memory and avoids stale private data. No external write, extra permission, cost or schema change.
- Reviewer: Codex, 2026-10-24.
