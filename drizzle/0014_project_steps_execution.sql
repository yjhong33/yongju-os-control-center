CREATE TABLE `project_steps` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`client_id` text,
	`title` text NOT NULL,
	`note` text,
	`status` text NOT NULL,
	`is_next` integer DEFAULT 0 NOT NULL,
	`position` integer NOT NULL,
	`due_on` text,
	`revisit_on` text,
	`wait_reason` text,
	`verification` text,
	`evidence_kind` text,
	`evidence_ref` text,
	`evidence_note` text,
	`done_at` text,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_steps_status" CHECK("project_steps"."status" IN ('todo','doing','waiting','blocked','done')),
	CONSTRAINT "project_steps_verification" CHECK("project_steps"."verification" IS NULL OR "project_steps"."verification" IN ('unverified','verified')),
	CONSTRAINT "project_steps_evidence_kind" CHECK("project_steps"."evidence_kind" IS NULL OR "project_steps"."evidence_kind" IN ('note','url','text','library'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_steps_owner_id_idx` ON `project_steps` (`user_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `project_steps_client_idx` ON `project_steps` (`user_id`,`client_id`) WHERE "project_steps"."client_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `project_steps_one_next_idx` ON `project_steps` (`user_id`,`project_id`) WHERE "project_steps"."is_next" = 1 AND "project_steps"."archived_at" IS NULL;--> statement-breakpoint
CREATE INDEX `project_steps_user_project_idx` ON `project_steps` (`user_id`,`project_id`,`position`);--> statement-breakpoint
CREATE INDEX `project_steps_user_due_idx` ON `project_steps` (`user_id`,`status`,`due_on`);--> statement-breakpoint
ALTER TABLE `life_goals` ADD `archived_at` text;--> statement-breakpoint
ALTER TABLE `life_projects` ADD `target_date` text;--> statement-breakpoint
ALTER TABLE `life_projects` ADD `archived_at` text;