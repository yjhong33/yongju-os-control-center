CREATE TABLE `gmail_attention_messages_next` (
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
	CONSTRAINT "gmail_attention_category" CHECK("gmail_attention_messages_next"."category" IN ('action_required','important_information','research_insights','daily_briefing','general','promotions','low_priority')),
	CONSTRAINT "gmail_attention_score" CHECK("gmail_attention_messages_next"."priority_score" >= 0 AND "gmail_attention_messages_next"."priority_score" <= 100),
	CONSTRAINT "gmail_attention_confidence" CHECK("gmail_attention_messages_next"."confidence" >= 0 AND "gmail_attention_messages_next"."confidence" <= 100),
	CONSTRAINT "gmail_attention_exposure" CHECK("gmail_attention_messages_next"."is_attention" IN (0,1))
);
--> statement-breakpoint
INSERT INTO gmail_attention_messages_next (user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,acknowledged_at,snoozed_until,hidden_at,pinned_at,synced_at)
SELECT user_id,message_id,thread_id,sender,sender_email,subject,snippet,received_at,labels_json,category,priority_score,confidence,reason,is_attention,acknowledged_at,snoozed_until,hidden_at,pinned_at,synced_at FROM gmail_attention_messages;
--> statement-breakpoint
DROP TABLE gmail_attention_messages;
--> statement-breakpoint
ALTER TABLE gmail_attention_messages_next RENAME TO gmail_attention_messages;
--> statement-breakpoint
CREATE INDEX `gmail_attention_owner_received_idx` ON `gmail_attention_messages` (`user_id`,`received_at`);--> statement-breakpoint
CREATE INDEX `gmail_attention_owner_thread_idx` ON `gmail_attention_messages` (`user_id`,`thread_id`,`received_at`);--> statement-breakpoint
CREATE INDEX `gmail_attention_owner_exposure_idx` ON `gmail_attention_messages` (`user_id`,`is_attention`,`category`,`received_at`);
