import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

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

// Provenance is additive metadata: missing rows mean unknown, never synthetic.
export const recordProvenance = sqliteTable("record_provenance", {
  userId: text("user_id").notNull(),
  recordType: text("record_type").notNull(),
  recordId: text("record_id").notNull(),
  classification: text("classification").notNull(),
  evidence: text("evidence").notNull(),
  createdAt: text("created_at").notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.recordType, table.recordId] }),
  index("record_provenance_owner_class_idx").on(table.userId, table.classification, table.recordType),
  check("record_provenance_type", sql`${table.recordType} IN ('goal','project','journal','library','lam','weekly')`),
  check("record_provenance_class", sql`${table.classification} IN ('synthetic_confirmed','user_authored')`),
]);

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
  (table) => [uniqueIndex("lam_owner_id_idx").on(table.userId,table.id),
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
    archivedAt: text("archived_at"),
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
    periodStart: text("period_start"), periodEnd: text("period_end"),
    deletedAt: text("deleted_at"),
    kind: text("kind").notNull().default("goal"), why: text("why"),
    goalId: text("goal_id"),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    nextAction: text("next_action"),
    plannedOn: text("planned_on"),
    targetDate: text("target_date"),
    archivedAt: text("archived_at"),
  pinned: integer("pinned").notNull().default(0),
  },
  (table) => [index("life_projects_habit_active_idx").on(table.userId,table.kind,table.status,table.archivedAt,table.periodEnd,table.periodStart),index("life_projects_owner_title_idx").on(table.userId,table.title),index("life_projects_user_status_idx").on(table.userId, table.status), uniqueIndex("life_projects_owner_id_idx").on(table.userId, table.id)],
);

export const projectSteps = sqliteTable("project_steps", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  projectId: text("project_id").notNull(),
  clientId: text("client_id"),
  title: text("title").notNull(),
  note: text("note"),
  status: text("status").notNull(),
  isNext: integer("is_next").notNull().default(0),
  position: integer("position").notNull(),
  dueOn: text("due_on"),
  revisitOn: text("revisit_on"),
  waitReason: text("wait_reason"),
  verification: text("verification"),
  evidenceKind: text("evidence_kind"),
  evidenceRef: text("evidence_ref"),
  evidenceNote: text("evidence_note"),
  doneAt: text("done_at"),
  archivedAt: text("archived_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, table => [
  uniqueIndex("project_steps_owner_id_idx").on(table.userId, table.id),
  uniqueIndex("project_steps_client_idx").on(table.userId, table.clientId).where(sql`${table.clientId} IS NOT NULL`),
  uniqueIndex("project_steps_one_next_idx").on(table.userId, table.projectId).where(sql`${table.isNext} = 1 AND ${table.archivedAt} IS NULL`),
  index("project_steps_user_project_idx").on(table.userId, table.projectId, table.position),
  index("project_steps_user_due_idx").on(table.userId, table.status, table.dueOn),
  foreignKey({ columns: [table.userId, table.projectId], foreignColumns: [lifeProjects.userId, lifeProjects.id] }),
  check("project_steps_status", sql`${table.status} IN ('todo','doing','waiting','blocked','done')`),
  check("project_steps_verification", sql`${table.verification} IS NULL OR ${table.verification} IN ('unverified','verified')`),
  check("project_steps_evidence_kind", sql`${table.evidenceKind} IS NULL OR ${table.evidenceKind} IN ('note','url','text','library')`),
]);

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
    archivedAt: text("archived_at"),
  },
  (table) => [
    index("life_journal_user_date_idx").on(table.userId, table.occurredAt, table.createdAt),
    index("life_journal_user_archived_idx").on(table.userId, table.archivedAt, table.occurredAt),
  ],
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

export const libraryItems = sqliteTable(
  "library_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    sourceService: text("source_service").notNull(),
    sourceRef: text("source_ref"),
    dedupeKey: text("dedupe_key").notNull(),
    receivedOn: text("received_on").notNull(),
    topic: text("topic"),
    summary: text("summary"),
    body: text("body"),
    goalId: text("goal_id"),
    projectId: text("project_id"),
    readAt: text("read_at"),
    confirmedAt: text("confirmed_at"),
    archivedAt: text("archived_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [uniqueIndex("library_owner_id_idx").on(table.userId,table.id),
    uniqueIndex("library_items_user_dedupe_idx").on(table.userId, table.dedupeKey),
    index("library_items_user_received_idx").on(table.userId, table.receivedOn, table.createdAt),
  ],
);

// BE-8 local fixtures: these tables never establish remote capabilities.
export const notionTargets = sqliteTable("notion_targets", {
  userId: text("user_id").notNull(), id: text("id").notNull(), objectId: text("object_id").notNull(),
  objectType: text("object_type").notNull(), status: text("status").notNull().default("active"),
  verification: text("verification").notNull().default("unverified"), version: integer("version").notNull().default(1),
  mappingRevision: integer("mapping_revision").notNull().default(0), schemaRevision: integer("schema_revision").notNull().default(0),
  permissionRevision: integer("permission_revision").notNull().default(0), confirmationRevision: integer("confirmation_revision").notNull().default(0),
  fixtureRead: integer("fixture_read", {mode:"boolean"}).notNull().default(false), fixtureWrite: integer("fixture_write", {mode:"boolean"}).notNull().default(false),
  schemaJson: text("schema_json"),
}, t => [primaryKey({columns:[t.userId,t.id]}), uniqueIndex("notion_targets_owner_object_idx").on(t.userId,t.objectType,t.objectId),
 check("notion_target_type",sql`${t.objectType} IN ('data_source','page')`),check("notion_target_status",sql`${t.status} IN ('active','paused','removed')`),check("notion_target_verification",sql`${t.verification} = 'unverified'`)]);
export const notionPropertyMaps = sqliteTable("notion_property_maps", {
 userId:text("user_id").notNull(),id:text("id").notNull(),targetId:text("target_id").notNull(),appField:text("app_field").notNull(),propertyId:text("property_id").notNull(),notionType:text("notion_type").notNull(),version:integer("version").notNull(),confirmed:integer("confirmed",{mode:"boolean"}).notNull(),
 optionsJson:text('options_json'),
},t=>[primaryKey({columns:[t.userId,t.id]}),uniqueIndex("notion_maps_owner_field_idx").on(t.userId,t.targetId,t.appField),uniqueIndex("notion_maps_owner_property_idx").on(t.userId,t.targetId,t.propertyId),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]}),check("notion_map_field",sql`${t.appField} IN ('status','next_action','planned_on')`)]);
export const notionOptionMaps = sqliteTable("notion_option_maps", {
 userId:text("user_id").notNull(),mapId:text("map_id").notNull(),appValue:text("app_value").notNull(),optionId:text("option_id").notNull(),
},t=>[primaryKey({columns:[t.userId,t.mapId,t.appValue]}),foreignKey({columns:[t.userId,t.mapId],foreignColumns:[notionPropertyMaps.userId,notionPropertyMaps.id]})]);
export const notionItemLinks = sqliteTable("notion_item_links", {
 userId:text("user_id").notNull(),id:text("id").notNull(),targetId:text("target_id").notNull(),pageId:text("page_id").notNull(),projectId:text("project_id").notNull(),entityType:text("entity_type").notNull().default("project"),version:integer("version").notNull().default(1),
},t=>[primaryKey({columns:[t.userId,t.id]}),uniqueIndex("notion_links_owner_page_idx").on(t.userId,t.pageId),uniqueIndex("notion_links_owner_project_idx").on(t.userId,t.projectId),uniqueIndex("notion_links_owner_target_idx").on(t.userId,t.id,t.targetId),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]}),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),check("notion_link_project_only",sql`${t.entityType} = 'project'`)]);
export const notionSyncBase = sqliteTable("notion_sync_base", {
 userId:text("user_id").notNull(),itemId:text("item_id").notNull(),appField:text("app_field").notNull(),valueJson:text("value_json").notNull(),revision:integer("revision").notNull(),
},t=>[primaryKey({columns:[t.userId,t.itemId,t.appField]}),foreignKey({columns:[t.userId,t.itemId],foreignColumns:[notionItemLinks.userId,notionItemLinks.id]}),check("notion_base_field",sql`${t.appField} IN ('status','next_action','planned_on')`)]);

// BE-8.0c: owner-scoped local fixture execution.
export const notionLeases = sqliteTable('notion_leases', {
 userId:text('user_id').notNull(),targetId:text('target_id').notNull(),kind:text('kind').notNull(),
 token:text('token').notNull(),fence:integer('fence').notNull(),expiresAt:integer('expires_at').notNull(),version:integer('version').notNull(),
},t=>[primaryKey({columns:[t.userId,t.targetId,t.kind]}),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]})]);
export const notionCursors = sqliteTable('notion_cursors', {
 userId:text('user_id').notNull(),targetId:text('target_id').notNull(),kind:text('kind').notNull(),watermark:integer('watermark').notNull().default(0),version:integer('version').notNull().default(0),
},t=>[primaryKey({columns:[t.userId,t.targetId,t.kind]}),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]})]);
export const notionRuns = sqliteTable('notion_runs', {
 userId:text('user_id').notNull(),id:text('id').notNull(),targetId:text('target_id').notNull(),kind:text('kind').notNull(),token:text('token').notNull(),fence:integer('fence').notNull(),
 state:text('state').notNull(),lowerBound:integer('lower_bound').notNull(),upperBound:integer('upper_bound').notNull(),checkpoint:text('checkpoint'),version:integer('version').notNull().default(1),source:text('source').notNull().default('local_fixture'),
},t=>[primaryKey({columns:[t.userId,t.id]}),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]}),check('notion_run_source',sql`${t.source} = 'local_fixture'`)]);
export const notionRunItems = sqliteTable('notion_run_items', {
 userId:text('user_id').notNull(),runId:text('run_id').notNull(),pageId:text('page_id').notNull(),editedAt:integer('edited_at').notNull(),valueJson:text('value_json').notNull(),
},t=>[primaryKey({columns:[t.userId,t.runId,t.pageId]}),foreignKey({columns:[t.userId,t.runId],foreignColumns:[notionRuns.userId,notionRuns.id]})]);

// BE-8.3a2: immutable revisions and append-only mock evidence.
export const notionOutbox = sqliteTable('notion_outbox', {
 userId:text('user_id').notNull(),id:text('id').notNull(),targetId:text('target_id').notNull(),itemId:text('item_id').notNull(),revision:integer('revision').notNull(),digest:text('digest').notNull(),state:text('state').notNull(),version:integer('version').notNull(),payload:text('payload').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),foreignKey({columns:[t.userId,t.itemId,t.targetId],foreignColumns:[notionItemLinks.userId,notionItemLinks.id,notionItemLinks.targetId]})]);
export const notionOutboxRevisions = sqliteTable('notion_outbox_revisions', {
 userId:text('user_id').notNull(),outboxId:text('outbox_id').notNull(),revision:integer('revision').notNull(),digest:text('digest').notNull(),entry:text('entry').notNull(),
},t=>[primaryKey({columns:[t.userId,t.outboxId,t.revision]}),foreignKey({columns:[t.userId,t.outboxId],foreignColumns:[notionOutbox.userId,notionOutbox.id]})]);
export const notionRepositoryState = sqliteTable('notion_repository_state', {
 userId:text('user_id').primaryKey(),version:integer('version').notNull().default(0),sequence:integer('sequence').notNull().default(0),
});
export const notionPreviews = sqliteTable('notion_previews', {
 userId:text('user_id').notNull(),id:text('id').notNull(),expiresAt:integer('expires_at').notNull(),version:integer('version').notNull(),payload:text('payload').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]})]);
export const notionPreviewItems = sqliteTable('notion_preview_items', {
 userId:text('user_id').notNull(),previewId:text('preview_id').notNull(),outboxId:text('outbox_id').notNull(),consumed:integer('consumed',{mode:'boolean'}).notNull(),binding:text('binding').notNull(),payload:text('payload').notNull(),
},t=>[primaryKey({columns:[t.userId,t.previewId,t.outboxId]}),foreignKey({columns:[t.userId,t.previewId],foreignColumns:[notionPreviews.userId,notionPreviews.id]}),foreignKey({columns:[t.userId,t.outboxId],foreignColumns:[notionOutbox.userId,notionOutbox.id]})]);
export const notionApplyRequests = sqliteTable('notion_apply_requests', {
 userId:text('user_id').notNull(),requestKey:text('request_key').notNull(),fingerprint:text('fingerprint').notNull(),ids:text('ids').notNull(),result:text('result'),
},t=>[primaryKey({columns:[t.userId,t.requestKey]})]);
export const notionAttempts = sqliteTable('notion_attempts', {
 userId:text('user_id').notNull(),outboxId:text('outbox_id').notNull(),attempt:integer('attempt').notNull(),revision:integer('revision').notNull(),intent:text('intent').notNull(),at:integer('at').notNull(),source:text('source').notNull().default('local_fixture'),
},t=>[primaryKey({columns:[t.userId,t.outboxId,t.attempt]}),foreignKey({columns:[t.userId,t.outboxId],foreignColumns:[notionOutbox.userId,notionOutbox.id]}),check('notion_attempt_source',sql`${t.source}='local_fixture'`)]);
export const notionResultLedger = sqliteTable('notion_result_ledger', {
 userId:text('user_id').notNull(),outboxId:text('outbox_id').notNull(),version:integer('version').notNull(),state:text('state').notNull(),at:integer('at').notNull(),payload:text('payload').notNull(),source:text('source').notNull().default('local_fixture'),
},t=>[primaryKey({columns:[t.userId,t.outboxId,t.version]}),foreignKey({columns:[t.userId,t.outboxId],foreignColumns:[notionOutbox.userId,notionOutbox.id]}),check('notion_ledger_source',sql`${t.source}='local_fixture'`)]);

// BE-8 app API: actual transport mode evidence is separate from fixture-only history.
export const notionApiConnections = sqliteTable('notion_api_connections', {
 userId:text('user_id').notNull(),targetId:text('target_id').notNull(),mode:text('mode').notNull(),version:integer('version').notNull(),readState:text('read_state').notNull(),schemaJson:text('schema_json').notNull(),checkedAt:integer('checked_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.targetId]}),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]}),check('notion_api_mode',sql`${t.mode} IN ('mock','live')`)]);
export const notionApiEvents = sqliteTable('notion_api_events', {
 userId:text('user_id').notNull(),id:text('id').notNull(),targetId:text('target_id').notNull(),outboxId:text('outbox_id'),mode:text('mode').notNull(),kind:text('kind').notNull(),at:integer('at').notNull(),payload:text('payload').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),foreignKey({columns:[t.userId,t.targetId],foreignColumns:[notionTargets.userId,notionTargets.id]}),foreignKey({columns:[t.userId,t.outboxId],foreignColumns:[notionOutbox.userId,notionOutbox.id]}),check('notion_api_event_mode',sql`${t.mode} IN ('mock','live')`)]);

// One directly authored concept per owner and KST Monday. No Notion duplicate.
export const weeklyConcepts = sqliteTable("weekly_concepts", {
 userId:text("user_id").notNull(),weekStart:text("week_start").notNull(),title:text("title").notNull(),body:text("body").notNull(),retrospective:text("retrospective").notNull().default(""),version:integer("version").notNull().default(1),createdAt:text("created_at").notNull(),updatedAt:text("updated_at").notNull(),
},t=>[primaryKey({columns:[t.userId,t.weekStart]})]);

// Personal integrations: all state scoped to authenticated site owner.
export const weatherSettings = sqliteTable('weather_settings', { userId:text('user_id').primaryKey(),label:text('label').notNull(),latitude: text('latitude').notNull(),longitude:text('longitude').notNull(),version:integer('version').notNull() });
export const weatherCache = sqliteTable('weather_cache', { userId:text('user_id').primaryKey(),locationVersion:integer('location_version').notNull(),payload:text('payload'),fetchedAt:integer('fetched_at'),attemptAt:integer('attempt_at').notNull(),claimUntil:integer('claim_until').notNull(),claimToken:text('claim_token').notNull(),error:text('error') });
export const calendarConnection = sqliteTable('calendar_connection', { source:text('source').notNull().default('unverified'),userId:text('user_id').primaryKey(),tokenEnc:text('token_enc').notNull(),scopes:text('scopes').notNull(),state:text('state').notNull(),generation:integer('generation').notNull(),lastSuccessAt:integer('last_success_at'),failure:text('failure') });
export const calendarOauthStates = sqliteTable('calendar_oauth_states', { userId:text('user_id').notNull(),id:text('id').notNull(),verifierEnc:text('verifier_enc').notNull(),expiresAt:integer('expires_at').notNull(),consumedAt:integer('consumed_at'),generation:integer('generation').notNull() }, t=>[primaryKey({columns:[t.userId,t.id]})]);
export const calendarEvents = sqliteTable('calendar_events', { startAt:integer('start_at'),endAt:integer('end_at'),calendarId:text('calendar_id'),colorId:integer('color_id'), source:text('source').notNull().default('unverified'),userId:text('user_id').notNull(),eventId:text('event_id').notNull(),payload:text('payload').notNull(),fetchedAt:integer('fetched_at').notNull(),generation:integer('generation').notNull() },t=>[primaryKey({columns:[t.userId,t.eventId]}),index('calendar_events_owner_range_idx').on(t.userId,t.generation,t.calendarId,t.startAt)]);
export const calendarWriteOps = sqliteTable('calendar_write_ops', { source:text('source').notNull().default('unverified'),userId:text('user_id').notNull(),id:text('id').notNull(),eventId:text('event_id').notNull(),kind:text('kind').notNull(),digest:text('digest').notNull(),state:text('state').notNull(),generation:integer('generation').notNull(),expectedEtag:text('expected_etag'),desiredJson:text('desired_json').notNull(),resultJson:text('result_json'),at:integer('at').notNull(),error:text('error') }, t=>[primaryKey({columns:[t.userId,t.id]})]);

export const weeklyConceptProjects=sqliteTable('weekly_concept_projects',{userId:text('user_id').notNull(),weekStart:text('week_start').notNull(),projectId:text('project_id').notNull(),active:integer('active').notNull().default(1)},t=>[primaryKey({columns:[t.userId,t.weekStart,t.projectId]}),foreignKey({columns:[t.userId,t.weekStart],foreignColumns:[weeklyConcepts.userId,weeklyConcepts.weekStart]}),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const lamInsightLinks=sqliteTable('lam_insight_links',{userId:text('user_id').notNull(),lamId:text('lam_id').notNull(),libraryId:text('library_id').notNull(),version:integer('version').notNull().default(1)},t=>[primaryKey({columns:[t.userId,t.lamId,t.libraryId]}),foreignKey({columns:[t.userId,t.lamId],foreignColumns:[lamJournalEntries.userId,lamJournalEntries.id]}),foreignKey({columns:[t.userId,t.libraryId],foreignColumns:[libraryItems.userId,libraryItems.id]})]);

// UX-03 Gmail source tables retained in the canonical Drizzle schema.
export const projectModuleLinks = sqliteTable('project_module_links', {
  userId:text('user_id').notNull(), projectId:text('project_id').notNull(), moduleId:text('module_id').notNull(), version:integer('version').notNull().default(1), updatedAt:text('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.projectId]}),uniqueIndex('project_module_links_owner_module_idx').on(t.userId,t.moduleId),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),check('project_module_links_module',sql`${t.moduleId} IN ('lam','yongju-os')`)]);
export const gmailConnection = sqliteTable('gmail_connection', { userId:text('user_id').primaryKey(),tokenEnc:text('token_enc').notNull(),scopes:text('scopes').notNull(),state:text('state').notNull(),generation:integer('generation').notNull(),lastReadAt:integer('last_read_at'),failure:text('failure') });
export const gmailOauthStates = sqliteTable('gmail_oauth_states', { userId:text('user_id').notNull(),id:text('id').notNull(),verifierEnc:text('verifier_enc').notNull(),expiresAt:integer('expires_at').notNull(),consumedAt:integer('consumed_at'),generation:integer('generation').notNull() }, t=>[primaryKey({columns:[t.userId,t.id]})]);
export const gmailSyncCursors = sqliteTable('gmail_sync_cursors', { userId:text('user_id').notNull(),labelName:text('label_name').notNull(),pageToken:text('page_token'),complete:integer('complete',{mode:'boolean'}).notNull().default(false),version:integer('version').notNull().default(1),updatedAt:integer('updated_at').notNull() }, t=>[primaryKey({columns:[t.userId,t.labelName]}),check('gmail_sync_cursors_label',sql`${t.labelName} IN ('Study','Daily')`)]);
export const gmailImports = sqliteTable('gmail_imports', { userId:text('user_id').notNull(),messageId:text('message_id').notNull(),threadId:text('thread_id').notNull(),libraryId:text('library_id').notNull(),receivedAt:integer('received_at').notNull(),lessonDate:text('lesson_date'),dayNumber:integer('day_number'),relationKind:text('relation_kind').notNull(),relatedMessageId:text('related_message_id') }, t=>[
  primaryKey({columns:[t.userId,t.messageId]}),uniqueIndex('gmail_imports_owner_library_idx').on(t.userId,t.libraryId),index('gmail_imports_owner_day_idx').on(t.userId,t.dayNumber,t.lessonDate,t.receivedAt),
  foreignKey({columns:[t.userId,t.libraryId],foreignColumns:[libraryItems.userId,libraryItems.id]}),foreignKey({columns:[t.userId,t.relatedMessageId],foreignColumns:[t.userId,t.messageId]}),check('gmail_imports_relation',sql`${t.relationKind} IN ('original','supplement','update','unknown')`),
]);
export const projectWorkspaceProfiles = sqliteTable('project_workspace_profiles', {
  userId:text('user_id').notNull(),projectId:text('project_id').notNull(),workspaceKind:text('workspace_kind').notNull(),version:integer('version').notNull().default(1),updatedAt:text('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.projectId]}),uniqueIndex('project_workspace_profile_owner_kind_idx').on(t.userId,t.workspaceKind),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),check('project_workspace_profile_kind',sql`${t.workspaceKind} IN ('patent')`)]);

// UX-04: explicit owner-selected Gmail labels and project-linked read-only imports.
export const gmailProjectBindings = sqliteTable('gmail_project_bindings', {
  userId:text('user_id').notNull(), labelId:text('label_id').notNull(), labelName:text('label_name').notNull(),
  projectId:text('project_id').notNull(), category:text('category').notNull(), active:integer('active',{mode:'boolean'}).notNull().default(true),
  version:integer('version').notNull().default(1), createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.labelId]}),index('gmail_project_bindings_owner_project_idx').on(t.userId,t.projectId,t.active),
  foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),
  check('gmail_project_binding_category',sql`${t.category} IN ('lam_onboarding','lam_study','patent','general_requests')`),
  check('gmail_project_binding_label_id',sql`${t.labelId} GLOB 'Label_[0-9]*'`)]);

export const gmailProjectCursors = sqliteTable('gmail_project_cursors', {
  userId:text('user_id').notNull(), labelId:text('label_id').notNull(), pageToken:text('page_token'), complete:integer('complete',{mode:'boolean'}).notNull().default(false),
  version:integer('version').notNull().default(1), updatedAt:integer('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.labelId]}),foreignKey({columns:[t.userId,t.labelId],foreignColumns:[gmailProjectBindings.userId,gmailProjectBindings.labelId]})]);

// One owner/connection lease serializes recent refreshes across tabs and devices.
export const gmailSyncControls = sqliteTable('gmail_sync_controls', {
  userId:text('user_id').primaryKey(), generation:integer('generation').notNull(), leaseToken:text('lease_token'),
  leaseExpiresAt:integer('lease_expires_at'), lastAttemptAt:integer('last_attempt_at'), lastSuccessAt:integer('last_success_at'),
  failureCode:text('failure_code'), backoffUntil:integer('backoff_until'), failureCount:integer('failure_count').notNull().default(0), version:integer('version').notNull().default(1),
},t=>[foreignKey({columns:[t.userId],foreignColumns:[gmailConnection.userId]})]);

export const gmailProjectMessages = sqliteTable('gmail_project_messages', {
  userId:text('user_id').notNull(), messageId:text('message_id').notNull(), threadId:text('thread_id').notNull(), labelId:text('label_id').notNull(),
  projectId:text('project_id').notNull(), libraryId:text('library_id').notNull(), category:text('category').notNull(), receivedAt:integer('received_at').notNull(),
  subject:text('subject').notNull(), originalUrl:text('original_url').notNull(), bodyHash:text('body_hash').notNull(), mappingState:text('mapping_state').notNull().default('mapped'),
  hasAttachment:integer('has_attachment',{mode:'boolean'}).notNull().default(false), importedAt:integer('imported_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.messageId]}),uniqueIndex('gmail_project_messages_owner_library_idx').on(t.userId,t.libraryId),
  index('gmail_project_messages_owner_project_date_idx').on(t.userId,t.projectId,t.receivedAt),
  foreignKey({columns:[t.userId,t.labelId],foreignColumns:[gmailProjectBindings.userId,gmailProjectBindings.labelId]}),
  foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),
  foreignKey({columns:[t.userId,t.libraryId],foreignColumns:[libraryItems.userId,libraryItems.id]}),
  check('gmail_project_messages_mapping',sql`${t.mappingState} IN ('mapped','project_conflict')`)]);

// A single Gmail message can carry several user-selected label sources while
// retaining one library/lesson record. Mapping conflicts are explicit metadata.
export const gmailProjectMessageLabels = sqliteTable('gmail_project_message_labels', {
  userId:text('user_id').notNull(), messageId:text('message_id').notNull(), labelId:text('label_id').notNull(),
  mappingState:text('mapping_state').notNull().default('mapped'), linkedAt:integer('linked_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.messageId,t.labelId]}),
  foreignKey({columns:[t.userId,t.messageId],foreignColumns:[gmailProjectMessages.userId,gmailProjectMessages.messageId]}),
  foreignKey({columns:[t.userId,t.labelId],foreignColumns:[gmailProjectBindings.userId,gmailProjectBindings.labelId]}),
  check('gmail_project_message_labels_state',sql`${t.mappingState} IN ('mapped','project_conflict')`)]);

export const gmailProjectAttachments = sqliteTable('gmail_project_attachments', {
  userId:text('user_id').notNull(), id:text('id').notNull(), messageId:text('message_id').notNull(), attachmentId:text('attachment_id').notNull(),
  filename:text('filename').notNull(), mimeType:text('mime_type').notNull(), byteSize:integer('byte_size').notNull(), contentHash:text('content_hash'),
  encryptedData:text('encrypted_data'), importedAt:integer('imported_at'), createdAt:integer('created_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),uniqueIndex('gmail_project_attachment_owner_source_idx').on(t.userId,t.messageId,t.attachmentId),
  foreignKey({columns:[t.userId,t.messageId],foreignColumns:[gmailProjectMessages.userId,gmailProjectMessages.messageId]}),
  check('gmail_project_attachment_size',sql`${t.byteSize} >= 0 AND ${t.byteSize} <= 524288`)]);

export const projectMailActions = sqliteTable('project_mail_actions', {
  userId:text('user_id').notNull(), id:text('id').notNull(), projectId:text('project_id').notNull(), messageId:text('message_id').notNull(), actionKey:text('action_key').notNull(),
  title:text('title').notNull(), evidenceExcerpt:text('evidence_excerpt').notNull(), dueOn:text('due_on'), dueState:text('due_state').notNull().default('none'), dueEvidence:text('due_evidence'),
  state:text('state').notNull().default('candidate'), projectStepId:text('project_step_id'), createdBy:text('created_by').notNull().default('user'), version:integer('version').notNull().default(1),
  createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),uniqueIndex('project_mail_action_owner_key_idx').on(t.userId,t.messageId,t.actionKey),
  foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),
  foreignKey({columns:[t.userId,t.messageId],foreignColumns:[gmailProjectMessages.userId,gmailProjectMessages.messageId]}),
  foreignKey({columns:[t.userId,t.projectStepId],foreignColumns:[projectSteps.userId,projectSteps.id]}),
  check('project_mail_action_state',sql`${t.state} IN ('candidate','open','done','cancelled')`),
  check('project_mail_action_due',sql`${t.dueState} IN ('none','uncertain','confirmed')`),
  check('project_mail_action_creator',sql`${t.createdBy} IN ('user','agent_assisted')`)]);

// UX-04: application tracking, official-source change notices and app-only reminders.
export const projectPrograms = sqliteTable('project_programs', {
  userId:text('user_id').notNull(), id:text('id').notNull(), projectId:text('project_id').notNull(), title:text('title').notNull(), organizer:text('organizer'),
  targetYear:integer('target_year').notNull(), sourceUrl:text('source_url').notNull(), formUrl:text('form_url'), applicationOpensOn:text('application_opens_on'),
  applicationClosesOn:text('application_closes_on'), datesConfirmed:integer('dates_confirmed',{mode:'boolean'}).notNull().default(false), eligibilityJson:text('eligibility_json').notNull().default('[]'),
  requiredMaterialsJson:text('required_materials_json').notNull().default('[]'), writingState:text('writing_state').notNull().default('not_started'), status:text('status').notNull().default('reference'),
  version:integer('version').notNull().default(1), createdAt:integer('created_at').notNull(), updatedAt:integer('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),index('project_programs_owner_project_year_idx').on(t.userId,t.projectId,t.targetYear),
  foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),
  check('project_programs_status',sql`${t.status} IN ('reference','monitoring','open','closed','unverified')`),
  check('project_programs_writing',sql`${t.writingState} IN ('not_started','collecting','drafting','review')`)]);

export const projectProgramSources = sqliteTable('project_program_sources', {
  userId:text('user_id').notNull(), id:text('id').notNull(), programId:text('program_id').notNull(), sourceUrl:text('source_url').notNull(),
  lastCheckedAt:integer('last_checked_at'), lastSuccessAt:integer('last_success_at'), etag:text('etag'), lastModified:text('last_modified'), contentHash:text('content_hash'),
  state:text('state').notNull().default('pending'), failureCount:integer('failure_count').notNull().default(0), nextCheckAt:integer('next_check_at'), lastErrorCode:text('last_error_code'),
},t=>[primaryKey({columns:[t.userId,t.id]}),uniqueIndex('project_program_sources_owner_url_idx').on(t.userId,t.programId,t.sourceUrl),
  foreignKey({columns:[t.userId,t.programId],foreignColumns:[projectPrograms.userId,projectPrograms.id]}),
  check('project_program_sources_state',sql`${t.state} IN ('pending','ok','changed','error','paused')`),
  check('project_program_sources_failure_count',sql`${t.failureCount} >= 0 AND ${t.failureCount} <= 3`)]);

export const projectProgramEvents = sqliteTable('project_program_events', {
  userId:text('user_id').notNull(), id:text('id').notNull(), programId:text('program_id').notNull(), sourceId:text('source_id'), eventKey:text('event_key').notNull(),
  eventType:text('event_type').notNull(), dueAt:integer('due_at'), state:text('state').notNull().default('unread'), evidenceUrl:text('evidence_url'), createdAt:integer('created_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),uniqueIndex('project_program_events_owner_key_idx').on(t.userId,t.eventKey),
  foreignKey({columns:[t.userId,t.programId],foreignColumns:[projectPrograms.userId,projectPrograms.id]}),
  foreignKey({columns:[t.userId,t.sourceId],foreignColumns:[projectProgramSources.userId,projectProgramSources.id]}),
  check('project_program_events_type',sql`${t.eventType} IN ('source_changed','deadline_14d','deadline_7d','deadline_1d')`),
  check('project_program_events_state',sql`${t.state} IN ('unread','read','dismissed')`)]);

// Account-owned display preferences shared by all devices.
export const accountDisplaySettings = sqliteTable('account_display_settings', {
  userId:text('user_id').primaryKey().notNull(), payload:text('payload').notNull(),
  version:integer('version').notNull(), updatedAt:text('updated_at').notNull(),
});

export const projectReminderSettings = sqliteTable('project_reminder_settings', {
  userId:text('user_id').primaryKey(), timezone:text('timezone').notNull().default('Asia/Seoul'), weeklyCheckEnabled:integer('weekly_check_enabled',{mode:'boolean'}).notNull().default(true),
  deadlineOffsetsJson:text('deadline_offsets_json').notNull().default('[14,7,1]'), lastRunAt:integer('last_run_at'), lastSuccessAt:integer('last_success_at'), lastFailureCode:text('last_failure_code'), updatedAt:integer('updated_at').notNull(),
});

// Reading acknowledgement, independent from date certainty and task completion.
export const lamSourceReviews = sqliteTable('lam_source_reviews', {
  userId:text('user_id').notNull(), projectId:text('project_id').notNull(), sourceId:text('source_id').notNull(),
  sourceRevision:text('source_revision').notNull(), reviewed:integer('reviewed',{mode:'boolean'}).notNull().default(false),
  reviewedAt:text('reviewed_at'), version:integer('version').notNull().default(1), updatedAt:text('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.projectId,t.sourceId]}),
  foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}),
  check('lam_source_reviews_reviewed',sql`${t.reviewed} IN (0,1)`)]);

// UX-09: metadata only, independent of immutable imported body.
export const gmailMessageMetadata=sqliteTable('gmail_message_metadata',{
 userId:text('user_id').notNull(),messageId:text('message_id').notNull(),metadataJson:text('metadata_json').notNull(),checkedAt:integer('checked_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.messageId]}),foreignKey({columns:[t.userId,t.messageId],foreignColumns:[gmailProjectMessages.userId,gmailProjectMessages.messageId]})]);

// Gmail metadata-only inbox mirror. The collection ledger includes low-priority mail;
// isAttention is a separate rule-based exposure decision. No message body is stored.
export const gmailAttentionMessages=sqliteTable('gmail_attention_messages',{
 userId:text('user_id').notNull(),messageId:text('message_id').notNull(),threadId:text('thread_id').notNull(),sender:text('sender').notNull(),senderEmail:text('sender_email').notNull(),
 subject:text('subject').notNull(),snippet:text('snippet').notNull(),receivedAt:integer('received_at').notNull(),labelsJson:text('labels_json').notNull(),category:text('category').notNull(),
 priorityScore:integer('priority_score').notNull(),confidence:integer('confidence').notNull(),reason:text('reason').notNull(),isAttention:integer('is_attention',{mode:'boolean'}).notNull().default(false),
 acknowledgedAt:integer('acknowledged_at'),snoozedUntil:integer('snoozed_until'),hiddenAt:integer('hidden_at'),pinnedAt:integer('pinned_at'),syncedAt:integer('synced_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.messageId]}),index('gmail_attention_owner_received_idx').on(t.userId,t.receivedAt),index('gmail_attention_owner_thread_idx').on(t.userId,t.threadId,t.receivedAt),index('gmail_attention_owner_exposure_idx').on(t.userId,t.isAttention,t.category,t.receivedAt),foreignKey({columns:[t.userId],foreignColumns:[gmailConnection.userId]}),
 check('gmail_attention_category',sql`${t.category} IN ('action_required','important_information','research_insights','daily_briefing','general','promotions','low_priority')`),
 check('gmail_attention_score',sql`${t.priorityScore} >= 0 AND ${t.priorityScore} <= 100`),check('gmail_attention_confidence',sql`${t.confidence} >= 0 AND ${t.confidence} <= 100`),check('gmail_attention_exposure',sql`${t.isAttention} IN (0,1)`)]);
export const gmailAttentionSync=sqliteTable('gmail_attention_sync',{
 userId:text('user_id').primaryKey(),pageToken:text('page_token'),backfillComplete:integer('backfill_complete',{mode:'boolean'}).notNull().default(false),historyId:text('history_id'),historyPageToken:text('history_page_token'),
 lastAttemptAt:integer('last_attempt_at'),lastSuccessAt:integer('last_success_at'),failureCode:text('failure_code'),nextAllowedAt:integer('next_allowed_at'),version:integer('version').notNull().default(1),
},t=>[foreignKey({columns:[t.userId],foreignColumns:[gmailConnection.userId]})]);

// Personal OS source records. Composite keys keep identifiers scoped to a session user.
export const personalOsTasks = sqliteTable("personal_os_tasks", {
  userId: text("user_id").notNull(), id: text("id").notNull(),
  projectId: text("project_id").notNull(), dataJson: text("data_json").notNull(),
  createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_tasks_project_idx").on(t.userId, t.projectId), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const personalOsHabits = sqliteTable("personal_os_habits", {
  userId: text("user_id").notNull(), id: text("id").notNull(),
  projectId: text("project_id").notNull(), dataJson: text("data_json").notNull(), sortOrder: integer("sort_order").notNull(), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_habits_project_idx").on(t.userId, t.projectId), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const personalOsHabitLogs = sqliteTable("personal_os_habit_logs", {
  userId: text("user_id").notNull(), habitId: text("habit_id").notNull(), projectId: text("project_id").notNull(),
  logDate: text("log_date").notNull(), state: text("state", { enum: ["success", "failure", "not_applicable"] }).notNull(),
  causesJson: text("causes_json").notNull(), note: text("note"), id: text("id"), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.habitId, t.logDate] }), index("personal_os_logs_project_idx").on(t.userId, t.projectId, t.logDate), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]}), foreignKey({columns:[t.userId,t.habitId],foreignColumns:[personalOsHabits.userId,personalOsHabits.id]})]);
export const personalOsReflections = sqliteTable("personal_os_reflections", {
  userId: text("user_id").notNull(), projectId: text("project_id").notNull(), entryDate: text("entry_date").notNull(), dataJson: text("data_json").notNull(), id: text("id"), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.projectId, t.entryDate] }), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const personalOsWeeklyReflections = sqliteTable("personal_os_weekly_reflections", {
  userId: text("user_id").notNull(), projectId: text("project_id").notNull(), weekStart: text("week_start").notNull(),
  goal: text("goal").notNull().default(""), achievements: text("achievements").notNull().default(""), failures: text("failures").notNull().default(""),
  nextActions: text("next_actions").notNull().default(""), freeText: text("free_text").notNull().default(""), createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.projectId, t.weekStart] }), index("personal_os_weekly_owner_start_idx").on(t.userId, t.weekStart), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const personalOsDecisions = sqliteTable("personal_os_decisions", {
  userId: text("user_id").notNull(), id: text("id").notNull(), projectId: text("project_id").notNull(), dataJson: text("data_json").notNull(), savedAt: text("saved_at"), createdAt: text("created_at"), updatedAt: text("updated_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] }), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const personalOsMutations = sqliteTable("personal_os_mutations", {
  userId: text("user_id").notNull(), clientMutationId: text("client_mutation_id").notNull(), responseJson: text("response_json").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.clientMutationId] })]);

export const personalOsSeedVersions = sqliteTable("personal_os_seed_versions", {
  userId: text("user_id").notNull(), version: text("version").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.version] })]);
export const personalOsRecurrences = sqliteTable("personal_os_recurrences", {
  userId: text("user_id").notNull(), id: text("id").notNull(), projectId: text("project_id").notNull(),
  dataJson: text("data_json").notNull(), createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_recurrences_project_idx").on(t.userId, t.projectId), foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const personalOsOccurrences = sqliteTable("personal_os_occurrences", {
  userId: text("user_id").notNull(), ruleId: text("rule_id").notNull(), occurrenceDate: text("occurrence_date").notNull(),
  taskId: text("task_id").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.ruleId, t.occurrenceDate] }), foreignKey({columns:[t.userId,t.ruleId],foreignColumns:[personalOsRecurrences.userId,personalOsRecurrences.id]})]);
export const personalOsReflectionAnalysis = sqliteTable("personal_os_reflection_analysis", {
  userId: text("user_id").notNull(), id: text("id").notNull(), sourceKind: text("source_kind").notNull(), sourceId: text("source_id").notNull(),
  analysisJson: text("analysis_json").notNull(), createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_analysis_source_idx").on(t.userId, t.sourceKind, t.sourceId)]);

// Curlio 30 Days view. These additive tables keep its checklist/archive semantics separate
// from the richer four-state Personal OS habit log and preserve all existing source rows.
export const personalOsDayItems = sqliteTable("personal_os_day_items", {
  userId: text("user_id").notNull(), id: text("id").notNull(), projectId: text("project_id").notNull(),
  label: text("label").notNull(), sortOrder: integer("sort_order").notNull(), createdAt: text("created_at").notNull(), archivedAt: text("archived_at"),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_day_items_project_archived_idx").on(t.userId, t.projectId, t.archivedAt),
  uniqueIndex("personal_os_day_items_active_label_idx").on(t.userId, t.projectId, sql`${t.label} COLLATE NOCASE`).where(sql`${t.archivedAt} IS NULL`),
  foreignKey({ columns: [t.userId, t.projectId], foreignColumns: [lifeProjects.userId, lifeProjects.id] })]);
export const personalOsDayChecks = sqliteTable("personal_os_day_checks", {
  userId: text("user_id").notNull(), itemId: text("item_id").notNull(), date: text("date").notNull(), checkedAt: text("checked_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.itemId, t.date] }), index("personal_os_day_checks_date_idx").on(t.userId, t.date),
  foreignKey({ columns: [t.userId, t.itemId], foreignColumns: [personalOsDayItems.userId, personalOsDayItems.id] })]);
export const personalOsDayWeeklyKeeps = sqliteTable("personal_os_day_weekly_keeps", {
  userId: text("user_id").notNull(), projectId: text("project_id").notNull(), weekStart: text("week_start").notNull(), kept: integer("kept").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.projectId, t.weekStart] }), foreignKey({ columns: [t.userId, t.projectId], foreignColumns: [lifeProjects.userId, lifeProjects.id] })]);
export const personalOsDayReflections = sqliteTable("personal_os_day_reflections", {
  userId: text("user_id").notNull(), projectId: text("project_id").notNull(), date: text("date").notNull(), body: text("body").notNull(), updatedAt: text("updated_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.projectId, t.date] }), foreignKey({ columns: [t.userId, t.projectId], foreignColumns: [lifeProjects.userId, lifeProjects.id] })]);
export const personalOsDayItemRevisions = sqliteTable("personal_os_day_item_revisions", {
  userId: text("user_id").notNull(), id: text("id").notNull(), itemId: text("item_id").notNull(), changedAt: text("changed_at").notNull(), oldLabel: text("old_label").notNull(), newLabel: text("new_label").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.id] }), index("personal_os_day_item_revisions_item_idx").on(t.userId, t.itemId), foreignKey({ columns: [t.userId, t.itemId], foreignColumns: [personalOsDayItems.userId, personalOsDayItems.id] })]);

// 30 Days item weekdays (2026-11-21): which days an item counts, from `effective_from` on (KST date), so changing it
// never rewrites past days. Bitmask Mon=1 … Sun=64 (1–127). No row = every day (all existing items).
export const personalOsDayItemSchedules = sqliteTable("personal_os_day_item_schedules", {
  userId: text("user_id").notNull(), itemId: text("item_id").notNull(), effectiveFrom: text("effective_from").notNull(),
  weekdays: integer("weekdays").notNull(), createdAt: text("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.itemId, t.effectiveFrom] }), foreignKey({ columns: [t.userId, t.itemId], foreignColumns: [personalOsDayItems.userId, personalOsDayItems.id] })]);

// App-only checks: no Calendar event content or provider writes.
export const calendarEventChecks = sqliteTable("calendar_event_checks", {
  userId: text("user_id").notNull(), date: text("date").notNull(), calendarId: text("calendar_id").notNull(),
  eventId: text("event_id").notNull(), checkedAt: integer("checked_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.date, t.calendarId, t.eventId] })]);
export const calendarEventCheckMutations = sqliteTable("calendar_event_check_mutations", {
  userId: text("user_id").notNull(), clientMutationId: text("client_mutation_id").notNull(), requestHash: text("request_hash").notNull(),
  responseJson: text("response_json").notNull(), createdAt: integer("created_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.clientMutationId] })]);

// One immutable closed-day result per owner/date/location revision. NULL payload is an in-flight claim.
export const weatherDaily = sqliteTable("weather_daily", {
  userId: text("user_id").notNull(), date: text("date").notNull(), locationVersion: integer("location_version").notNull(),
  payload: text("payload"), fetchedAt: integer("fetched_at").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.date, t.locationVersion] })]);

// Projects v2: owner-scoped milestones, unique Google event color and structured weekly review.
export const projectMilestones=sqliteTable('project_milestones',{
 userId:text('user_id').notNull(),id:text('id').notNull(),projectId:text('project_id').notNull(),title:text('title').notNull(),
 dueOn:text('due_on'),doneAt:text('done_at'),position:integer('position').notNull(),version:integer('version').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),index('project_milestones_order_idx').on(t.userId,t.projectId,t.position,t.id),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const projectCalendarColors=sqliteTable('project_calendar_colors',{
 userId:text('user_id').notNull(),projectId:text('project_id').notNull(),colorId:integer('color_id').notNull(),version:integer('version').notNull(),
},t=>[primaryKey({columns:[t.userId,t.projectId]}),uniqueIndex('project_calendar_colors_owner_color_idx').on(t.userId,t.colorId),check('project_calendar_color_range',sql`${t.colorId} BETWEEN 1 AND 11`),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const projectWeeklyReviews=sqliteTable('project_weekly_reviews',{
 userId:text('user_id').notNull(),projectId:text('project_id').notNull(),weekStart:text('week_start').notNull(),completedSummary:text('completed_summary').notNull(),
 nextActionsJson:text('next_actions_json').notNull(),version:integer('version').notNull(),
},t=>[primaryKey({columns:[t.userId,t.projectId,t.weekStart]}),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);

// C3/A1/N10: optional observation on an unchecked scheduled item-day.
export const personalOsDayMisses=sqliteTable('personal_os_day_misses',{
 userId:text('user_id').notNull(),itemId:text('item_id').notNull(),date:text('date').notNull(),
 causesJson:text('causes_json').notNull(),note:text('note'),updatedAt:text('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.itemId,t.date]}),index('personal_os_day_misses_date_idx').on(t.userId,t.date),foreignKey({columns:[t.userId,t.itemId],foreignColumns:[personalOsDayItems.userId,personalOsDayItems.id]})]);

// Calendar without Google (2026-11-28, user: "the calendar should work without Google Calendar"): events kept in the app.
// start_at / end_at follow the Google event shape the calendar already draws (all-day: YYYY-MM-DD, end exclusive; timed:
// ISO with +09:00). first_date / last_date are the KST days the event covers, for range reads. etag = version.
export const calendarLocalEvents=sqliteTable('calendar_local_events',{
 userId:text('user_id').notNull(),id:text('id').notNull(),title:text('title').notNull(),allDay:integer('all_day').notNull(),
 startAt:text('start_at').notNull(),endAt:text('end_at').notNull(),firstDate:text('first_date').notNull(),lastDate:text('last_date').notNull(),
 version:integer('version').notNull(),createdAt:integer('created_at').notNull(),updatedAt:integer('updated_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.id]}),index('calendar_local_events_range_idx').on(t.userId,t.firstDate,t.lastDate),check('calendar_local_events_all_day',sql`${t.allDay} IN (0,1)`)]);
// One stored response per client operation id, so a retried create / update / delete replays instead of writing twice.
export const calendarLocalEventMutations=sqliteTable('calendar_local_event_mutations',{
 userId:text('user_id').notNull(),opId:text('op_id').notNull(),requestHash:text('request_hash').notNull(),
 responseJson:text('response_json').notNull(),createdAt:integer('created_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.opId]})]);
