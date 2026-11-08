# Curlio Gmail Needs Attention — implementation and release QA

Date: 2026-11-08 (Asia/Seoul)
Branch: `codex/gmail-attention`
Base: `codex/mobile-deploy` at `31379b8fcfbd8a62ad0f83ec9324a23ec56618cd`

## Status

Implementation is complete in the isolated working branch. Synthetic Gmail/D1 integration is verified. Commit `adc3b355310170e3b2eb9a6238aa8020dcd4d459` was pushed to `codex/gmail-attention`; PR [#56](https://github.com/yjhong33/yongju-os-control-center/pull/56) targets `codex/mobile-deploy`. No CI checks were reported at PR inspection. Production deployment and authenticated real-mail verification remain pending. No production Gmail message, D1 user row, or Gmail read/archive/label state was changed.

## Findings

The old sync only queried selected `Study`/`Daily` labels, hard-coded a Lam/Daily subject query, and listed five results per label per call. Daily/Study scheduled learning continued independently. Needs Attention itself read only saved library records received during the current KST week. A McKinsey mail that did not match a selected label and subject query could not be fetched; there was no broad inbox candidate to classify. No current authenticated Gmail session was available here, so presence/absence of an actual McKinsey message was not verified.

## Changes

- Added `GET /api/gmail/attention`, `POST /api/gmail/attention/sync`, and owner-scoped acknowledge/hide/pin/snooze actions through the existing Gmail route. OAuth remains exact `gmail.readonly`.
- Added a fixed broad received-mail query without label or subject allowlists; Gmail messages.list pagination and History deltas use persistent per-user cursors. Existing Daily/Study and project-label import routes remain intact.
- Stored metadata/snippet only (maximum 240 characters), never the attention-path full body. Spam/Trash/Sent/Drafts are excluded; promotions are collected but classified Low Priority unless there is a research/importance signal.
- Added deterministic rules for Action Required, Important Information, Research & Insights, Daily Briefing, General, and Low Priority. McKinsey is a Research signal, never an assumed reply request. Classification reason and confidence are saved, not presented as AI.
- Home now combines existing library arrivals with Gmail attention, filters All/Action/Research/Daily, shows original Gmail links, preview, read/acknowledgement distinction, and sync status. Acknowledge, one-day snooze, hide, and pin only change Curlio state.
- Added additive migrations 0027–0028. Full schema, endpoint examples, and data-retention behavior: `docs/contracts/gmail-needs-attention.md`.

## Backup and migration restore drill

Before any proposed production apply, exported the existing private-trial D1 to ignored local file `outputs/curlio-release/pre-gmail-attention-20261108.sql`, mode 0600, size 1,380,618 bytes, SHA-256 `c248e2eaba92a69471a22256065a07f27759f164a80ed92ab773b0c149b6c10a`. Restored the export into isolated SQLite, applied exact SQL 0027–0028, verified the original 72 tables and 1,156 rows/columns unchanged, integrity `ok`, and foreign-key violations `0`. Remote migration ledger reports only 0027 and 0028 pending. **They have not been applied to production.**

Routine rollback would roll back the Worker version while leaving the additive tables in place. Existing code does not read these tables. Restoring the full export is emergency recovery only because doing so would erase legitimate writes made after export. Previous Worker rollback version on the deployed source was `cdfd2dc3-cfe1-476c-b838-e858ec0bccc8`.

## Release gate outcome

The final remote migration status recheck returned Cloudflare API error 7403 (invalid account or insufficient authorization) for the existing trial D1. The migration was not applied, the PR was not merged, and the Worker was not deployed. This preserves the repository's remote migration preflight and deployment controls; an earlier successful export and isolated restore do not substitute for current authorization to query or mutate D1. Retry only after a Cloudflare credential with the required existing-D1 access is available, then verify the migration ledger before applying 0027–0028 and running the existing deployment pipeline.

## Automated QA

- `node --test tests/gmail-attention.test.mjs`: 3 passed (synthetic only).
- Gmail integration and scheduled learning regression tests: passed.
- `pnpm test:all`: 600/600 passed on the final tree. The first concurrent build/test attempt raced on `dist`; rerunning the suite after build completed passed.
- `pnpm validate:project`, `pnpm typecheck`, `pnpm build`: passed. `pnpm lint`: 0 errors, 37 existing warnings outside the new Gmail implementation.

## Production boundary

The existing private Worker D1 and live URL are the only targets. Production apply is not part of this branch's automatic workflow: migration files and hashes are explicitly reviewed in `scripts/mobile-deploy-migrations.json`, and the D1 has an independently verified export before apply. The live app is behind Google OIDC. No authenticated UI session or separate test account was available, so live Gmail inventory, actual McKinsey presence, UI persistence, and post-deployment mail interaction cannot be claimed. Once the reviewed PR and existing deployment workflow pass, verify with an isolated test account before writing any Gmail acknowledgement or sample message.
