CREATE TABLE `personal_os_weekly_reflections` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`week_start` text NOT NULL,
	`goal` text DEFAULT '' NOT NULL,
	`achievements` text DEFAULT '' NOT NULL,
	`failures` text DEFAULT '' NOT NULL,
	`next_actions` text DEFAULT '' NOT NULL,
	`free_text` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`, `week_start`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_weekly_owner_start_idx` ON `personal_os_weekly_reflections` (`user_id`,`week_start`);