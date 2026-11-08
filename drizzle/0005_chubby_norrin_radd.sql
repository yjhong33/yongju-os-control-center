CREATE TABLE `personal_os_decisions` (
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`title` text NOT NULL,
	`fields_json` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `experiment_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_experiments` (
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`goal_id` text,
	`project_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_habit_logs` (
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`habit_id` text NOT NULL,
	`day` text NOT NULL,
	`state` text NOT NULL,
	`causes_json` text DEFAULT '[]' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `habit_id`, `day`)
);
--> statement-breakpoint
CREATE INDEX `personal_os_habit_logs_user_exp_day_idx` ON `personal_os_habit_logs` (`user_id`,`experiment_id`,`day`);--> statement-breakpoint
CREATE TABLE `personal_os_habits` (
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`name` text NOT NULL,
	`slot` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `experiment_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_mutations` (
	`user_id` text NOT NULL,
	`client_mutation_id` text NOT NULL,
	`response_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `client_mutation_id`)
);
--> statement-breakpoint
CREATE TABLE `personal_os_reflections` (
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`day` text NOT NULL,
	`answers_json` text NOT NULL,
	`free_text` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `experiment_id`, `day`)
);
--> statement-breakpoint
CREATE INDEX `personal_os_reflections_user_day_idx` ON `personal_os_reflections` (`user_id`,`day`);--> statement-breakpoint
CREATE TABLE `personal_os_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`experiment_id` text NOT NULL,
	`title` text NOT NULL,
	`status` text NOT NULL,
	`due_date` text,
	`priority` integer DEFAULT false NOT NULL,
	`completed_on` text,
	`source` text NOT NULL,
	`repeat_rule` text DEFAULT 'none' NOT NULL,
	`project_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `personal_os_tasks_user_exp_status_idx` ON `personal_os_tasks` (`user_id`,`experiment_id`,`status`);