CREATE TABLE `gmail_attention_messages` (
	`user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`thread_id` text NOT NULL,
	`sender` text NOT NULL,
	`sender_email` text NOT NULL,
	`subject` text NOT NULL,
	`snippet` text NOT NULL,
	`received_at` integer NOT NULL,
	`labels_json` text NOT NULL,
	`category` text NOT NULL,
	`priority_score` integer NOT NULL,
	`confidence` integer NOT NULL,
	`reason` text NOT NULL,
	`is_attention` integer DEFAULT false NOT NULL,
	`acknowledged_at` integer,
	`snoozed_until` integer,
	`hidden_at` integer,
	`pinned_at` integer,
	`synced_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `message_id`),
	FOREIGN KEY (`user_id`) REFERENCES `gmail_connection`(`user_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "gmail_attention_category" CHECK("gmail_attention_messages"."category" IN ('action_required','important_information','research_insights','daily_briefing','general','low_priority')),
	CONSTRAINT "gmail_attention_score" CHECK("gmail_attention_messages"."priority_score" >= 0 AND "gmail_attention_messages"."priority_score" <= 100),
	CONSTRAINT "gmail_attention_confidence" CHECK("gmail_attention_messages"."confidence" >= 0 AND "gmail_attention_messages"."confidence" <= 100),
	CONSTRAINT "gmail_attention_exposure" CHECK("gmail_attention_messages"."is_attention" IN (0,1))
);
--> statement-breakpoint
CREATE INDEX `gmail_attention_owner_received_idx` ON `gmail_attention_messages` (`user_id`,`received_at`);--> statement-breakpoint
CREATE INDEX `gmail_attention_owner_thread_idx` ON `gmail_attention_messages` (`user_id`,`thread_id`,`received_at`);--> statement-breakpoint
CREATE INDEX `gmail_attention_owner_exposure_idx` ON `gmail_attention_messages` (`user_id`,`is_attention`,`category`,`received_at`);--> statement-breakpoint
CREATE TABLE `gmail_attention_sync` (
	`user_id` text PRIMARY KEY NOT NULL,
	`page_token` text,
	`backfill_complete` integer DEFAULT false NOT NULL,
	`last_attempt_at` integer,
	`last_success_at` integer,
	`failure_code` text,
	`next_allowed_at` integer,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `gmail_connection`(`user_id`) ON UPDATE no action ON DELETE no action
);
