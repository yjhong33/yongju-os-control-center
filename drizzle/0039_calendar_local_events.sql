CREATE TABLE `calendar_local_event_mutations` (
	`user_id` text NOT NULL,
	`op_id` text NOT NULL,
	`request_hash` text NOT NULL,
	`response_json` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `op_id`)
);
--> statement-breakpoint
CREATE TABLE `calendar_local_events` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`title` text NOT NULL,
	`all_day` integer NOT NULL,
	`start_at` text NOT NULL,
	`end_at` text NOT NULL,
	`first_date` text NOT NULL,
	`last_date` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	CONSTRAINT "calendar_local_events_all_day" CHECK("calendar_local_events"."all_day" IN (0,1))
);
--> statement-breakpoint
CREATE INDEX `calendar_local_events_range_idx` ON `calendar_local_events` (`user_id`,`first_date`,`last_date`);