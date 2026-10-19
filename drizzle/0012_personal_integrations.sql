CREATE TABLE `calendar_connection` (
	`source` text DEFAULT 'unverified' NOT NULL,
	`user_id` text PRIMARY KEY NOT NULL,
	`token_enc` text NOT NULL,
	`scopes` text NOT NULL,
	`state` text NOT NULL,
	`generation` integer NOT NULL,
	`last_success_at` integer,
	`failure` text
);
--> statement-breakpoint
CREATE TABLE `calendar_events` (
	`source` text DEFAULT 'unverified' NOT NULL,
	`user_id` text NOT NULL,
	`event_id` text NOT NULL,
	`payload` text NOT NULL,
	`fetched_at` integer NOT NULL,
	`generation` integer NOT NULL,
	PRIMARY KEY(`user_id`, `event_id`)
);
--> statement-breakpoint
CREATE TABLE `calendar_oauth_states` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`verifier_enc` text NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`generation` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `calendar_write_ops` (
	`source` text DEFAULT 'unverified' NOT NULL,
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`event_id` text NOT NULL,
	`kind` text NOT NULL,
	`digest` text NOT NULL,
	`state` text NOT NULL,
	`generation` integer NOT NULL,
	`expected_etag` text,
	`desired_json` text NOT NULL,
	`result_json` text,
	`at` integer NOT NULL,
	`error` text,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `weather_cache` (
	`user_id` text PRIMARY KEY NOT NULL,
	`location_version` integer NOT NULL,
	`payload` text,
	`fetched_at` integer,
	`attempt_at` integer NOT NULL,
	`claim_until` integer NOT NULL,
	`claim_token` text NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE TABLE `weather_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`latitude` text NOT NULL,
	`longitude` text NOT NULL,
	`version` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `life_projects` ADD `pinned` integer DEFAULT 0 NOT NULL;