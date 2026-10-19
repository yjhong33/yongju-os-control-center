CREATE TABLE `notion_cursors` (
	`user_id` text NOT NULL,
	`target_id` text NOT NULL,
	`kind` text NOT NULL,
	`watermark` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `target_id`, `kind`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_leases` (
	`user_id` text NOT NULL,
	`target_id` text NOT NULL,
	`kind` text NOT NULL,
	`token` text NOT NULL,
	`fence` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`version` integer NOT NULL,
	PRIMARY KEY(`user_id`, `target_id`, `kind`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_run_items` (
	`user_id` text NOT NULL,
	`run_id` text NOT NULL,
	`page_id` text NOT NULL,
	`edited_at` integer NOT NULL,
	`value_json` text NOT NULL,
	PRIMARY KEY(`user_id`, `run_id`, `page_id`),
	FOREIGN KEY (`user_id`,`run_id`) REFERENCES `notion_runs`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_runs` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`target_id` text NOT NULL,
	`kind` text NOT NULL,
	`token` text NOT NULL,
	`fence` integer NOT NULL,
	`state` text NOT NULL,
	`lower_bound` integer NOT NULL,
	`upper_bound` integer NOT NULL,
	`checkpoint` text,
	`version` integer DEFAULT 1 NOT NULL,
	`source` text DEFAULT 'local_fixture' NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_run_source" CHECK("notion_runs"."source" = 'local_fixture')
);
