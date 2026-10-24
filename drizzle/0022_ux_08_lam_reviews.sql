CREATE TABLE `lam_source_reviews` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`source_id` text NOT NULL,
	`source_revision` text NOT NULL,
	`reviewed` integer DEFAULT false NOT NULL,
	`reviewed_at` text,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`, `source_id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "lam_source_reviews_reviewed" CHECK("lam_source_reviews"."reviewed" IN (0,1))
);
