CREATE TABLE `notion_read_state` (
	`scope` text PRIMARY KEY NOT NULL,
	`last_attempt_at` text NOT NULL,
	`result` text NOT NULL,
	`failure` text,
	`last_success_at` text
);
--> statement-breakpoint
CREATE TABLE `notion_snapshot` (
	`scope` text PRIMARY KEY NOT NULL,
	`schema_version` integer NOT NULL,
	`snapshot_json` text NOT NULL,
	`content_hash` text NOT NULL,
	`success_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`retained_until` text NOT NULL
);
