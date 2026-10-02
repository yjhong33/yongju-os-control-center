-- Destructive rollback. Apply only after explicit approval and after reverting the Worker.
DROP INDEX IF EXISTS `ai_reviews_user_run_created_idx`;
DROP TABLE IF EXISTS `ai_reviews`;
DROP INDEX IF EXISTS `ai_runs_user_request_created_idx`;
DROP TABLE IF EXISTS `ai_runs`;
