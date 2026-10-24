CREATE TABLE `project_workspace_profiles` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`workspace_kind` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_workspace_profile_kind" CHECK("project_workspace_profiles"."workspace_kind" IN ('patent'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_workspace_profile_owner_kind_idx` ON `project_workspace_profiles` (`user_id`,`workspace_kind`);