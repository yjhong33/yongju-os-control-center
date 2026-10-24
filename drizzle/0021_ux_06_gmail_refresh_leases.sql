CREATE TABLE `gmail_project_message_labels` (
	`user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`label_id` text NOT NULL,
	`mapping_state` text DEFAULT 'mapped' NOT NULL,
	`linked_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `message_id`, `label_id`),
	FOREIGN KEY (`user_id`,`message_id`) REFERENCES `gmail_project_messages`(`user_id`,`message_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`label_id`) REFERENCES `gmail_project_bindings`(`user_id`,`label_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gmail_project_message_labels_state" CHECK("gmail_project_message_labels"."mapping_state" IN ('mapped','project_conflict'))
);
--> statement-breakpoint
CREATE TABLE `gmail_sync_controls` (
	`user_id` text PRIMARY KEY NOT NULL,
	`generation` integer NOT NULL,
	`lease_token` text,
	`lease_expires_at` integer,
	`last_attempt_at` integer,
	`last_success_at` integer,
	`failure_code` text,
	`backoff_until` integer,
	`failure_count` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `gmail_connection`(`user_id`) ON UPDATE no action ON DELETE no action
);
