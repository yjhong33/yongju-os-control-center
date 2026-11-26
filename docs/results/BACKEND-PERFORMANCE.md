# Codex Result Report — BACKEND-PERFORMANCE

Base: deployed-source `codex/mobile-deploy` and Claude branch both f654790, 2026-11-26. Independent review/implementation branch `codex/backend-performance`. No operating data reads, migration or deployment in this review.

## Outcome

- 상태: Completed. Backend review and four targeted improvements implemented and verified on the review branch. Operating deployment not performed.
- First Home data no longer waits for optional sections; redundant Insights reads and unnecessary DB payload work are reduced.

## Findings and changes

1. **Home blocks life on unrelated work.** Home bootstrap composes five sections with Promise.all, while HomeScreen only needs Life plus display settings to render. A slow Attention query or old active→day history path therefore holds the launch screen. Add optional validated `sections` selection; keep default response behavior. Cold Home starts Life separately and starts the other four sections in parallel. Failure/401 and per-section fallback stay intact; no global cache. Browser test deliberately holds secondary data and verifies real Home can appear before it is released.
2. **Home reads long Lam answers then discards them.** Add an internal metadata projection to the existing Lam reader for view=home; Life footprint/detail reads retain complete records. Synthetic 100 × 5,000-character answers: serialized DB result **525,691 → 13,291 bytes** (97.5% less). Metadata, order, owner/provenance predicates and limits remain equal. This is local DB-result size, not measured production transfer latency.
3. **Insights still fans out to day endpoints and repeats its aggregate.** Screen computes from up to one GET per four elapsed days, although the server Insights route already builds the same record. Report, observation and calendar panels separately read it again. Add opt-in `include=record` to the bounded owner-only API, then share that request across all consumers. Main screen computes period filters immediately using the same unchanged pure calculation and returned record. A request-lifetime coalescer retains pending promises only, never settled data or browser storage. Mutations invalidate pending associations before and after writing; expired tasks cannot erase newer tasks. No provider prefetch or new background schedule.
4. **Calendar decodes every cached event for any range.** Push timestamp overlap filtering into D1 before reading/deserializing payloads. Keep JS overlap/cancellation filtering for exact behavior, with a 1 ms SQL margin for projected rounding. Synthetic cache: **304 → 4 payload candidates**, identical two final events including a midnight overlap, foreign owner excluded. This reduces data transfer/JSON work; the existing index has calendar_id before start_at, so this alone is not a claim that all-owner index entries avoid scanning. A future index requires a separately reviewed migration.

## Remaining opportunities / strategy

- **Next priority: unify Home intent warming.** Navigation intent still primes several local endpoints separately; centralize its handoff with the split bootstrap to avoid duplicate first-route work in less common cold deep-link → Home flows. Keep the existing explicit touch/focus/swipe policy, expiration and account lifecycle; do not eagerly fetch every tab or provider data.
- **Next priority: compact Home DTO.** Current Home view uses journal/Lam presence mainly for first-run state, but Life returns full journal bodies. A measured, versioned lightweight Home payload can replace that with counts and visible project summaries; keep existing detail/archive/export contracts. Do not silently truncate notes or change existing GET semantics.
- **Next priority: calendar range index.** Review an additive `(user_id,generation,start_at)` index or selected-calendar range strategy using real row-count/EXPLAIN evidence before a migration. This review adds no index/schema.
- **Shared stores:** project/display-settings stores can issue overlapping refreshes and have no explicit generation fencing. A separately tested read coordinator should deduplicate warm calls without letting an old pre-save request overwrite a newer save. Do not treat a manual post-mutation refresh as a cache hit.
- **Motion:** pane transforms/opacity coexist with themed glass/backdrop filters, dynamic sky and list work. Server optimization reduces waiting and main-thread JSON bursts, but cannot prove iPhone GPU frame time. Profile long tasks/frames on a representative phone before changing visual design. Existing reduced-motion behavior is preserved.
- **Measurement policy:** record request count, first useful data, API Server-Timing/DB rows/bytes and JS long tasks separately. Local synthetic modeled RTT is not a production median. Avoid user content/token logs. Use authenticated no-store and tab memory only; never share a user's prepared data in Worker global state, CDN or localStorage as an optimization.

## Validation

| Command / check | Result | Evidence |
|---|---|---|
| `pnpm validate:project` | Pass | Repository documentation gates. |
| `node --test --test-concurrency=4 tests/*.test.mjs` | Pass | 772/772, no failures; 294.1 seconds. |
| `node --test tests/backend-performance.test.mjs` | Pass | Five invariants: sharing/invalidation, critical sections, Lam projection, calendar equivalence/fallback, opt-in Insights/owner isolation. |
| `pnpm exec tsc --noEmit` | Pass | Final source including the stale-refresh guard. |
| `pnpm build` | Pass | Final source; 10 data-free private shells. Existing framework legacy-manifest warnings remain. |
| `node tests/backend-performance.browser.mjs` | Pass | 1440/390 widths; Home visible and launch overlay removed before secondary response released; one Insights aggregate and one normal day detail request; period switch adds zero requests; no horizontal overflow. |
| `git diff --check` | Pass | No whitespace errors. |

Screenshots and synthetic request report: [browser.json](../evidence/backend-performance/browser.json), [Home 390](../evidence/backend-performance/home-390.png), [Insights 390](../evidence/backend-performance/insights-390.png). Fixtures are synthetic; no live personal screen or operating provider latency is claimed. An earlier parallel run hit a Miniflare internal SynchronousFetcher assertion during fixture migration; the affected OIDC file passed 5/5 independently and the final complete run passed 772/772. The last client-only stale-refresh guard was additionally checked by the final type/build/browser run.

## 완료조건 판정

- [x] Review critical reads and preserve owner/no-store/mutation semantics.
- [x] Implement bounded data and request improvements without schema/provider changes.
- [x] Verify correctness, whole suite, types, build, docs and both viewport request behavior.
- [x] Record remaining measurement strategy and review-branch changes.

## 변경 파일

| Files | Purpose |
|---|---|
| `app/home-deferred.tsx`, `lib/home/bootstrap-api.mjs` | Independent critical Home reads and optional sections. |
| `lib/lam/lam-journal-store.mjs`, `lib/life/life-api.mjs` | Metadata-only Home projection. |
| `lib/personal-os/{http,thirty-days}.mjs`, `lib/inflight-reads.mjs`, `app/components/v2/personal-os/thirty-days-{data,insights,calendar,report}.*` | Opt-in record, request sharing and local period changes. |
| `lib/calendar/api.mjs` | Filter cached payload candidates in SQL. |
| `tests/backend-performance.{test,browser}.mjs` | Invariants and synthetic browser checks. |
| Task, contract, result and evidence documents | Review boundaries and reproducible evidence. |

## 가정 · 잔여 위험 · 외부 영향

- Home uses one extra HTTP request to remove optional work from its first-render barrier. Synthetic ordering is verified; real first-paint savings depend on network/DB conditions.
- No remote D1 reads/writes/migrations, provider/LLM calls, operating deployment, user-data deletion, external messages, new resources or permissions. No secret values recorded.
- Review branch push only; production behavior is unchanged until deployment. Real-phone motion/frame timing and production latency remain unmeasured.
- Follow-up priorities and their measurement boundaries are listed above.

## App-wide paths reviewed

| Area | Source evidence / judgement |
|---|---|
| First Home render | `app/home-deferred.tsx`, `app/home-screen.tsx`, `lib/home/bootstrap-api.mjs`: first-useful-data barrier fixed; layout order still waits for its own existing readiness to prevent card jumps. |
| Home metadata | `lib/life/life-api.mjs`, `lib/lam/lam-journal-store.mjs`: drop unused answer fields at query time; journal compaction needs a versioned DTO, not a breaking truncation. |
| Habits / Insights / Report | `thirty-days-data.ts`, `thirty-days-insights.tsx`, `thirty-days-report.tsx`, `thirty-days-calendar.tsx`, `lib/personal-os/thirty-days.mjs`: one pending request shared by all four consumers; period switches remain local. |
| Projects / Settings | `project/project-store.ts`, `home/display-settings.ts`, `lib/life/project-execution-api.mjs`: retain existing grouped progress count; future store refresh coordination needs generation guards and post-save semantics. |
| Mail | `lib/gmail/attention-query.mjs`, `gmail-auto-sync.tsx`: Home already uses the bounded current-week cohort; keep latest-per-thread semantics. Full-range cohort/window-function and repeated whole-cohort summaries deserve realistic row-count measurement before changing them. Existing 15-minute visibility-aware sync and delayed first run were retained; speculative navigation must not start provider sync. |
| Library / LAM detail | `lib/library/library-store.mjs`: existing list snippet is 240 chars and limit is bounded, with full body on detail. Correlated metadata subqueries are a future EXPLAIN/index check; do not duplicate list/detail data or prefetch all mail bodies. |
| Calendar | `lib/calendar/api.mjs`: cached overlap candidates filtered before transfer/parsing; legacy/null projections retain the exact JS fallback. Existing bounded and visibility-aware sync remains unchanged. |
| Rendering/motion | `launch-screen.tsx`, theme glass styles, dynamic sky and pane/list transitions: not a demonstrated backend fault. Synthetic screenshots verify layout and request ordering; real iPhone GPU/frame profiling is still required to choose animation changes. |

API additions and compatibility rules: `docs/contracts/performance-reads.md`.


## Deployment follow-up — 2026-11-26

- Owner subsequently requested applying the optimized changes to the app.
- Fast-forward push succeeded: `codex/mobile-deploy` moved from `f654790` to `8bba754ea9a513ea1b22a3bbbe503a8ea842d090`. No code changes since the verified optimization commit; no force push or migration execution.
- Existing push-triggered Mobile trial deployment workflow applies the free-only execution gate, tests/build, migration-history gate and private-access smoke check. No workflow modification was made.
- Deployment completion remains **unverified**: local GitHub Actions API requests were blocked by the enforced network allowlist; the connected workflow query supports PR-triggered runs only and returned no runs. The environment request to allow `api.github.com` and the existing Worker host was not approved, so no network settings changed and no further blocked-site checks were attempted.
- Expected target: `https://yongju-os-private-trial.yongju5138.workers.dev/`. This address is the configured target, not evidence that this commit is live.
- Actions confirmation remains available at `https://github.com/yjhong33/yongju-os-control-center/actions`.
