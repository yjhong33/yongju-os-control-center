-- Destructive rollback. Apply only after explicit approval and after reverting the Worker.
DROP INDEX IF EXISTS lam_journal_user_date_idx;
DROP TABLE IF EXISTS lam_journal_entries;
