CREATE TABLE `life_domains` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE INDEX `life_domains_user_archived_idx` ON `life_domains` (`user_id`,`archived_at`);--> statement-breakpoint
CREATE TABLE `life_goals` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`domain_id` text,
	`title` text NOT NULL,
	`description` text,
	`target_date` text,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `life_goals_user_status_idx` ON `life_goals` (`user_id`,`status`);--> statement-breakpoint
CREATE TABLE `life_journal_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`occurred_at` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`goal_id` text,
	`project_id` text,
	`source_type` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `life_journal_user_date_idx` ON `life_journal_entries` (`user_id`,`occurred_at`,`created_at`);--> statement-breakpoint
CREATE TABLE `life_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`goal_id` text,
	`title` text NOT NULL,
	`description` text,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `life_projects_user_status_idx` ON `life_projects` (`user_id`,`status`);