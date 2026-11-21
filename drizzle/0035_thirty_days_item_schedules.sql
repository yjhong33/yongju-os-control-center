CREATE TABLE `personal_os_day_item_schedules` (
	`user_id` text NOT NULL,
	`item_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`weekdays` integer NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `item_id`, `effective_from`),
	FOREIGN KEY (`user_id`,`item_id`) REFERENCES `personal_os_day_items`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
