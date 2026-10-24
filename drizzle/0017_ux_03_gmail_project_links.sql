CREATE TABLE `gmail_connection` (
	`user_id` text PRIMARY KEY NOT NULL,
	`token_enc` text NOT NULL,
	`scopes` text NOT NULL,
	`state` text NOT NULL,
	`generation` integer NOT NULL,
	`last_read_at` integer,
	`failure` text
);
--> statement-breakpoint
CREATE TABLE `gmail_imports` (
	`user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`thread_id` text NOT NULL,
	`library_id` text NOT NULL,
	`received_at` integer NOT NULL,
	`lesson_date` text,
	`day_number` integer,
	`relation_kind` text NOT NULL,
	`related_message_id` text,
	PRIMARY KEY(`user_id`, `message_id`),
	FOREIGN KEY (`user_id`,`library_id`) REFERENCES `library_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`related_message_id`) REFERENCES `gmail_imports`(`user_id`,`message_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gmail_imports_relation" CHECK("gmail_imports"."relation_kind" IN ('original','supplement','update','unknown'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gmail_imports_owner_library_idx` ON `gmail_imports` (`user_id`,`library_id`);--> statement-breakpoint
CREATE INDEX `gmail_imports_owner_day_idx` ON `gmail_imports` (`user_id`,`day_number`,`lesson_date`,`received_at`);--> statement-breakpoint
CREATE TABLE `gmail_oauth_states` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`verifier_enc` text NOT NULL,
	`expires_at` integer NOT NULL,
	`consumed_at` integer,
	`generation` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `project_module_links` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`module_id` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_module_links_module" CHECK("project_module_links"."module_id" IN ('lam','yongju-os'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_module_links_owner_module_idx` ON `project_module_links` (`user_id`,`module_id`);