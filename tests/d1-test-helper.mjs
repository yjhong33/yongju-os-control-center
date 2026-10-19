import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function createMigratedD1() {
  const sqlite = new DatabaseSync(":memory:");
  applySqlFile(sqlite, new URL("../drizzle/0000_steep_millenium_guard.sql", import.meta.url));
  return { sqlite, binding: new TestD1(sqlite) };
}

export function applySqlFile(sqlite, url) {
  const sql = readFileSync(url, "utf8").replaceAll("--> statement-breakpoint", "");
  sqlite.exec(sql);
}

export function applyProvenanceFixture(sqlite) {
  sqlite.exec(`CREATE TABLE record_provenance (
    user_id TEXT NOT NULL, record_type TEXT NOT NULL, record_id TEXT NOT NULL,
    classification TEXT NOT NULL, evidence TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY(user_id, record_type, record_id),
    CHECK(record_type IN ('goal','project','journal','library','lam','weekly')),
    CHECK(classification IN ('synthetic_confirmed','user_authored'))
  ); CREATE INDEX record_provenance_owner_class_idx ON record_provenance(user_id,classification,record_type);`);
}

class TestD1 {
  constructor(sqlite) {
    this.sqlite = sqlite;
  }

  prepare(sql) {
    return new BoundStatement(this.sqlite, sql, []);
  }

  async batch(statements) {
    this.sqlite.exec("BEGIN IMMEDIATE");
    try {
      const results = statements.map((statement) => statement.execute());
      this.lastBatchResults = results;
      this.sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }
}

class BoundStatement {
  constructor(sqlite, sql, values) {
    this.sqlite = sqlite;
    this.sql = sql;
    this.values = values;
  }

  bind(...values) {
    return new BoundStatement(this.sqlite, this.sql, values);
  }

  async first() {
    return this.sqlite.prepare(this.sql).get(...this.values) ?? null;
  }

  async run() {
    return this.execute();
  }

  async all() {
    return { results: this.sqlite.prepare(this.sql).all(...this.values), success: true };
  }

  execute() {
    return this.sqlite.prepare(this.sql).run(...this.values);
  }
}
