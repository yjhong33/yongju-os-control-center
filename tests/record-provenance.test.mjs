import test from "node:test";
import assert from "node:assert/strict";
import { applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createLifeDataStore } from "../lib/life/life-data-store.mjs";
import { createLibraryStore } from "../lib/library/library-store.mjs";
import { createLamJournalStore } from "../lib/lam/lam-journal-store.mjs";
import { createSearchStore } from "../lib/search/search-store.mjs";
import { createTestDataApi } from "../lib/records/provenance.mjs";

const SYNTH_LAM = "e4dc6c1b-accf-4de2-ba2a-096d34b55cdd";
function fullPriorSchema() {
  const { sqlite, binding } = createMigratedD1();
  for (const name of ["0001_material_mysterio", "0002_robust_colossus", "0003_freezing_black_panther", "0004_free_madame_masque", "0005_marvelous_ares", "0006_journal_archive", "0007_notion_registry", "0008_notion_coordination", "0009_notion_outbox", "0010_notion_app_api_evidence", "0011_project_execution_weekly", "0012_personal_integrations", "0013_weekly_insight_relations", "0014_project_steps_execution"]) {
    applySqlFile(sqlite, new URL(`../drizzle/${name}.sql`, import.meta.url));
  }
  applySqlFile(sqlite, new URL("../drizzle/0037_project_delete.sql", import.meta.url));
  return { sqlite, binding };
}

test("migration marks only explicit synthetic evidence and preserves user records and relationships", async () => {
  const { sqlite, binding } = fullPriorSchema();
  sqlite.exec(`
    INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES
      ('synthetic-project','owner','test project','active','t','t'),
      ('unknown-project','owner','unknown origin','active','t','t');
    INSERT INTO notion_targets(user_id,id,object_id,object_type) VALUES('owner','target','source','data_source');
    INSERT INTO notion_item_links(user_id,id,target_id,page_id,project_id,entity_type) VALUES('owner','link','target','3fa1b1c9b6f380e9962ff3b6145076df','synthetic-project','project');
    INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,body,project_id,created_at,updated_at) VALUES
      ('synthetic-library','owner','research','fixture','manual','https://example.com/synthetic-original','s','2026-10-01','preserved body','synthetic-project','t','t'),
      ('unknown-library','owner','research','unknown','manual',NULL,'u','2026-10-02','untouched','unknown-project','t','t');
    INSERT INTO lam_journal_entries(id,user_id,study_date,topic,answer,created_at) VALUES
      ('${SYNTH_LAM}','owner','2026-10-01','synthetic study','answer','t'),
      ('unknown-lam','owner','2026-10-02','unknown study','untouched','t');
    INSERT INTO lam_insight_links(user_id,lam_id,library_id,version) VALUES('owner','${SYNTH_LAM}','synthetic-library',1);
    UPDATE life_projects SET archived_at='2026-10-03', pinned=1 WHERE id='synthetic-project';
  `);
  applySqlFile(sqlite, new URL("../drizzle/0015_record_provenance.sql", import.meta.url));
  sqlite.exec(`
    INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES
      ('fb948fe1-7f58-46ed-98b5-ac86f31ba76c','owner','explicit approved trial project','active','t','t');
    INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,body,created_at,updated_at) VALUES
      ('3d46d614-a2b8-448f-af57-49f4c7315f82','owner','research','explicit approved trial library','manual',NULL,'exact','2026-10-01','test body','t','t');
    INSERT INTO lam_journal_entries(id,user_id,study_date,topic,answer,created_at) VALUES
      ('e4dc6c1b-accf-4de1-a2ba-096d34b55cdd','owner','2026-10-01','linked test study','test answer','t');
    INSERT INTO lam_insight_links(user_id,lam_id,library_id,version) VALUES
      ('owner','e4dc6c1b-accf-4de1-a2ba-096d34b55cdd','3d46d614-a2b8-448f-af57-49f4c7315f82',1);
  `);
  applySqlFile(sqlite, new URL("../drizzle/0016_confirmed_trial_provenance.sql", import.meta.url));
  for (const name of ["0017_ux_03_gmail_project_links", "0018_ux_03_gmail_sync_cursor"]) applySqlFile(sqlite, new URL(`../drizzle/${name}.sql`, import.meta.url));
  applySqlFile(sqlite, new URL("../drizzle/0025_mail_confirmation.sql", import.meta.url));
  sqlite.exec("CREATE TABLE gmail_project_messages (user_id TEXT NOT NULL, library_id TEXT NOT NULL, received_at INTEGER NOT NULL)");

  assert.deepEqual(sqlite.prepare("SELECT record_type,record_id,classification FROM record_provenance ORDER BY record_type,record_id").all().map(row => ({ ...row })), [
    { record_type: "lam", record_id: "e4dc6c1b-accf-4de1-a2ba-096d34b55cdd", classification: "synthetic_confirmed" },
    { record_type: "lam", record_id: SYNTH_LAM, classification: "synthetic_confirmed" },
    { record_type: "library", record_id: "3d46d614-a2b8-448f-af57-49f4c7315f82", classification: "synthetic_confirmed" },
    { record_type: "library", record_id: "synthetic-library", classification: "synthetic_confirmed" },
    { record_type: "project", record_id: "fb948fe1-7f58-46ed-98b5-ac86f31ba76c", classification: "synthetic_confirmed" },
    { record_type: "project", record_id: "synthetic-project", classification: "synthetic_confirmed" },
  ]);
  assert.deepEqual({ ...sqlite.prepare("SELECT title,archived_at,pinned FROM life_projects WHERE id='synthetic-project'").get() }, { title: "test project", archived_at: "2026-10-03", pinned: 1 });
  assert.equal(sqlite.prepare("SELECT body,project_id FROM library_items WHERE id='synthetic-library'").get().project_id, "synthetic-project");
  assert.equal(sqlite.prepare("SELECT count(*) AS count FROM lam_insight_links WHERE user_id='owner'").get().count, 2);

  const life = await createLifeDataStore(binding).listByUser("owner");
  assert.deepEqual(life.projects.map(row => row.id), ["unknown-project"]);
  assert.equal(life.projects[0].provenance, "unknown");
  assert.deepEqual((await createLibraryStore(binding).list("owner")).map(row => row.id), ["unknown-library"]);
  assert.deepEqual((await createLamJournalStore(binding).listByUser("owner")).map(row => row.id), ["unknown-lam"]);
  assert.deepEqual((await createSearchStore(binding).search("owner", "fixture")).results, []);
  const otherOwner = await createTestDataApi({ getUser: async () => ({ userId: "other" }), getDb: () => binding })(new Request("https://app.test/api/account/test-data"));
  assert.equal((await otherOwner.json()).count, 0);
  const own = await createTestDataApi({ getUser: async () => ({ userId: "owner" }), getDb: () => binding })(new Request("https://app.test/api/account/test-data"));
  const result = await own.json();
  assert.equal(result.count, 6);
  assert.ok(result.items.every(item => item.readOnly && item.evidence === "confirmed_synthetic"));
  assert.ok(result.items.some(item => item.id === "unknown-project") === false);
});
