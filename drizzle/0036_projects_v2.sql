CREATE TABLE `project_calendar_colors` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`color_id` integer NOT NULL,
	`version` integer NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "project_calendar_color_range" CHECK("project_calendar_colors"."color_id" BETWEEN 1 AND 11)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_calendar_colors_owner_color_idx` ON `project_calendar_colors` (`user_id`,`color_id`);--> statement-breakpoint
CREATE TABLE `project_milestones` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`due_on` text,
	`done_at` text,
	`position` integer NOT NULL,
	`version` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `project_milestones_order_idx` ON `project_milestones` (`user_id`,`project_id`,`position`,`id`);--> statement-breakpoint
CREATE TABLE `project_weekly_reviews` (
	`user_id` text NOT NULL,
	`project_id` text NOT NULL,
	`week_start` text NOT NULL,
	`completed_summary` text NOT NULL,
	`next_actions_json` text NOT NULL,
	`version` integer NOT NULL,
	PRIMARY KEY(`user_id`, `project_id`, `week_start`),
	FOREIGN KEY (`user_id`,`project_id`) REFERENCES `life_projects`(`user_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `start_at` integer;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `end_at` integer;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `calendar_id` text;--> statement-breakpoint
ALTER TABLE `calendar_events` ADD `color_id` integer;--> statement-breakpoint
--> statement-breakpoint
ALTER TABLE `life_projects` ADD `kind` text DEFAULT 'goal' NOT NULL CHECK(kind IN ('habit','goal'));--> statement-breakpoint
ALTER TABLE `life_projects` ADD `why` text;--> statement-breakpoint
CREATE INDEX `life_projects_habit_active_idx` ON `life_projects` (`user_id`,`kind`,`status`,`archived_at`,`period_end`,`period_start`);--> statement-breakpoint
CREATE INDEX `life_projects_owner_title_idx` ON `life_projects` (`user_id`,`title`);
--> statement-breakpoint
UPDATE life_projects SET kind='habit' WHERE id LIKE 'experiment-%';
--> statement-breakpoint
CREATE TRIGGER projects_v2_legacy_habit AFTER INSERT ON life_projects WHEN NEW.id LIKE 'experiment-%' AND NEW.kind='goal' BEGIN
 UPDATE life_projects SET kind='habit' WHERE user_id=NEW.user_id AND id=NEW.id;
END;

--> statement-breakpoint
UPDATE calendar_events SET calendar_id=CASE WHEN json_valid(payload) THEN coalesce(json_extract(payload,'$.__calendarId'),'primary') ELSE NULL END,color_id=CASE WHEN json_valid(payload) THEN CASE WHEN CAST(json_extract(payload,'$.colorId') AS TEXT) IN ('1','2','3','4','5','6','7','8','9','10','11') THEN CAST(json_extract(payload,'$.colorId') AS INTEGER) ELSE NULL END ELSE NULL END,start_at=CASE WHEN json_valid(payload) THEN CAST(round((julianday(coalesce(json_extract(payload,'$.start.dateTime'),json_extract(payload,'$.start.date')||'T00:00:00+09:00'))-2440587.5)*86400000) AS INTEGER) ELSE NULL END,end_at=CASE WHEN json_valid(payload) THEN CAST(round((julianday(coalesce(json_extract(payload,'$.end.dateTime'),json_extract(payload,'$.end.date')||'T00:00:00+09:00'))-2440587.5)*86400000) AS INTEGER) ELSE NULL END;

--> statement-breakpoint
CREATE TRIGGER projects_v2_calendar_insert AFTER INSERT ON calendar_events BEGIN
 UPDATE calendar_events SET calendar_id=CASE WHEN json_valid(payload) THEN coalesce(json_extract(payload,'$.__calendarId'),'primary') ELSE NULL END,color_id=CASE WHEN json_valid(payload) THEN CASE WHEN CAST(json_extract(payload,'$.colorId') AS TEXT) IN ('1','2','3','4','5','6','7','8','9','10','11') THEN CAST(json_extract(payload,'$.colorId') AS INTEGER) ELSE NULL END ELSE NULL END,start_at=CASE WHEN json_valid(payload) THEN CAST(round((julianday(coalesce(json_extract(payload,'$.start.dateTime'),json_extract(payload,'$.start.date')||'T00:00:00+09:00'))-2440587.5)*86400000) AS INTEGER) ELSE NULL END,end_at=CASE WHEN json_valid(payload) THEN CAST(round((julianday(coalesce(json_extract(payload,'$.end.dateTime'),json_extract(payload,'$.end.date')||'T00:00:00+09:00'))-2440587.5)*86400000) AS INTEGER) ELSE NULL END WHERE user_id=NEW.user_id AND event_id=NEW.event_id;
END;

--> statement-breakpoint
CREATE TRIGGER projects_v2_calendar_update AFTER UPDATE OF payload ON calendar_events WHEN OLD.payload IS NOT NEW.payload BEGIN
 UPDATE calendar_events SET calendar_id=CASE WHEN json_valid(payload) THEN coalesce(json_extract(payload,'$.__calendarId'),'primary') ELSE NULL END,color_id=CASE WHEN json_valid(payload) THEN CASE WHEN CAST(json_extract(payload,'$.colorId') AS TEXT) IN ('1','2','3','4','5','6','7','8','9','10','11') THEN CAST(json_extract(payload,'$.colorId') AS INTEGER) ELSE NULL END ELSE NULL END,start_at=CASE WHEN json_valid(payload) THEN CAST(round((julianday(coalesce(json_extract(payload,'$.start.dateTime'),json_extract(payload,'$.start.date')||'T00:00:00+09:00'))-2440587.5)*86400000) AS INTEGER) ELSE NULL END,end_at=CASE WHEN json_valid(payload) THEN CAST(round((julianday(coalesce(json_extract(payload,'$.end.dateTime'),json_extract(payload,'$.end.date')||'T00:00:00+09:00'))-2440587.5)*86400000) AS INTEGER) ELSE NULL END WHERE user_id=NEW.user_id AND event_id=NEW.event_id;
END;

--> statement-breakpoint
CREATE INDEX `calendar_events_owner_range_idx` ON `calendar_events` (`user_id`,`generation`,`calendar_id`,`start_at`);
