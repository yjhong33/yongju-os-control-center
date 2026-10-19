-- Exact records identified by the approved trial-data workflow. Never infer from title or date.
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT user_id, 'project', id, 'synthetic_confirmed', 'explicit_approved_trial_project_id', datetime('now')
FROM life_projects
WHERE id = 'fb948fe1-7f58-46ed-98b5-ac86f31ba76c';
--> statement-breakpoint
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT user_id, 'library', id, 'synthetic_confirmed', 'explicit_approved_trial_library_id', datetime('now')
FROM library_items
WHERE id = '3d46d614-a2b8-448f-af57-49f4c7315f82';
--> statement-breakpoint
INSERT OR IGNORE INTO record_provenance (user_id, record_type, record_id, classification, evidence, created_at)
SELECT l.user_id, 'lam', l.id, 'synthetic_confirmed', 'linked_to_explicit_approved_trial_library_id', datetime('now')
FROM lam_journal_entries l
JOIN lam_insight_links x ON x.user_id = l.user_id AND x.lam_id = l.id
WHERE x.library_id = '3d46d614-a2b8-448f-af57-49f4c7315f82';
