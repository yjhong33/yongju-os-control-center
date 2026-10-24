# Codex Result Report — UX-21 mobile navigation performance

## Outcome

- Status: Completed — validated UX-21 source deployed to the existing private trial Worker.
- Result: Home, Projects, Settings and swipe navigation now warm the destination route and safe local reads after direct intent, before screen transition. Unused read handoffs expire after 10 seconds and cannot become a settled private-data cache.
- Branch/commit: `codex/mobile-deploy` at `30bcde0d4ed220e28c56e41b5f00571cabf29b13` (task branch `codex/ux-21-mobile-navigation-performance`, integration commit `8963bf9`, docs/final commit `30bcde0`).

## Changed files

| File | Purpose |
|---|---|
| `app/components/v2/intent-link.tsx` | Keeps Next Link behavior and starts route/data preparation on pointer-down or keyboard focus. |
| `app/components/v2/navigation-intent.ts` | Dynamically warms the requested screen and safe local reads without putting screen-specific code in the shared navigation bundle. |
| `app/components/v2/app-shell.tsx` | Uses intent-aware links for the primary destinations and Home brand links. |
| `app/components/v2/tab-bar-swipe.tsx` | Prefetches the adjacent route and its safe data after horizontal intent is established, before touch release. |
| `app/components/v2/v2.css` | Gives the bottom bar horizontal gestures while retaining vertical page pan and pinch zoom. |
| `app/components/v2/private-read.tsx` | Expires unused one-shot reads, cancels stale in-flight work and handles abandoned failures without retaining settled private data. |
| `app/components/v2/project/project-store.ts`, `app/components/v2/home/display-settings.ts` | Warm only idle/failed shared reads; avoid refetching ready snapshots. |
| `tests/mobile-navigation-performance.browser.mjs`, `package.json` | Adds the isolated browser regression suite and `pnpm test:ui:navigation-performance`. |
| `TASKS/2026-10-24-ux-21-mobile-navigation-performance.md` | Ready scope, design review, authorization and acceptance record. |

## Verification

| Command/check | Result | Evidence |
|---|---|---|
| `pnpm validate:project` | Pass | Project documentation validation passed. |
| `node --test tests/*.test.mjs` | Pass | Final integrated source: 527 passed, 0 failed, 0 skipped. |
| `pnpm exec tsc --noEmit` | Pass | No TypeScript diagnostics. |
| `pnpm lint` | Pass | 0 errors; 33 existing repository warnings. Changed files also passed targeted ESLint. |
| `pnpm build` | Pass | Vinext build completed for the private-trial Worker. |
| `pnpm test:ui:navigation-performance` | Pass | Synthetic owner + isolated D1: 1440px focus and 390px horizontal swipe start preparation before navigation; local reads are reused once; hover starts no private reads; provider reads are excluded; unused Settings reads expire and are fetched fresh after ten seconds; no writes. |
| Supplemental `tests/ux09-mobile-density.browser.mjs` | Pass | Reran against the integrated source: floating bottom nav, spacing, 44px targets, Home first-screen content, swipe/scroll boundaries, 360/390/430/1440 viewports and zoom/light/dark checks all pass. Latest UX-20 fixes are included. |
| `git diff --check` | Pass | No whitespace errors. |

## Completion criteria

- [x] Primary destination route code and local reads start from explicit focus/pointer intent or horizontal swipe intent.
- [x] In-flight reads are shared; ready shared snapshots are not redundantly refreshed; unused handoffs expire and are read fresh afterward.
- [x] 1440px and 390px synthetic-browser scenarios and all 527 unit tests pass.
- [x] Fast-forward the verified change to the existing `codex/mobile-deploy` branch and verify its existing private Worker deployment workflow.

## Assumptions and limits

- No milliseconds saved are claimed. The measurable result is that required screen/API work starts before navigation commits, so it can overlap the transition.
- Browser checks use a synthetic owner and isolated D1, not a signed-in real account or physical phone.
- Navigation-only prefetch excludes Calendar/Gmail/Notion/weather provider reads and performs no application writes.
- The UX-09 mobile density suite passes on the integrated source after the latest UX-20 fixes.

## External impact and approval

- No mail send, provider sync, calendar/Notion write, AI call, schema change, migration, permission expansion, new resource or public exposure.
- Existing scope permits code delivery through the dedicated `codex/mobile-deploy` branch to the same private trial Worker, subject to its existing CI cost and schema gates.
- No secrets were read or stored.

## Deployment evidence

- GitHub Actions: [run 40102754355](https://github.com/yjhong33/yongju-os-control-center/actions/runs/40102754355) — success. It passed project validation, typecheck, build, all 527 tests, existing Worker checks and D1 migration-history preflight (`no pending migrations`). The workflow ran no migration.
- Worker: `https://yongju-os-private-trial.yongju5138.workers.dev/`, version `8bf52b8a-a703-4c29-aa06-856108d55794`.
- Independent unauthenticated smoke: `/` returned 303 to `/auth/login`; `/api/projects` returned 401. This verifies the private gate. No authenticated personal-data flow or physical device was exercised.

## Follow-up

- No main merge or database migration was part of this task. Physical-device interaction and signed-in real-account measurement remain unverified.
