CREATE TABLE `library_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`source_service` text NOT NULL,
	`source_ref` text,
	`dedupe_key` text NOT NULL,
	`received_on` text NOT NULL,
	`topic` text,
	`summary` text,
	`body` text,
	`goal_id` text,
	`project_id` text,
	`read_at` text,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `library_items_user_dedupe_idx` ON `library_items` (`user_id`,`dedupe_key`);--> statement-breakpoint
CREATE INDEX `library_items_user_received_idx` ON `library_items` (`user_id`,`received_on`,`created_at`);