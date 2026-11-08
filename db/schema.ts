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

export const personalOsExperiments = sqliteTable(
  "personal_os_experiments",
  {
    id: text("id").notNull(),
    userId: text("user_id").notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    goalId: text("goal_id"),
    projectId: text("project_id"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.id] })],
);

export const personalOsHabits = sqliteTable(
  "personal_os_habits",
  {
    id: text("id").notNull(),
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    slot: text("slot").notNull(),
    sortOrder: integer("sort_order").notNull(),
    repeatRule: text("repeat_rule").notNull().default("daily"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    linkedProjectId: text("linked_project_id"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.experimentId, table.id] })],
);

export const personalOsTasks = sqliteTable(
  "personal_os_tasks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull(),
    dueDate: text("due_date"),
    priority: integer("priority", { mode: "boolean" }).notNull().default(false),
    completedOn: text("completed_on"),
    source: text("source").notNull(),
    repeatRule: text("repeat_rule").notNull().default("none"),
    recurrenceStartDate: text("recurrence_start_date"),
    projectId: text("project_id"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("personal_os_tasks_user_exp_status_idx").on(table.userId, table.experimentId, table.status)],
);

export const personalOsTaskInstances = sqliteTable(
  "personal_os_task_instances",
  {
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    taskId: text("task_id").notNull(),
    day: text("day").notNull(),
    status: text("status").notNull().default("open"),
    completedOn: text("completed_on"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.taskId, table.day] }),
    index("personal_os_task_instances_user_day_idx").on(table.userId, table.experimentId, table.day),
  ],
);

export const personalOsWeeklyReflections = sqliteTable(
  "personal_os_weekly_reflections",
  {
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    weekStart: text("week_start").notNull(),
    goal: text("goal").notNull().default(""),
    achievements: text("achievements").notNull().default(""),
    failures: text("failures").notNull().default(""),
    nextActions: text("next_actions").notNull().default(""),
    freeText: text("free_text").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.experimentId, table.weekStart] })],
);

export const personalOsHabitLogs = sqliteTable(
  "personal_os_habit_logs",
  {
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    habitId: text("habit_id").notNull(),
    day: text("day").notNull(),
    state: text("state").notNull(),
    causesJson: text("causes_json").notNull().default("[]"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.habitId, table.day] }),
    index("personal_os_habit_logs_user_exp_day_idx").on(table.userId, table.experimentId, table.day),
  ],
);

export const personalOsReflections = sqliteTable(
  "personal_os_reflections",
  {
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    day: text("day").notNull(),
    answersJson: text("answers_json").notNull(),
    freeText: text("free_text").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.experimentId, table.day] }),
    index("personal_os_reflections_user_day_idx").on(table.userId, table.day),
  ],
);

export const personalOsDecisions = sqliteTable(
  "personal_os_decisions",
  {
    id: text("id").notNull(),
    userId: text("user_id").notNull(),
    experimentId: text("experiment_id").notNull(),
    title: text("title").notNull(),
    fieldsJson: text("fields_json").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.experimentId, table.id] })],
);

export const gmailOauthStates = sqliteTable(
  "gmail_oauth_states",
  {
    stateHash: text("state_hash").primaryKey(),
    userId: text("user_id").notNull(),
    codeVerifier: text("code_verifier").notNull(),
    expiresAt: integer("expires_at").notNull(),
    consumedAt: integer("consumed_at"),
  },
  (table) => [index("gmail_oauth_states_expiry_idx").on(table.expiresAt)],
);

export const gmailConnections = sqliteTable("gmail_connections", {
  userId: text("user_id").primaryKey(),
  refreshTokenEnc: text("refresh_token_enc").notNull(),
  grantedScopes: text("granted_scopes").notNull(),
  connectedEmail: text("connected_email"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  lastSyncAt: integer("last_sync_at"),
  syncFailure: text("sync_failure"),
});

export const gmailAttentionStatus = sqliteTable(
  "gmail_attention_status",
  {
    userId: text("user_id").notNull(),
    messageId: text("message_id").notNull(),
    threadId: text("thread_id").notNull(),
    status: text("status").notNull().default("open"),
    snoozedUntil: integer("snoozed_until"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.messageId] }),
    index("gmail_attention_status_user_thread_idx").on(table.userId, table.threadId),
  ],
);

export const gmailAttentionMutations = sqliteTable(
  "gmail_attention_mutations",
  {
    userId: text("user_id").notNull(),
    clientMutationId: text("client_mutation_id").notNull(),
    responseJson: text("response_json").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.clientMutationId] })],
);

export const personalOsMutations = sqliteTable("personal_os_mutations", {
  userId: text("user_id").notNull(),
  clientMutationId: text("client_mutation_id").notNull(),
  responseJson: text("response_json").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [primaryKey({ columns: [table.userId, table.clientMutationId] })]);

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
