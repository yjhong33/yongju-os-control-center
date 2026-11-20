CREATE TABLE `weather_daily` (
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`location_version` integer NOT NULL,
	`payload` text,
	`fetched_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `date`, `location_version`)
);
