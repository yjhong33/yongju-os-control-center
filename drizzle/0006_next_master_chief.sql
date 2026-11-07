CREATE TABLE `personal_os_occurrences` (
	`user_id` text NOT NULL,
	`rule_id` text NOT NULL,
	`occurrence_date` text NOT NULL,
	`task_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `rule_id`, `occurrence_date`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_recurrences` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`data_json` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `personal_os_recurrences_project_idx` ON `personal_os_recurrences` (`user_id`,`project_id`);--> statement-breakpoint
CREATE TABLE `personal_os_reflection_analysis` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_id` text NOT NULL,
	`analysis_json` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `personal_os_analysis_source_idx` ON `personal_os_reflection_analysis` (`user_id`,`source_kind`,`source_id`);--> statement-breakpoint
CREATE TABLE `personal_os_seed_versions` (
	`user_id` text NOT NULL,
	`version` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `version`)
);
--> statement-breakpoint
ALTER TABLE `personal_os_decisions` ADD `created_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_decisions` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_habit_logs` ADD `id` text;--> statement-breakpoint
ALTER TABLE `personal_os_habit_logs` ADD `created_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_habit_logs` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_habits` ADD `created_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_habits` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_reflections` ADD `id` text;--> statement-breakpoint
ALTER TABLE `personal_os_reflections` ADD `created_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_reflections` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_tasks` ADD `created_at` text;--> statement-breakpoint
ALTER TABLE `personal_os_tasks` ADD `updated_at` text;