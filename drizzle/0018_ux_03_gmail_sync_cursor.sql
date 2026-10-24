CREATE TABLE `gmail_sync_cursors` (
	`user_id` text NOT NULL,
	`label_name` text NOT NULL,
	`page_token` text,
	`complete` integer DEFAULT false NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `label_name`),
	CONSTRAINT "gmail_sync_cursors_label" CHECK("gmail_sync_cursors"."label_name" IN ('Study','Daily'))
);
