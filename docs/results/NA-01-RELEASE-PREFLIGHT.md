# NA-01 release preflight

The existing private trial D1 reported 32 migrations through 0031 and 81 Gmail attention rows. A protected export was restored to isolated SQLite. Applying 0032 and then its inverse preserved the values in all 80 tables, including the 81 attention rows. Both steps passed SQLite integrity and foreign-key checks. The separate Gmail fixture also verifies that rollback maps newly written Promotions to the legacy low-priority category while preserving triage state.

0032 replaces the mailbox table within the migration, copies all existing rows, expands the category constraint, and recreates its indexes. The release workflow keeps its schema hash check and read-only remote migration history check. The workflow can activate the Worker only after the existing D1 reports 0032 applied.

If recovery is needed, retain the captured backup, disable the new writer, and follow the inverse SQL and migration ledger procedure in PR #64.
