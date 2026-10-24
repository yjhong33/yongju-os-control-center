CREATE TABLE `notion_api_connections` (
	`user_id` text NOT NULL,
	`target_id` text NOT NULL,
	`mode` text NOT NULL,
	`version` integer NOT NULL,
	`read_state` text NOT NULL,
	`schema_json` text NOT NULL,
	`checked_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `target_id`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_api_mode" CHECK("notion_api_connections"."mode" IN ('mock','live'))
);
--> statement-breakpoint
CREATE TABLE `notion_api_events` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`target_id` text NOT NULL,
	`outbox_id` text,
	`mode` text NOT NULL,
	`kind` text NOT NULL,
	`at` integer NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`outbox_id`) REFERENCES `notion_outbox`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_api_event_mode" CHECK("notion_api_events"."mode" IN ('mock','live'))
);

--> statement-breakpoint
ALTER TABLE notion_property_maps ADD COLUMN options_json text;

--> statement-breakpoint
CREATE TRIGGER notion_api_events_update_immutable BEFORE UPDATE ON notion_api_events BEGIN SELECT RAISE(ABORT, 'immutable_api_evidence'); END;

--> statement-breakpoint
CREATE TRIGGER notion_api_events_delete_immutable BEFORE DELETE ON notion_api_events BEGIN SELECT RAISE(ABORT, 'immutable_api_evidence'); END;
