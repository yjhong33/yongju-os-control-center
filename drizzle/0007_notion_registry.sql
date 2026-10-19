CREATE TABLE `notion_item_links` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`target_id` text NOT NULL,
	`page_id` text NOT NULL,
	`project_id` text NOT NULL,
	`entity_type` text DEFAULT 'project' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_link_project_only" CHECK("notion_item_links"."entity_type" = 'project')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notion_links_owner_page_idx` ON `notion_item_links` (`user_id`,`page_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `notion_links_owner_project_idx` ON `notion_item_links` (`user_id`,`project_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `notion_links_owner_target_idx` ON `notion_item_links` (`user_id`,`id`,`target_id`);--> statement-breakpoint
CREATE TABLE `notion_option_maps` (
	`user_id` text NOT NULL,
	`map_id` text NOT NULL,
	`app_value` text NOT NULL,
	`option_id` text NOT NULL,
	PRIMARY KEY(`user_id`, `map_id`, `app_value`),
	FOREIGN KEY (`user_id`,`map_id`) REFERENCES `notion_property_maps`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notion_property_maps` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`target_id` text NOT NULL,
	`app_field` text NOT NULL,
	`property_id` text NOT NULL,
	`notion_type` text NOT NULL,
	`version` integer NOT NULL,
	`confirmed` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`target_id`) REFERENCES `notion_targets`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_map_field" CHECK("notion_property_maps"."app_field" IN ('status','next_action','planned_on'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notion_maps_owner_field_idx` ON `notion_property_maps` (`user_id`,`target_id`,`app_field`);--> statement-breakpoint
CREATE UNIQUE INDEX `notion_maps_owner_property_idx` ON `notion_property_maps` (`user_id`,`target_id`,`property_id`);--> statement-breakpoint
CREATE TABLE `notion_sync_base` (
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`app_field` text NOT NULL,
	`value_json` text NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`user_id`, `item_id`, `app_field`),
	FOREIGN KEY (`user_id`,`item_id`) REFERENCES `notion_item_links`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notion_base_field" CHECK("notion_sync_base"."app_field" IN ('status','next_action','planned_on'))
);
--> statement-breakpoint
CREATE TABLE `notion_targets` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`object_id` text NOT NULL,
	`object_type` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`verification` text DEFAULT 'unverified' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`mapping_revision` integer DEFAULT 0 NOT NULL,
	`schema_revision` integer DEFAULT 0 NOT NULL,
	`permission_revision` integer DEFAULT 0 NOT NULL,
	`confirmation_revision` integer DEFAULT 0 NOT NULL,
	`fixture_read` integer DEFAULT false NOT NULL,
	`fixture_write` integer DEFAULT false NOT NULL,
	`schema_json` text,
	PRIMARY KEY(`user_id`, `id`),
	CONSTRAINT "notion_target_type" CHECK("notion_targets"."object_type" IN ('data_source','page')),
	CONSTRAINT "notion_target_status" CHECK("notion_targets"."status" IN ('active','paused','removed')),
	CONSTRAINT "notion_target_verification" CHECK("notion_targets"."verification" = 'unverified')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notion_targets_owner_object_idx` ON `notion_targets` (`user_id`,`object_type`,`object_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `life_projects_owner_id_idx` ON `life_projects` (`user_id`,`id`);