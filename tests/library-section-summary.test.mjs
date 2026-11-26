import test from "node:test";
import assert from "node:assert/strict";
import { applyProvenanceFixture, applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createLibraryStore, sectionLessonFacts, ProvenanceSummaryError } from "../lib/library/library-store.mjs";
import { createSearchStore } from "../lib/search/search-store.mjs";

// The diary-section importer (lib/gmail/import-store.mjs) stores this record in library_items.summary.
const meta = JSON.stringify({ version: 1, sourceKind: "morning_diary_lam_section", sourceBodyHash: "7a2e", relationKind: "original", relatedLibraryId: null,
  relatedGmailMessageId: null, relationCandidateMessageId: null, duplicateContent: false, sourceMessageId: "m48", sourceThreadId: "t48",
  sectionKey: "day-48", sourceHeading: "D · Lam FPE 스터디 — Day 48", sourceAttachmentId: null, sourceSlide: null, completeness: "inline_section",
  receivedAt: 1, lessonDate: "2026-11-12", dayNumber: 48 });
const NOW = "2026-11-12T00:00:00.000Z";

function setup() {
  const m = createMigratedD1();
  for (const f of ["0001_material_mysterio", "0002_robust_colossus", "0003_freezing_black_panther", "0004_free_madame_masque", "0005_marvelous_ares", "0006_journal_archive", "0017_ux_03_gmail_project_links", "0018_ux_03_gmail_sync_cursor", "0025_mail_confirmation"])
    applySqlFile(m.sqlite, new URL(`../drizzle/${f}.sql`, import.meta.url));
  m.sqlite.exec("CREATE TABLE gmail_project_messages (user_id TEXT NOT NULL, library_id TEXT NOT NULL, received_at INTEGER NOT NULL)");
  applySqlFile(m.sqlite, new URL("../drizzle/0037_project_delete.sql", import.meta.url));
  applyProvenanceFixture(m.sqlite);
  const add = m.sqlite.prepare("INSERT INTO library_items(id,user_id,kind,title,source_service,source_ref,dedupe_key,received_on,topic,summary,body,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)");
  add.run("lesson48", "a", "learning_sheet", "D · Lam FPE 스터디 — Day 48", "gmail", "https://mail.google.com/mail/u/0/#all/m48", "gmail-section:m48:day-48", "2026-11-12", "Carbon", meta, "학습일: 2026-11-12. Carbon Track Lesson 10.", NOW, NOW);
  // Same JSON typed by a person on a manual item is that person's text and stays as-is.
  add.run("manual", "a", "research", "Manual note", "manual", null, "title:research|2026-11-10|manual note", "2026-11-10", null, meta, "Body text.", NOW, NOW);
  add.run("plain", "a", "briefing", "Plain", "manual", null, "title:briefing|2026-11-09|plain", "2026-11-09", null, "Hand-written summary", "Plain body.", NOW, NOW);
  return { ...m, store: createLibraryStore(m.binding) };
}

test("detail: section record becomes lesson facts, summary is null; other items unchanged", async () => {
  const { store } = setup();
  const lesson = await store.get("a", "lesson48");
  assert.equal(lesson.summary, null);
  assert.deepEqual(lesson.lesson, { lessonDate: "2026-11-12", dayNumber: 48, sourceHeading: "D · Lam FPE 스터디 — Day 48" });
  assert.equal(lesson.lessonDate, "2026-11-12");
  assert.equal(lesson.dayNumber, 48);
  assert.equal("dedupeKey" in lesson, false);
  assert.equal((await store.get("a", "manual")).summary, meta);
  assert.equal((await store.get("a", "manual")).lesson, null);
  assert.equal((await store.get("a", "plain")).summary, "Hand-written summary");
});

test("list snippet and library search use the lesson body, not the record", async () => {
  const { store } = setup();
  const rows = Object.fromEntries((await store.list("a")).map(r => [r.id, r.snippet]));
  assert.match(rows.lesson48, /^학습일: 2026-11-12/);
  assert.equal(rows.plain, "Hand-written summary");
  assert.deepEqual((await store.list("a", { q: "sourceBodyHash" })).map(r => r.id), ["manual"]);
  assert.deepEqual((await store.list("a", { q: "Carbon Track" })).map(r => r.id), ["lesson48"]);
});

test("global search snippet and match skip the record", async () => {
  const { binding, sqlite } = setup();
  sqlite.exec("ALTER TABLE life_projects ADD COLUMN archived_at TEXT");
  const lib = r => r.results.filter(x => x.type === "library" || String(x.id).includes("lesson48") || String(x.id).includes("manual"));
  const byHash = await createSearchStore(binding).search("a", "sourceBodyHash");
  assert.ok(!JSON.stringify(lib(byHash)).includes("lesson48"));
  const byText = lib(await createSearchStore(binding).search("a", "Carbon Track"));
  assert.ok(lib(byHash).some(x => JSON.stringify(x).includes("manual")), "manual item with typed JSON is still found");
  assert.match(byText[0].snippet ?? byText[0].description ?? "", /^학습일/);
  assert.equal(byText.length, 1);
  assert.doesNotMatch(JSON.stringify(byText), /sourceKind/);
});

test("PATCH summary is refused for a section lesson, allowed elsewhere; record is untouched", async () => {
  const { store, sqlite } = setup();
  await assert.rejects(store.update({ id: "lesson48", userId: "a", patch: { summary: "x" }, now: NOW }), ProvenanceSummaryError);
  assert.equal(sqlite.prepare("SELECT summary FROM library_items WHERE id='lesson48'").get().summary, meta);
  assert.equal(await store.update({ id: "lesson48", userId: "a", patch: { read: true }, now: NOW }), true);
  assert.equal(await store.update({ id: "plain", userId: "a", patch: { summary: "edited" }, now: NOW }), true);
  assert.equal(sqlite.prepare("SELECT summary FROM library_items WHERE id='plain'").get().summary, "edited");
});

test("sectionLessonFacts only accepts the importer's shape", () => {
  assert.equal(sectionLessonFacts("hello"), null);
  assert.equal(sectionLessonFacts('{"version":1,"sourceKind":"other"}'), null);
  assert.equal(sectionLessonFacts(null), null);
});
