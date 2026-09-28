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
