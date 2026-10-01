CREATE TABLE `ai_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`request_text` text NOT NULL,
	`desired_output` text,
	`requested_role` text NOT NULL,
	`goal_id` text,
	`project_id` text,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_requests_user_created_idx` ON `ai_requests` (`user_id`,`created_at`);