CREATE TABLE `ai_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`run_id` text NOT NULL,
	`decision` text NOT NULL,
	`note` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_reviews_user_run_created_idx` ON `ai_reviews` (`user_id`,`run_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `ai_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`execution_mode` text NOT NULL,
	`status` text NOT NULL,
	`output_text` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_runs_user_request_created_idx` ON `ai_runs` (`user_id`,`request_id`,`created_at`);