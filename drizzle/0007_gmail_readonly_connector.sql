CREATE TABLE `gmail_attention_mutations` (
	`user_id` text NOT NULL,
	`client_mutation_id` text NOT NULL,
	`response_json` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `client_mutation_id`)
);
--> statement-breakpoint
CREATE TABLE `gmail_attention_status` (
	`user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`thread_id` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`snoozed_until` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `message_id`)
);
--> statement-breakpoint
CREATE INDEX `gmail_attention_status_user_thread_idx` ON `gmail_attention_status` (`user_id`,`thread_id`);--> statement-breakpoint
CREATE TABLE `gmail_connections` (
	`user_id` text PRIMARY KEY NOT NULL,
	`refresh_token_enc` text NOT NULL,
	`granted_scopes` text NOT NULL,
	`connected_email` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_sync_at` integer,
	`sync_failure` text
);
--> statement-breakpoint
CREATE TABLE `gmail_oauth_states` (
	`state_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`code_verifier` text NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer
);
--> statement-breakpoint
CREATE INDEX `gmail_oauth_states_expiry_idx` ON `gmail_oauth_states` (`expires_at`);