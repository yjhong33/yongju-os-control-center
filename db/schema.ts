import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
    periodStart: text("period_start"),
    periodEnd: text("period_end"),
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

export const aiRequests = sqliteTable(
  "ai_requests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    requestText: text("request_text").notNull(),
    desiredOutput: text("desired_output"),
    requestedRole: text("requested_role").notNull(),
    goalId: text("goal_id"),
    projectId: text("project_id"),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("ai_requests_user_created_idx").on(table.userId, table.createdAt)],
);

export const aiRuns = sqliteTable(
  "ai_runs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    requestId: text("request_id").notNull(),
    executionMode: text("execution_mode").notNull(),
    status: text("status").notNull(),
    outputText: text("output_text").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("ai_runs_user_request_created_idx").on(table.userId, table.requestId, table.createdAt)],
);

export const aiReviews = sqliteTable(
  "ai_reviews",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    runId: text("run_id").notNull(),
    decision: text("decision").notNull(),
    note: text("note"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("ai_reviews_user_run_created_idx").on(table.userId, table.runId, table.createdAt)],
);

// Personal OS source records. Composite keys keep identifiers scoped to a session user.
export const personalOsTasks = sqliteTable("personal_os_tasks", {
  userId: text("user_id").notNull(), id: text("id").notNull(),
  projectId: text("project_id").notNull(), dataJson: text("data_json").notNull(),
  createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_tasks_project_idx").on(t.userId, t.projectId)]);
export const personalOsHabits = sqliteTable("personal_os_habits", {
  userId: text("user_id").notNull(), id: text("id").notNull(),
  projectId: text("project_id").notNull(), dataJson: text("data_json").notNull(), sortOrder: integer("sort_order").notNull(), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_habits_project_idx").on(t.userId, t.projectId)]);
export const personalOsHabitLogs = sqliteTable("personal_os_habit_logs", {
  userId: text("user_id").notNull(), habitId: text("habit_id").notNull(), projectId: text("project_id").notNull(),
  logDate: text("log_date").notNull(), state: text("state", { enum: ["success", "failure", "not_applicable"] }).notNull(),
  causesJson: text("causes_json").notNull(), note: text("note"), id: text("id"), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.habitId, t.logDate] }), index("personal_os_logs_project_idx").on(t.userId, t.projectId, t.logDate)]);
export const personalOsReflections = sqliteTable("personal_os_reflections", {
  userId: text("user_id").notNull(), projectId: text("project_id").notNull(), entryDate: text("entry_date").notNull(), dataJson: text("data_json").notNull(), id: text("id"), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.projectId, t.entryDate] })]);
export const personalOsDecisions = sqliteTable("personal_os_decisions", {
  userId: text("user_id").notNull(), id: text("id").notNull(), projectId: text("project_id").notNull(), dataJson: text("data_json").notNull(), savedAt: text("saved_at"), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] })]);
export const personalOsMutations = sqliteTable("personal_os_mutations", {
  userId: text("user_id").notNull(), clientMutationId: text("client_mutation_id").notNull(), responseJson: text("response_json").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.clientMutationId] })]);

export const personalOsSeedVersions = sqliteTable("personal_os_seed_versions", {
  userId: text("user_id").notNull(), version: text("version").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.version] })]);
export const personalOsRecurrences = sqliteTable("personal_os_recurrences", {
  userId: text("user_id").notNull(), id: text("id").notNull(), projectId: text("project_id").notNull(),
  dataJson: text("data_json").notNull(), createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_recurrences_project_idx").on(t.userId, t.projectId)]);
export const personalOsOccurrences = sqliteTable("personal_os_occurrences", {
  userId: text("user_id").notNull(), ruleId: text("rule_id").notNull(), occurrenceDate: text("occurrence_date").notNull(),
  taskId: text("task_id").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.ruleId, t.occurrenceDate] })]);
export const personalOsReflectionAnalysis = sqliteTable("personal_os_reflection_analysis", {
  userId: text("user_id").notNull(), id: text("id").notNull(), sourceKind: text("source_kind").notNull(), sourceId: text("source_id").notNull(),
  analysisJson: text("analysis_json").notNull(), createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_analysis_source_idx").on(t.userId, t.sourceKind, t.sourceId)]);
