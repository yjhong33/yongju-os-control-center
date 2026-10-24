CREATE TABLE `weekly_concepts` (
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `week_start`)
);
--> statement-breakpoint
ALTER TABLE `life_projects` ADD `next_action` text;--> statement-breakpoint
ALTER TABLE `life_projects` ADD `planned_on` text;