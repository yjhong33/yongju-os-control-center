CREATE TABLE `lam_journal_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`study_date` text NOT NULL,
	`day_number` integer,
	`topic` text NOT NULL,
	`answer` text NOT NULL,
	`quiz_score` integer,
	`key_mistake` text,
	`understanding` integer,
	`study_minutes` integer,
	`hardest_part` text,
	`review_date` text,
	`next_depth` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lam_journal_user_date_idx` ON `lam_journal_entries` (`user_id`,`study_date`,`created_at`);