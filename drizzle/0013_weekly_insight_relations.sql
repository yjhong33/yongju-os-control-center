CREATE TABLE `lam_insight_links` (
	`user_id` text NOT NULL,
	`lam_id` text NOT NULL,
	`library_id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	PRIMARY KEY(`user_id`, `lam_id`, `library_id`),
	FOREIGN KEY (`user_id`,`lam_id`) REFERENCES `lam_journal_entries`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`library_id`) REFERENCES `library_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `weekly_concept_projects` (
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`project_id` text NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	PRIMARY KEY(`user_id`, `week_start`, `project_id`),
	FOREIGN KEY (`user_id`,`week_start`) REFERENCES `weekly_concepts`(`user_id`,`week_start`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `weekly_concepts` ADD `retrospective` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `lam_owner_id_idx` ON `lam_journal_entries` (`user_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `library_owner_id_idx` ON `library_items` (`user_id`,`id`);