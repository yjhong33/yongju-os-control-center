CREATE TABLE `personal_os_day_misses` (
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`date` text NOT NULL,
	`causes_json` text NOT NULL,
	`note` text,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `item_id`, `date`),
	FOREIGN KEY (`user_id`,`item_id`) REFERENCES `personal_os_day_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `personal_os_day_misses_date_idx` ON `personal_os_day_misses` (`user_id`,`date`);