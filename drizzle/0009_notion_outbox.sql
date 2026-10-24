CREATE TABLE `notion_apply_requests` (
	`user_id` text NOT NULL,
	`request_key` text NOT NULL,
	`fingerprint` text NOT NULL,
	`ids` text NOT NULL,
	`result` text,
	PRIMARY KEY(`user_id`, `request_key`)
);
--> statement-breakpoint
CREATE TABLE `notion_attempts` (
	`user_id` text NOT NULL,
	`outbox_id` text NOT NULL,
	`attempt` integer NOT NULL,
	`revision` integer NOT NULL,
	`intent` text NOT NULL,
	`at` integer NOT NULL,
	`source` text DEFAULT 'local_fixture' NOT NULL,
	PRIMARY KEY(`user_id`, `outbox_id`, `attempt`),
	FOREIGN KEY (`user_id`,`outbox_id`) REFERENCES `notion_outbox`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_attempt_source" CHECK("notion_attempts"."source"='local_fixture')
);
--> statement-breakpoint
CREATE TABLE `notion_outbox` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`target_id` text NOT NULL,
	`item_id` text NOT NULL,
	`revision` integer NOT NULL,
	`digest` text NOT NULL,
	`state` text NOT NULL,
	`version` integer NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`item_id`,`target_id`) REFERENCES `notion_item_links`(`user_id`,`id`,`target_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_outbox_revisions` (
	`user_id` text NOT NULL,
	`outbox_id` text NOT NULL,
	`revision` integer NOT NULL,
	`digest` text NOT NULL,
	`entry` text NOT NULL,
	PRIMARY KEY(`user_id`, `outbox_id`, `revision`),
	FOREIGN KEY (`user_id`,`outbox_id`) REFERENCES `notion_outbox`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_preview_items` (
	`user_id` text NOT NULL,
	`preview_id` text NOT NULL,
	`outbox_id` text NOT NULL,
	`consumed` integer NOT NULL,
	`binding` text NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`user_id`, `preview_id`, `outbox_id`),
	FOREIGN KEY (`user_id`,`preview_id`) REFERENCES `notion_previews`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`outbox_id`) REFERENCES `notion_outbox`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_previews` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`version` integer NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `notion_repository_state` (
	`user_id` text PRIMARY KEY NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`sequence` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notion_result_ledger` (
	`user_id` text NOT NULL,
	`outbox_id` text NOT NULL,
	`version` integer NOT NULL,
	`state` text NOT NULL,
	`at` integer NOT NULL,
	`payload` text NOT NULL,
	`source` text DEFAULT 'local_fixture' NOT NULL,
	PRIMARY KEY(`user_id`, `outbox_id`, `version`),
	FOREIGN KEY (`user_id`,`outbox_id`) REFERENCES `notion_outbox`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_ledger_source" CHECK("notion_result_ledger"."source"='local_fixture')
);

--> statement-breakpoint
CREATE TRIGGER notion_outbox_revisions_update_immutable BEFORE UPDATE ON notion_outbox_revisions BEGIN SELECT RAISE(ABORT, 'immutable_local_ledger'); END;

--> statement-breakpoint
CREATE TRIGGER notion_outbox_revisions_delete_immutable BEFORE DELETE ON notion_outbox_revisions BEGIN SELECT RAISE(ABORT, 'immutable_local_ledger'); END;

--> statement-breakpoint
CREATE TRIGGER notion_attempts_update_immutable BEFORE UPDATE ON notion_attempts BEGIN SELECT RAISE(ABORT, 'immutable_local_ledger'); END;

--> statement-breakpoint
CREATE TRIGGER notion_attempts_delete_immutable BEFORE DELETE ON notion_attempts BEGIN SELECT RAISE(ABORT, 'immutable_local_ledger'); END;

--> statement-breakpoint
CREATE TRIGGER notion_result_ledger_update_immutable BEFORE UPDATE ON notion_result_ledger BEGIN SELECT RAISE(ABORT, 'immutable_local_ledger'); END;

--> statement-breakpoint
CREATE TRIGGER notion_result_ledger_delete_immutable BEFORE DELETE ON notion_result_ledger BEGIN SELECT RAISE(ABORT, 'immutable_local_ledger'); END;
