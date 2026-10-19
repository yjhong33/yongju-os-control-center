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
  (table) => [index("life_projects_user_status_idx").on(table.userId, table.status), uniqueIndex("life_projects_owner_id_idx").on(table.userId, table.id)],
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
export const calendarEvents = sqliteTable('calendar_events', { source:text('source').notNull().default('unverified'),userId:text('user_id').notNull(),eventId:text('event_id').notNull(),payload:text('payload').notNull(),fetchedAt:integer('fetched_at').notNull(),generation:integer('generation').notNull() },t=>[primaryKey({columns:[t.userId,t.eventId]})]);
export const calendarWriteOps = sqliteTable('calendar_write_ops', { source:text('source').notNull().default('unverified'),userId:text('user_id').notNull(),id:text('id').notNull(),eventId:text('event_id').notNull(),kind:text('kind').notNull(),digest:text('digest').notNull(),state:text('state').notNull(),generation:integer('generation').notNull(),expectedEtag:text('expected_etag'),desiredJson:text('desired_json').notNull(),resultJson:text('result_json'),at:integer('at').notNull(),error:text('error') }, t=>[primaryKey({columns:[t.userId,t.id]})]);

export const weeklyConceptProjects=sqliteTable('weekly_concept_projects',{userId:text('user_id').notNull(),weekStart:text('week_start').notNull(),projectId:text('project_id').notNull(),active:integer('active').notNull().default(1)},t=>[primaryKey({columns:[t.userId,t.weekStart,t.projectId]}),foreignKey({columns:[t.userId,t.weekStart],foreignColumns:[weeklyConcepts.userId,weeklyConcepts.weekStart]}),foreignKey({columns:[t.userId,t.projectId],foreignColumns:[lifeProjects.userId,lifeProjects.id]})]);
export const lamInsightLinks=sqliteTable('lam_insight_links',{userId:text('user_id').notNull(),lamId:text('lam_id').notNull(),libraryId:text('library_id').notNull(),version:integer('version').notNull().default(1)},t=>[primaryKey({columns:[t.userId,t.lamId,t.libraryId]}),foreignKey({columns:[t.userId,t.lamId],foreignColumns:[lamJournalEntries.userId,lamJournalEntries.id]}),foreignKey({columns:[t.userId,t.libraryId],foreignColumns:[libraryItems.userId,libraryItems.id]})]);
