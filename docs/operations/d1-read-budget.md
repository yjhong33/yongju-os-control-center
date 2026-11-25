# D1 read budget — account and endpoint checks

## Account daily usage (no SQL query required)

Use the existing Cloudflare Dashboard account, **Workers & Pages → D1**. Inspect the D1 usage/analytics overview and each database's **Metrics** for Rows read and Rows written. Choose the current UTC calendar day (00:00 UTC–now), and include **all databases in the account**, including `yongju-os-private-trial` and `curlio-friends`; a single database's graph is not the account total. Sum database totals if the account overview does not show the combined figure. UI names can vary. Free daily allowances are account-wide: 5,000,000 rows read and 100,000 rows written; reset is 00:00 UTC, 09:00 KST. Use the current plan's Dashboard values as the authority.

This task does not access the operational database, Analytics API, credentials or plan settings. No new analytics token/scope is needed for the Dashboard procedure. References: [D1 pricing/billing metrics](https://developers.cloudflare.com/d1/platform/pricing/), [Metrics and analytics](https://developers.cloudflare.com/d1/observability/metrics-analytics/).

## Endpoint ranking from existing Worker logs

`worker/private-api.mjs` wraps each private API request's D1 binding and sessions. One line is emitted on completion, including errors:

```json
{"path":"/api/home/bootstrap","rows_read":55}
```

Only a static route/template and the summed D1 `meta.rows_read` number are logged. No query string, owner, mail ID, title, sender, body, SQL, parameters, credentials or upstream diagnostics are logged. Dynamic routes use templates; unrecognized routes are `/api/other`. Home's nested handler reads contribute to the outer bootstrap line, without a second nested request log. `first` is executed through `all` so its metadata is counted; batch results and session queries are included once. No additional D1 query or persistence is used to collect metrics.

In existing Worker Observability logs, select the same UTC day, extract `path` and `rows_read`, sum by path, and sort the sum descending; report the first five. Inspect both Workers separately and then combine matching routes if needed. The local measurement script shows a synthetic workload ranking, **not a production day's top five**. Do not enable paid log ingestion or change log retention/sampling as part of this task. With existing sampling, sums are sampled observations, not account billing totals. Failed queries without returned metadata, non-private API traffic, authentication/gateway work before this dispatcher, Cron and other Workers are not covered by the request log; compare against Dashboard totals.

## Local reproduction

Node 24, pinned pnpm dependencies, no Cloudflare credentials or remote calls required. Use a separate clean c47d607 baseline worktree with dependencies available; preserve other worktrees.

```bash
node scripts/measure-d1-read-budget.mjs before /path/to/c47d607-worktree
node scripts/measure-d1-read-budget.mjs after
node --test tests/d1-read-budget.test.mjs tests/migration-metadata.test.mjs
```

The script creates disposable local Miniflare D1, seeds 20,000 synthetic messages for 10,000 threads, uses fixed KST dates and varied classifications/labels/acknowledgements/pins/snoozes. It measures the complete existing handlers, using the supplied baseline source for `before`. JSON bodies are saved only under `/tmp/d1-read-budget-{before,after}.json`; `after` asserts exact serialized response equality for all six requests and >=90% reduction for Home bootstrap + summary. It also measures the unchanged sync recheck SQL before/after its index, and records migration reads/writes in `/tmp/d1-read-budget-backfill.json`. Only synthetic data is used. These are actual emulator result metadata, not query-plan estimates or production billing measurements. Run the script as a file, not Node `--input-type=module` stdin (Miniflare synchronous worker threads inherit incompatible flags).

## Projection and rollout

Migration `0036_gmail_attention_read_budget.sql` is additive: two derived tables, two indexes, five maintenance triggers. It does not change/delete the source ledger. Heads are stored separately for all-time (`window_start=0`) and each KST Monday week; visibility filters apply **after** choosing the latest message, preserving the old semantics even if the latest is hidden, archived, trashed or outside the current week. Source ties break on message_id DESC. Counter buckets retain scope, label, effective category, confirmation and snooze-until, so time-based snooze expiry needs no write or TTL delay.

Source INSERT/UPDATE/DELETE triggers update heads and counts in the same transaction, covering sync, label-sync, acknowledge, hide, trash/untrash, content/stub checks, bulk deletion and direct source writes. Metadata-identical sync (including synced_at-only changes) skips projection maintenance. Older backfill inserts do not replace a newer head. Counter buckets are updated from changed heads, not rebuilt for the whole owner on GET or every sync. Label list counts deduplicate label membership; label summary retains the legacy json_each multiplicity. Lists still apply exact label filters on indexed head pages; no per-message label replica is persisted.

The two composite-key projection tables deliberately use `WITHOUT ROWID` in custom migration SQL. Drizzle schema/snapshot describes columns/indexes; future generated migrations must preserve this clause and the custom triggers. Backfill first builds heads, then bulk-aggregates counters, and installs maintenance triggers last to bound migration writes. Classification/eligibility SQL changes in a future feature must update/rebuild the matching projection via a new migration, not only change the GET query.

**Apply only through the existing approved deployment pipeline.** Existing deployment workflows and `scripts/mobile-deploy-{schema,migrations}.json` approval fingerprints are unchanged; this local implementation does not itself authorize the new schema in the private deployment gate. Do not run an ad-hoc remote query, migrate, rebuild or repair command. Before a rollout, use Dashboard remaining account read/write/storage allowance. The 20k local fixture measured 640,286 read rows and 78,679 written rows for migration alone; it fits neither an already exhausted day nor every possible production data size. Leave room for both apps and concurrent writes; if the account allowance is insufficient, hold rollout until reset or design a separate resumable backfill. No paid fallback or plan change is included.

Rollback the Worker to the prior reader while retaining the additive tables/triggers; the original ledger and response contract remain usable. Do not drop or edit production projections manually. Migration application/production verification is a later pipeline operation, not completed by this task.

## Remaining budget risks

Many pinned results (contract requires all), deep offsets, rare label/category scans, and many distinct snooze timestamps can still increase rows read. Historical weekly heads and label buckets consume additional storage; this task does not prune user history. Projection maintenance adds write amplification, and the recheck index is updated when synced_at changes. Monitor **both** daily write and read allowances. The synthetic result does not prove total account usage stays below 10% in real traffic; observe the production daily ranking after approved pipeline rollout before claiming that goal.
