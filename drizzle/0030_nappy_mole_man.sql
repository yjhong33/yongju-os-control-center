CREATE TABLE `personal_os_day_checks` (
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`date` text NOT NULL,
	`checked_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `item_id`, `date`),
	FOREIGN KEY (`user_id`,`item_id`) REFERENCES `personal_os_day_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_day_checks_date_idx` ON `personal_os_day_checks` (`user_id`,`date`);--> statement-breakpoint
CREATE TABLE `personal_os_day_item_revisions` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`item_id` text NOT NULL,
	`changed_at` text NOT NULL,
	`old_label` text NOT NULL,
	`new_label` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`item_id`) REFERENCES `personal_os_day_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_day_item_revisions_item_idx` ON `personal_os_day_item_revisions` (`user_id`,`item_id`);--> statement-breakpoint
CREATE TABLE `personal_os_day_items` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`label` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at` text NOT NULL,
	`archived_at` text,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_day_items_project_archived_idx` ON `personal_os_day_items` (`user_id`,`project_id`,`archived_at`);--> statement-breakpoint
CREATE TABLE `personal_os_day_reflections` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`date` text NOT NULL,
	`body` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`, `date`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `personal_os_day_weekly_keeps` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`week_start` text NOT NULL,
	`kept` integer NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`, `week_start`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
