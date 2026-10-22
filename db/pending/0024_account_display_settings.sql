-- Pending: remote application requires explicit database approval. Not in deployment migration chain.
CREATE TABLE account_display_settings (
 user_id TEXT PRIMARY KEY NOT NULL,
 payload TEXT NOT NULL,
 version INTEGER NOT NULL,
 updated_at TEXT NOT NULL
);
