CREATE TABLE `calendar_event_check_mutations` (
	`user_id` text NOT NULL,
	`client_mutation_id` text NOT NULL,
	`request_hash` text NOT NULL,
	`response_json` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `client_mutation_id`)
);
--> statement-breakpoint
CREATE TABLE `calendar_event_checks` (
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`calendar_id` text NOT NULL,
	`event_id` text NOT NULL,
	`checked_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `date`, `calendar_id`, `event_id`)
);
