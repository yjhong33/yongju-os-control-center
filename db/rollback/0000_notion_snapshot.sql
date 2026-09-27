-- Destructive rollback. Apply only after explicit approval and after reverting the Worker.
DROP TABLE IF EXISTS notion_read_state;
DROP TABLE IF EXISTS notion_snapshot;
