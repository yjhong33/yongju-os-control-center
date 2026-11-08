CREATE TABLE `personal_os_decisions` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`data_json` text NOT NULL,
	`saved_at` text,
	`created_at` text,
	`updated_at` text,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `personal_os_habit_logs` (
	`user_id` text NOT NULL,
	`habit_id` text NOT NULL,
	`project_id` text NOT NULL,
	`log_date` text NOT NULL,
	`state` text NOT NULL,
	`causes_json` text NOT NULL,
	`note` text,
	`id` text,
	`created_at` text,
	`updated_at` text,
	PRIMARY KEY(`user_id`, `habit_id`, `log_date`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`habit_id`) REFERENCES `personal_os_habits`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_logs_project_idx` ON `personal_os_habit_logs` (`user_id`,`project_id`,`log_date`);--> statement-breakpoint
CREATE TABLE `personal_os_habits` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`data_json` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` text,
	`updated_at` text,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_habits_project_idx` ON `personal_os_habits` (`user_id`,`project_id`);--> statement-breakpoint
CREATE TABLE `personal_os_mutations` (
	`user_id` text NOT NULL,
	`client_mutation_id` text NOT NULL,
	`response_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `client_mutation_id`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_occurrences` (
	`user_id` text NOT NULL,
	`rule_id` text NOT NULL,
	`occurrence_date` text NOT NULL,
	`task_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `rule_id`, `occurrence_date`),
	FOREIGN KEY (`user_id`,`rule_id`) REFERENCES `personal_os_recurrences`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `personal_os_recurrences` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`data_json` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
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
CREATE TABLE `personal_os_reflections` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`entry_date` text NOT NULL,
	`data_json` text NOT NULL,
	`id` text,
	`created_at` text,
	`updated_at` text,
	PRIMARY KEY(`user_id`, `project_id`, `entry_date`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `personal_os_seed_versions` (
	`user_id` text NOT NULL,
	`version` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `version`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_tasks` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`data_json` text NOT NULL,
	`created_at` text,
	`updated_at` text,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_tasks_project_idx` ON `personal_os_tasks` (`user_id`,`project_id`);--> statement-breakpoint
ALTER TABLE `life_projects` ADD `period_start` text;--> statement-breakpoint
ALTER TABLE `life_projects` ADD `period_end` text;