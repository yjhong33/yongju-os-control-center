# Personal OS 30 Days Release Preflight

Date: 2026-11-09 (KST)

## Production D1 observation

- Worker: `yongju-os-private-trial` (`https://yongju-os-private-trial.yongju5138.workers.dev/`)
- D1: `yongju-os-private-trial`, ID `e04c7fec-66e9-439c-8c06-4ffd786b3bf1`.
- Read-only remote `d1_migrations` query: applied through `0026_personal_os.sql`; `0027`–`0031` are pending. This means a future approved rollout must apply the full ordered set `0027`–`0031`, not only `0030`–`0031`.
- Read-only Time Travel bookmark at `2026-11-08T22:05:00Z`: `00000253-0000000e-0000511d-b66e3ee82c0c7647f27a44b2cc5b2714`.

## Protected export and restore rehearsal

- A remote SQL export was written outside Git to the operator workspace's ignored `.sites-runtime/private-backups/personal-os-v2-preflight-20261109.sql`, mode `0600`; parent directory mode `0700`.
- Export size: 1,413,931 bytes. SHA-256: `1b639e593bb3dbae782a25d28b9f1c70d282078300f087e9372825e5f5342ed3`.
- Restore was performed into a separate local SQLite file in the same protected, ignored directory. This restore copy can be removed after this verification; the SQL export is retained as the recovery artifact.
- Baseline restore: 72 existing tables, 1,236 rows, `integrity_check=ok`.
- Applied `0027`–`0031` to the restored copy. The 72 original tables retained the same row counts; 8 tables were added; final `integrity_check=ok` and `foreign_key_check` returned zero rows.
- No production D1 writes, migration, restore, or deletion were performed.

## Migration review

- `0027` creates only the Gmail attention inbox/sync tables and indexes.
- `0028` adds two history cursor columns to the new `gmail_attention_sync` table created by `0027`.
- `0029` creates the owner/project/week scoped weekly reflection table and index.
- `0030` creates five owner-scoped 30-day tables and indexes.
- `0031` adds a partial unique index for active item labels on the new 30-day item table.
- No migration drops, renames, or alters a pre-existing production table. The only `ALTER TABLE` is in `0028`, against the new table from `0027`.

## Release and recovery procedure

1. Before an approved release, take a fresh export and bookmark; verify the export hash and restore it into a newly created isolated local SQLite file. Never place exports in Git, CI artifacts, or logs.
2. Confirm the remote migration history still ends at `0026` and the exact pending set is `0027`–`0031`. Stop if it differs.
3. After explicit production approval, apply migrations `0027` through `0031` in order and verify migration history, table/index presence, and a read-only integrity/API smoke test.
4. Deploy the Worker only after migration verification. The existing deployment workflow intentionally refuses pending migrations and does not run migrations itself.
5. For an application-only failure, restore the previous Worker version first; these additive tables preserve compatibility with the prior Worker. Do not restore the entire D1 as a routine rollback because that would erase writes made after the export.
6. Consider Time Travel or full database restore only for confirmed database corruption, with a separately reviewed recovery point and explicit approval after assessing intervening user writes.

## Preview status

The isolated Preview D1 `yongju-os-personal-os-pr58-preview-20261109` (`0366141c-b19e-443c-a9ac-b22c8b2e41db`) has `0027`–`0029` applied and `0030`–`0031` pending. It is separate from production. The checked-in Wrangler config sets `preview_urls: false`, and the existing deployment workflow only deploys `codex/mobile-deploy`; therefore no authenticated browser Preview URL was available in this preflight. No public Worker or Preview deployment was created.

## Approval boundary

This report and the local restore rehearsal do not authorize production migration, PR merge, or deployment. Production remains unchanged.
