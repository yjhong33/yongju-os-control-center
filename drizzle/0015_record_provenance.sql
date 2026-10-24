CREATE TABLE `record_provenance` (
	`user_id` text NOT NULL,
	`record_type` text NOT NULL,
	`record_id` text NOT NULL,
	`classification` text NOT NULL,
	`evidence` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `record_type`, `record_id`),
	CONSTRAINT "record_provenance_type" CHECK("record_provenance"."record_type" IN ('goal','project','journal','library','lam','weekly')),
	CONSTRAINT "record_provenance_class" CHECK("record_provenance"."classification" IN ('synthetic_confirmed','user_authored'))
);
--> statement-breakpoint
CREATE INDEX `record_provenance_owner_class_idx` ON `record_provenance` (`user_id`,`classification`,`record_type`);
--> statement-breakpoint
-- Backfill only records with durable, explicit synthetic evidence. Missing rows remain unknown.
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT user_id, 'project', project_id, 'synthetic_confirmed', 'explicit_test_notion_page_link', datetime('now')
FROM notion_item_links
WHERE page_id = '3fa1b1c9b6f380e9962ff3b6145076df';
--> statement-breakpoint
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT user_id, 'library', id, 'synthetic_confirmed', 'explicit_synthetic_source_reference', datetime('now')
FROM library_items
WHERE source_ref LIKE '%/synthetic-original%';
--> statement-breakpoint
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT user_id, 'lam', id, 'synthetic_confirmed', 'explicit_approved_synthetic_record_id', datetime('now')
FROM lam_journal_entries
WHERE id = 'e4dc6c1b-accf-4de2-ba2a-096d34b55cdd';
--> statement-breakpoint
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT l.user_id, 'lam', l.id, 'synthetic_confirmed', 'linked_to_explicit_synthetic_library_source', datetime('now')
FROM lam_journal_entries l
JOIN lam_insight_links x ON x.user_id = l.user_id AND x.lam_id = l.id
JOIN library_items i ON i.user_id = x.user_id AND i.id = x.library_id
WHERE i.source_ref LIKE '%/synthetic-original%';
