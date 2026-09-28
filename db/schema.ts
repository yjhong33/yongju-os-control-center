import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const notionSnapshot = sqliteTable("notion_snapshot", {
  scope: text("scope").primaryKey(),
  schemaVersion: integer("schema_version").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  contentHash: text("content_hash").notNull(),
  successAt: text("success_at").notNull(),
  expiresAt: text("expires_at").notNull(),
  retainedUntil: text("retained_until").notNull(),
});

export const notionReadState = sqliteTable("notion_read_state", {
  scope: text("scope").primaryKey(),
  lastAttemptAt: text("last_attempt_at").notNull(),
  result: text("result").notNull(),
  failure: text("failure"),
  lastSuccessAt: text("last_success_at"),
});

export const lamJournalEntries = sqliteTable(
  "lam_journal_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    studyDate: text("study_date").notNull(),
    dayNumber: integer("day_number"),
    topic: text("topic").notNull(),
    answer: text("answer").notNull(),
    quizScore: integer("quiz_score"),
    keyMistake: text("key_mistake"),
    understanding: integer("understanding"),
    studyMinutes: integer("study_minutes"),
    hardestPart: text("hardest_part"),
    reviewDate: text("review_date"),
    nextDepth: text("next_depth"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("lam_journal_user_date_idx").on(
      table.userId,
      table.studyDate,
      table.createdAt,
    ),
  ],
);
