CREATE TABLE `gmail_project_attachments` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`message_id` text NOT NULL,
	`attachment_id` text NOT NULL,
	`filename` text NOT NULL,
	`mime_type` text NOT NULL,
	`byte_size` integer NOT NULL,
	`content_hash` text,
	`encrypted_data` text,
	`imported_at` integer,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`message_id`) REFERENCES `gmail_project_messages`(`user_id`,`message_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gmail_project_attachment_size" CHECK("gmail_project_attachments"."byte_size" >= 0 AND "gmail_project_attachments"."byte_size" <= 524288)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gmail_project_attachment_owner_source_idx` ON `gmail_project_attachments` (`user_id`,`message_id`,`attachment_id`);--> statement-breakpoint
CREATE TABLE `gmail_project_bindings` (
	`user_id` text NOT NULL,
	`label_id` text NOT NULL,
	`label_name` text NOT NULL,
	`project_id` text NOT NULL,
	`category` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `label_id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gmail_project_binding_category" CHECK("gmail_project_bindings"."category" IN ('lam_onboarding','lam_study','patent','general_requests')),
	CONSTRAINT "gmail_project_binding_label_id" CHECK("gmail_project_bindings"."label_id" GLOB 'Label_[0-9]*')
);
--> statement-breakpoint
CREATE INDEX `gmail_project_bindings_owner_project_idx` ON `gmail_project_bindings` (`user_id`,`project_id`,`active`);--> statement-breakpoint
CREATE TABLE `gmail_project_cursors` (
	`user_id` text NOT NULL,
	`label_id` text NOT NULL,
	`page_token` text,
	`complete` integer DEFAULT false NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `label_id`),
	FOREIGN KEY (`user_id`,`label_id`) REFERENCES `gmail_project_bindings`(`user_id`,`label_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `gmail_project_messages` (
	`user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`thread_id` text NOT NULL,
	`label_id` text NOT NULL,
	`project_id` text NOT NULL,
	`library_id` text NOT NULL,
	`category` text NOT NULL,
	`received_at` integer NOT NULL,
	`subject` text NOT NULL,
	`original_url` text NOT NULL,
	`body_hash` text NOT NULL,
	`mapping_state` text DEFAULT 'mapped' NOT NULL,
	`has_attachment` integer DEFAULT false NOT NULL,
	`imported_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `message_id`),
	FOREIGN KEY (`user_id`,`label_id`) REFERENCES `gmail_project_bindings`(`user_id`,`label_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`library_id`) REFERENCES `library_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gmail_project_messages_mapping" CHECK("gmail_project_messages"."mapping_state" IN ('mapped','project_conflict'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gmail_project_messages_owner_library_idx` ON `gmail_project_messages` (`user_id`,`library_id`);--> statement-breakpoint
CREATE INDEX `gmail_project_messages_owner_project_date_idx` ON `gmail_project_messages` (`user_id`,`project_id`,`received_at`);--> statement-breakpoint
CREATE TABLE `project_mail_actions` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`message_id` text NOT NULL,
	`action_key` text NOT NULL,
	`title` text NOT NULL,
	`evidence_excerpt` text NOT NULL,
	`due_on` text,
	`due_state` text DEFAULT 'none' NOT NULL,
	`due_evidence` text,
	`state` text DEFAULT 'candidate' NOT NULL,
	`project_step_id` text,
	`created_by` text DEFAULT 'user' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`message_id`) REFERENCES `gmail_project_messages`(`user_id`,`message_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`project_step_id`) REFERENCES `project_steps`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_mail_action_state" CHECK("project_mail_actions"."state" IN ('candidate','open','done','cancelled')),
	CONSTRAINT "project_mail_action_due" CHECK("project_mail_actions"."due_state" IN ('none','uncertain','confirmed')),
	CONSTRAINT "project_mail_action_creator" CHECK("project_mail_actions"."created_by" IN ('user','agent_assisted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_mail_action_owner_key_idx` ON `project_mail_actions` (`user_id`,`message_id`,`action_key`);--> statement-breakpoint
CREATE TABLE `project_program_events` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`program_id` text NOT NULL,
	`source_id` text,
	`event_key` text NOT NULL,
	`event_type` text NOT NULL,
	`due_at` integer,
	`state` text DEFAULT 'unread' NOT NULL,
	`evidence_url` text,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`program_id`) REFERENCES `project_programs`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`,`source_id`) REFERENCES `project_program_sources`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_program_events_type" CHECK("project_program_events"."event_type" IN ('source_changed','deadline_14d','deadline_7d','deadline_1d')),
	CONSTRAINT "project_program_events_state" CHECK("project_program_events"."state" IN ('unread','read','dismissed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_program_events_owner_key_idx` ON `project_program_events` (`user_id`,`event_key`);--> statement-breakpoint
CREATE TABLE `project_program_sources` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`program_id` text NOT NULL,
	`source_url` text NOT NULL,
	`last_checked_at` integer,
	`last_success_at` integer,
	`etag` text,
	`last_modified` text,
	`content_hash` text,
	`state` text DEFAULT 'pending' NOT NULL,
	`failure_count` integer DEFAULT 0 NOT NULL,
	`next_check_at` integer,
	`last_error_code` text,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`program_id`) REFERENCES `project_programs`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_program_sources_state" CHECK("project_program_sources"."state" IN ('pending','ok','changed','error','paused')),
	CONSTRAINT "project_program_sources_failure_count" CHECK("project_program_sources"."failure_count" >= 0 AND "project_program_sources"."failure_count" <= 3)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_program_sources_owner_url_idx` ON `project_program_sources` (`user_id`,`program_id`,`source_url`);--> statement-breakpoint
CREATE TABLE `project_programs` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`organizer` text,
	`target_year` integer NOT NULL,
	`source_url` text NOT NULL,
	`form_url` text,
	`application_opens_on` text,
	`application_closes_on` text,
	`dates_confirmed` integer DEFAULT false NOT NULL,
	`eligibility_json` text DEFAULT '[]' NOT NULL,
	`required_materials_json` text DEFAULT '[]' NOT NULL,
	`writing_state` text DEFAULT 'not_started' NOT NULL,
	`status` text DEFAULT 'reference' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_programs_status" CHECK("project_programs"."status" IN ('reference','monitoring','open','closed','unverified')),
	CONSTRAINT "project_programs_writing" CHECK("project_programs"."writing_state" IN ('not_started','collecting','drafting','review'))
);
--> statement-breakpoint
CREATE INDEX `project_programs_owner_project_year_idx` ON `project_programs` (`user_id`,`project_id`,`target_year`);--> statement-breakpoint
CREATE TABLE `project_reminder_settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`timezone` text DEFAULT 'Asia/Seoul' NOT NULL,
	`weekly_check_enabled` integer DEFAULT true NOT NULL,
	`deadline_offsets_json` text DEFAULT '[14,7,1]' NOT NULL,
	`last_run_at` integer,
	`last_success_at` integer,
	`last_failure_code` text,
	`updated_at` integer NOT NULL
);
