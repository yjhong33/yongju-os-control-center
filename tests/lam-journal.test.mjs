import test from "node:test";
import assert from "node:assert/strict";
import { applyProvenanceFixture, applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createLamJournalStore, validateLamJournalInput } from "../lib/lam/lam-journal-store.mjs";

function createJournalDb() {
  const migrated = createMigratedD1();
  applySqlFile(migrated.sqlite, new URL("../drizzle/0001_material_mysterio.sql", import.meta.url));
  applyProvenanceFixture(migrated.sqlite);
  return migrated;
}

const validInput = {
  studyDate: "2026-09-29",
  dayNumber: "12",
  topic: "PECVD 플라즈마 역할",
  answer: "라디칼 생성을 통해 낮은 온도에서도 표면 반응을 진행한다.",
  quizScore: "5",
  keyMistake: "이온과 라디칼의 역할을 혼동했다.",
  understanding: "4",
  studyMinutes: "35",
  hardestPart: "쉬스 전위와 이온 에너지의 관계",
  reviewDate: "2026-10-02",
  nextDepth: "deeper",
};

test("validates and normalizes a complete Lam journal entry", () => {
  const result = validateLamJournalInput(validInput);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    studyDate: "2026-09-29",
    dayNumber: 12,
    topic: "PECVD 플라즈마 역할",
    answer: "라디칼 생성을 통해 낮은 온도에서도 표면 반응을 진행한다.",
    quizScore: 5,
    keyMistake: "이온과 라디칼의 역할을 혼동했다.",
    understanding: 4,
    studyMinutes: 35,
    hardestPart: "쉬스 전위와 이온 에너지의 관계",
    reviewDate: "2026-10-02",
    nextDepth: "deeper",
  });
});

test("rejects missing required fields, invalid dates, and out-of-range metrics", () => {
  const result = validateLamJournalInput({
    studyDate: "2026-02-30",
    topic: " ",
    answer: "",
    quizScore: 7,
    understanding: 0,
    studyMinutes: 601,
    nextDepth: "extreme",
  });
  assert.equal(result.ok, false);
  assert.deepEqual(Object.keys(result.errors).sort(), [
    "answer",
    "nextDepth",
    "quizScore",
    "studyDate",
    "studyMinutes",
    "topic",
    "understanding",
  ]);
});

test("stores entries per user and returns newest study date first", async () => {
  const { binding } = createJournalDb();
  const store = createLamJournalStore(binding);
  const first = validateLamJournalInput({ ...validInput, studyDate: "2026-09-28", topic: "첫 기록" });
  const second = validateLamJournalInput({ ...validInput, studyDate: "2026-09-29", topic: "둘째 기록" });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);

  await store.create({ id: "entry-1", userId: "owner-a", createdAt: "2026-09-28T01:00:00.000Z", entry: first.value });
  await store.create({ id: "entry-2", userId: "owner-a", createdAt: "2026-09-29T01:00:00.000Z", entry: second.value });
  await store.create({ id: "entry-3", userId: "owner-b", createdAt: "2026-09-30T01:00:00.000Z", entry: second.value });

  const ownerEntries = await store.listByUser("owner-a");
  assert.deepEqual(ownerEntries.map(({ id }) => id), ["entry-2", "entry-1"]);
  assert.equal(ownerEntries[0].topic, "둘째 기록");
  assert.equal(ownerEntries[0].quizScore, 5);
  assert.equal(ownerEntries[0].provenance, "user_authored");
});

test("does not report a saved entry when D1 rejects the insert", async () => {
  const store = createLamJournalStore({
    async batch(statements) { for (const statement of statements) await statement.run(); },
    prepare() {
      return { bind() { return { async run() { throw new Error("D1 unavailable"); } }; } };
    },
  });
  const parsed = validateLamJournalInput(validInput);
  assert.equal(parsed.ok, true);
  await assert.rejects(
    store.create({ id: "entry-failed", userId: "owner-a", createdAt: "2026-09-29T01:00:00.000Z", entry: parsed.value }),
    /D1 unavailable/,
  );
});

test("journal migration and rollback are additive to the Notion tables", () => {
  const { sqlite } = createJournalDb();
  const tablesAfterMigration = sqlite.prepare(`
    SELECT name FROM sqlite_schema
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all().map(({ name }) => name);
  assert.deepEqual(tablesAfterMigration, ["lam_journal_entries", "notion_read_state", "notion_snapshot", "record_provenance"]);

  applySqlFile(sqlite, new URL("../db/rollback/0001_lam_journal.sql", import.meta.url));
  const tablesAfterRollback = sqlite.prepare(`
    SELECT name FROM sqlite_schema
    WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
    ORDER BY name
  `).all().map(({ name }) => name);
  assert.deepEqual(tablesAfterRollback, ["notion_read_state", "notion_snapshot", "record_provenance"]);
});
