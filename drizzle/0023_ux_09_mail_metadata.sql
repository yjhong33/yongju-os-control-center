CREATE TABLE `gmail_message_metadata` (
	`user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`metadata_json` text NOT NULL,
	`checked_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `message_id`),
	FOREIGN KEY (`user_id`,`message_id`) REFERENCES `gmail_project_messages`(`user_id`,`message_id`) ON UPDATE no action ON DELETE no action
);
