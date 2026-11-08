CREATE TABLE `personal_os_task_instances` (
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`task_id` text NOT NULL,
	`day` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`completed_on` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `task_id`, `day`)
);
--> statement-breakpoint
CREATE INDEX `personal_os_task_instances_user_day_idx` ON `personal_os_task_instances` (`user_id`,`experiment_id`,`day`);--> statement-breakpoint
CREATE TABLE `personal_os_weekly_reflections` (
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`week_start` text NOT NULL,
	`goal` text DEFAULT '' NOT NULL,
	`achievements` text DEFAULT '' NOT NULL,
	`failures` text DEFAULT '' NOT NULL,
	`next_actions` text DEFAULT '' NOT NULL,
	`free_text` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `experiment_id`, `week_start`)
);
--> statement-breakpoint
ALTER TABLE `personal_os_habits` ADD `description` text;--> statement-breakpoint
ALTER TABLE `personal_os_habits` ADD `repeat_rule` text DEFAULT 'daily' NOT NULL;--> statement-breakpoint
ALTER TABLE `personal_os_habits` ADD `active` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `personal_os_habits` ADD `linked_project_id` text;--> statement-breakpoint
ALTER TABLE `personal_os_tasks` ADD `recurrence_start_date` text;