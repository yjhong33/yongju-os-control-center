# Codex Result Report — UX-21 mobile navigation performance

## Outcome

- Status: Partial — implementation and local verification are complete; the approved `codex/mobile-deploy` release step is pending.
- Result: Home, Projects, Settings and swipe navigation now warm the destination route and safe local reads after direct intent, before screen transition. Unused read handoffs expire after 10 seconds and cannot become a settled private-data cache.
- Branch: `codex/ux-21-mobile-navigation-performance`, based on `origin/codex/mobile-deploy` `863bfb99e648c6fd51a01143cc79bea354a9e93c`.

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
| `node --test tests/*.test.mjs` | Pass | 527 tests, 0 failures/skips. |
| `pnpm exec tsc --noEmit` | Pass | No TypeScript diagnostics. |
| `pnpm lint` | Pass | 0 errors; 33 existing repository warnings. Changed files also passed targeted ESLint. |
| `pnpm build` | Pass | Vinext build completed for the private-trial Worker. |
| `pnpm test:ui:navigation-performance` | Pass | Synthetic owner + isolated D1: 1440px focus and 390px horizontal swipe start preparation before navigation; local reads are reused once; hover starts no private reads; provider reads are excluded; unused Settings reads expire and are fetched fresh after ten seconds; no writes. |
| Supplemental `tests/ux09-mobile-density.browser.mjs` | Fails on baseline and candidate | At 390×664, its initial bottom-bar assertion reports a 152px gap. Reproduced on the unchanged `origin/codex/mobile-deploy` baseline at `863bfb99`; this viewport discrepancy predates UX-21 and is not caused by route preparation. The focused 390×900 navigation test passes. |
| `git diff --check` | Pass | No whitespace errors. |

## Completion criteria

- [x] Primary destination route code and local reads start from explicit focus/pointer intent or horizontal swipe intent.
- [x] In-flight reads are shared; ready shared snapshots are not redundantly refreshed; unused handoffs expire and are read fresh afterward.
- [x] 1440px and 390px synthetic-browser scenarios and all 527 unit tests pass.
- [ ] Fast-forward the verified change to the existing `codex/mobile-deploy` branch and verify its existing private Worker deployment workflow.

## Assumptions and limits

- No milliseconds saved are claimed. The measurable result is that required screen/API work starts before navigation commits, so it can overlap the transition.
- Browser checks use a synthetic owner and isolated D1, not a signed-in real account or physical phone.
- Navigation-only prefetch excludes Calendar/Gmail/Notion/weather provider reads and performs no application writes.
- The separate 390×664 UX-09 bar-gap failure was reproduced on the unchanged base; its viewport correction is outside this performance task.

## External impact and approval

- No mail send, provider sync, calendar/Notion write, AI call, schema change, migration, permission expansion, new resource or public exposure.
- Existing scope permits code delivery through the dedicated `codex/mobile-deploy` branch to the same private trial Worker, subject to its existing CI cost and schema gates.
- No secrets were read or stored.

## Follow-up

- Complete the existing same-scope private Worker release and update this report with the exact branch commit, Actions run, Worker result and URL.
- No main merge or database migration is part of this task.
