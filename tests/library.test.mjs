import test from "node:test";
import assert from "node:assert/strict";
import { applyProvenanceFixture, applySqlFile, createMigratedD1 } from "./d1-test-helper.mjs";
import { createLibraryStore, libraryDedupeKey, normalizeSourceUrl, validateLibraryInput, validateLibraryPatch } from "../lib/library/library-store.mjs";

const NOW = "2026-10-03T00:00:00.000Z";

function createLibraryDb() {
  const migrated = createMigratedD1();
  for (const migration of ["0001_material_mysterio.sql", "0002_robust_colossus.sql", "0003_freezing_black_panther.sql", "0004_free_madame_masque.sql", "0005_marvelous_ares.sql", "0006_journal_archive.sql", "0017_ux_03_gmail_project_links.sql", "0018_ux_03_gmail_sync_cursor.sql"]) {
    applySqlFile(migrated.sqlite, new URL(`../drizzle/${migration}`, import.meta.url));
  }
  applySqlFile(migrated.sqlite, new URL("../drizzle/0025_mail_confirmation.sql", import.meta.url));
  // List projections also consult the received-at override introduced with UX-04.
  migrated.sqlite.exec("CREATE TABLE gmail_project_messages (user_id TEXT NOT NULL, library_id TEXT NOT NULL, received_at INTEGER NOT NULL)");
  applySqlFile(migrated.sqlite, new URL("../drizzle/0037_project_delete.sql", import.meta.url));
  applyProvenanceFixture(migrated.sqlite);
  migrated.sqlite.prepare("INSERT INTO life_goals (id, user_id, domain_id, title, description, target_date, status, created_at, updated_at) VALUES ('goal-a', 'owner-a', NULL, 'Lam 적응', NULL, NULL, 'active', ?, ?)").run(NOW, NOW);
  migrated.sqlite.prepare("INSERT INTO life_goals (id, user_id, domain_id, title, description, target_date, status, created_at, updated_at) VALUES ('goal-b', 'owner-b', NULL, '다른 사용자 목표', NULL, NULL, 'active', ?, ?)").run(NOW, NOW);
  return { ...migrated, store: createLibraryStore(migrated.binding) };
}

function input(overrides = {}) {
  const parsed = validateLibraryInput({ kind: "learning_sheet", title: "CVD 기초 Day 3", receivedOn: "2026-10-02", body: "증착 원리 원문", topic: "CVD", ...overrides });
  assert.equal(parsed.ok, true, JSON.stringify(parsed.errors));
  return parsed.value;
}

test("validates kind, date, URL and requires an original or a link back to it", () => {
  assert.equal(validateLibraryInput({ kind: "spam", title: "x", receivedOn: "2026-10-02", body: "b" }).ok, false);
  assert.equal(validateLibraryInput({ kind: "briefing", title: "x", receivedOn: "2026-02-30", body: "b" }).errors.receivedOn !== undefined, true);
  assert.equal(validateLibraryInput({ kind: "briefing", title: "x", receivedOn: "2026-10-02", sourceRef: "javascript:alert(1)" }).errors.sourceRef !== undefined, true);
  assert.ok(validateLibraryInput({ kind: "briefing", title: "x", receivedOn: "2026-10-02" }).errors.body);
  const onlyLink = validateLibraryInput({ kind: "briefing", title: "x", receivedOn: "2026-10-02", sourceRef: "https://mail.google.com/mail/u/0/#inbox/abc" });
  assert.equal(onlyLink.ok, true);
  assert.equal(onlyLink.value.sourceService, "manual");
});

test("normalizes source links so the same mail or page dedupes", () => {
  assert.equal(normalizeSourceUrl("https://Example.com/a/?utm_source=x&b=2#frag"), "https://example.com/a?b=2");
  assert.equal(normalizeSourceUrl("ftp://example.com"), null);
  // Hash-routed apps keep their route; plain anchors are dropped.
  assert.equal(normalizeSourceUrl("https://app.example.com/#/docs/42"), "https://app.example.com#/docs/42");
  assert.equal(normalizeSourceUrl("https://example.com/page#section"), "https://example.com/page");
  assert.equal(libraryDedupeKey({ kind: "briefing", receivedOn: "2026-10-02", title: "A", sourceRef: "https://x.com/p/" }), "url:https://x.com/p");
  assert.equal(libraryDedupeKey({ kind: "briefing", receivedOn: "2026-10-02", title: "  Morning   Brief ", sourceRef: null }), "title:briefing|2026-10-02|morning brief");
});

test("distinct Gmail messages never collapse into one, and the same message under another folder dedupes", () => {
  const key = (sourceRef) => libraryDedupeKey({ kind: "briefing", receivedOn: "2026-10-02", title: "x", sourceRef });
  assert.notEqual(key("https://mail.google.com/mail/u/0/#inbox/FMfcgzQXJWDsKmbd"), key("https://mail.google.com/mail/u/0/#inbox/FMfcgzQXKkqPLHnr"));
  assert.equal(key("https://mail.google.com/mail/u/0/#inbox/FMfcgzQXJWDsKmbd"), "gmail:FMfcgzQXJWDsKmbd");
  assert.equal(key("https://mail.google.com/mail/u/0/#all/FMfcgzQXJWDsKmbd"), "gmail:FMfcgzQXJWDsKmbd");
  assert.equal(key("https://mail.google.com/mail/u/0/#label/Study/FMfcgzQXJWDsKmbd"), "gmail:FMfcgzQXJWDsKmbd");
  // A bare inbox link identifies no message, so it must not be treated as one.
  assert.equal(key("https://mail.google.com/mail/u/0/#inbox"), "title:briefing|2026-10-02|x");
});

test("saves an item, lists it unread, and filters by kind, topic and query", async () => {
  const { store } = createLibraryDb();
  const created = await store.create({ id: "lib-1", userId: "owner-a", input: input(), now: NOW });
  assert.equal(created.item.id, "lib-1");
  assert.equal((await store.get("owner-a", "lib-1")).provenance, "user_authored");
  await store.create({ id: "lib-2", userId: "owner-a", input: input({ kind: "briefing", title: "아침 브리핑", topic: "시장", body: "AI 반도체 수요" }), now: NOW });

  assert.equal((await store.list("owner-a")).length, 2);
  assert.deepEqual((await store.list("owner-a", { kind: "briefing" })).map((item) => item.id), ["lib-2"]);
  assert.deepEqual((await store.list("owner-a", { topic: "CVD" })).map((item) => item.id), ["lib-1"]);
  assert.deepEqual((await store.list("owner-a", { q: "반도체" })).map((item) => item.id), ["lib-2"]);
  const overview = await store.overview("owner-a");
  assert.equal(overview.unread, 2);
  assert.equal(overview.total, 2);
  assert.equal(overview.recentUnread.length, 2);
});

test("returns the existing item instead of duplicating the same source or same kind/date/title", async () => {
  const { store } = createLibraryDb();
  await store.create({ id: "lib-1", userId: "owner-a", input: input({ sourceRef: "https://mail.example.com/m/1?utm_medium=mail" }), now: NOW });
  const sameLink = await store.create({ id: "lib-2", userId: "owner-a", input: input({ title: "다른 제목", sourceRef: "https://mail.example.com/m/1" }), now: NOW });
  assert.deepEqual(sameLink, { duplicateId: "lib-1" });
  await store.create({ id: "lib-3", userId: "owner-a", input: input({ title: "브리핑 10/2", kind: "briefing" }), now: NOW });
  const sameTitle = await store.create({ id: "lib-4", userId: "owner-a", input: input({ title: "브리핑  10/2", kind: "briefing" }), now: NOW });
  assert.deepEqual(sameTitle, { duplicateId: "lib-3" });
  // Another owner saving the same link is not a duplicate.
  const other = await store.create({ id: "lib-5", userId: "owner-b", input: input({ sourceRef: "https://mail.example.com/m/1" }), now: NOW });
  assert.equal(other.item.id, "lib-5");
});

test("isolates owners for read, list and update", async () => {
  const { store } = createLibraryDb();
  await store.create({ id: "lib-1", userId: "owner-a", input: input(), now: NOW });
  assert.equal(await store.get("owner-b", "lib-1"), null);
  assert.deepEqual(await store.list("owner-b"), []);
  assert.equal(await store.update({ id: "lib-1", userId: "owner-b", patch: { archived: true }, now: NOW }), false);
  await assert.rejects(store.create({ id: "lib-2", userId: "owner-a", input: input({ title: "x", goalId: "goal-b" }), now: NOW }), /INVALID_RELATION/);
});

test("read, archive and summary edits never overwrite the original text", async () => {
  const { store } = createLibraryDb();
  await store.create({ id: "lib-1", userId: "owner-a", input: input(), now: NOW });
  assert.equal(await store.update({ id: "lib-1", userId: "owner-a", patch: { read: true }, now: "2026-10-03T01:00:00.000Z" }), true);
  await store.update({ id: "lib-1", userId: "owner-a", patch: { read: true }, now: "2026-10-03T05:00:00.000Z" });
  await store.update({ id: "lib-1", userId: "owner-a", patch: { summary: "핵심: 표면 반응 제어", goalId: "goal-a" }, now: NOW });
  const item = await store.get("owner-a", "lib-1");
  assert.equal(item.readAt, "2026-10-03T01:00:00.000Z");
  assert.equal(item.body, "증착 원리 원문");
  assert.equal(item.summary, "핵심: 표면 반응 제어");
  assert.equal(item.goalId, "goal-a");
  assert.equal((await store.list("owner-a", { status: "unread" })).length, 0);

  await store.update({ id: "lib-1", userId: "owner-a", patch: { archived: true }, now: NOW });
  assert.equal((await store.list("owner-a")).length, 0);
  assert.equal((await store.list("owner-a", { status: "archived" })).length, 1);
  await store.update({ id: "lib-1", userId: "owner-a", patch: { archived: false, read: false }, now: NOW });
  assert.equal((await store.list("owner-a", { status: "unread" })).length, 1);
});

test("patch validation rejects body edits and empty patches", () => {
  assert.ok(validateLibraryPatch({ body: "new" }).errors.body);
  assert.ok(validateLibraryPatch({}).errors.patch);
  assert.ok(validateLibraryPatch({ read: "yes" }).errors.read);
  assert.deepEqual(validateLibraryPatch({ read: true }).value, { read: true });
});
