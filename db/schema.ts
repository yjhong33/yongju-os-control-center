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

export const lifeDomains = sqliteTable(
  "life_domains",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    archivedAt: text("archived_at"),
  },
  (table) => [index("life_domains_user_archived_idx").on(table.userId, table.archivedAt)],
);

export const lifeGoals = sqliteTable(
  "life_goals",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    domainId: text("domain_id"),
    title: text("title").notNull(),
    description: text("description"),
    targetDate: text("target_date"),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("life_goals_user_status_idx").on(table.userId, table.status)],
);

export const lifeProjects = sqliteTable(
  "life_projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    goalId: text("goal_id"),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("life_projects_user_status_idx").on(table.userId, table.status)],
);

export const lifeJournalEntries = sqliteTable(
  "life_journal_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    occurredAt: text("occurred_at").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    goalId: text("goal_id"),
    projectId: text("project_id"),
    sourceType: text("source_type").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("life_journal_user_date_idx").on(table.userId, table.occurredAt, table.createdAt)],
);
