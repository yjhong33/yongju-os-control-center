ALTER TABLE `life_journal_entries` ADD `archived_at` text;--> statement-breakpoint
CREATE INDEX `life_journal_user_archived_idx` ON `life_journal_entries` (`user_id`,`archived_at`,`occurred_at`);