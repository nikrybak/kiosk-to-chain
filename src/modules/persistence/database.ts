import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue, type StatementSync } from "node:sqlite";

import { logger } from "~/modules/logger";

import { migrations } from "./schema";

export const memoryPath = ":memory:";

const clearOrderSql =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite!_%' ESCAPE '!' ORDER BY rowid DESC";

export type Row = Readonly<Record<string, unknown>>;

export class Database {
  private readonly statements = new Map<string, StatementSync>();
  private depth = 0;

  constructor(readonly connection: DatabaseSync) {}

  static open(path: string): Database {
    if (path !== memoryPath) {
      mkdirSync(dirname(path), { recursive: true });
    }
    const database = new Database(new DatabaseSync(path));
    database.connection.exec("PRAGMA journal_mode = WAL");
    database.connection.exec("PRAGMA foreign_keys = ON");
    database.connection.exec("PRAGMA synchronous = NORMAL");
    database.migrate();
    return database;
  }

  get version(): number {
    const row = this.connection.prepare("PRAGMA user_version").get();
    return Number(row?.user_version);
  }

  statement(sql: string): StatementSync {
    const cached = this.statements.get(sql);
    if (cached !== undefined) {
      return cached;
    }
    const prepared = this.connection.prepare(sql);
    this.statements.set(sql, prepared);
    return prepared;
  }

  run(sql: string, ...params: SQLInputValue[]): number {
    return Number(this.statement(sql).run(...params).lastInsertRowid);
  }

  get(sql: string, ...params: SQLInputValue[]): Row | undefined {
    return this.statement(sql).get(...params);
  }

  all(sql: string, ...params: SQLInputValue[]): Row[] {
    return this.statement(sql).all(...params);
  }

  iterate(sql: string, ...params: SQLInputValue[]): Iterable<Row> {
    return this.statement(sql).iterate(...params) as Iterable<Row>;
  }

  transaction<T>(work: () => T): T {
    if (this.depth > 0) {
      return work();
    }
    this.connection.exec("BEGIN IMMEDIATE");
    this.depth += 1;
    try {
      const result = work();
      this.connection.exec("COMMIT");
      return result;
    } catch (error) {
      this.connection.exec("ROLLBACK");
      throw error;
    } finally {
      this.depth -= 1;
    }
  }

  clear(): void {
    this.transaction(() => {
      this.connection.exec("PRAGMA defer_foreign_keys = ON");
      const tables = this.all(clearOrderSql).map((row) => String(row.name));
      for (const table of tables) {
        this.connection.exec(`DELETE FROM "${table}"`);
      }
    });
  }

  close(): void {
    this.statements.clear();
    this.connection.close();
  }

  private migrate(): void {
    const from = this.version;
    migrations.slice(from).forEach((sql, index) => {
      const version = from + index + 1;
      this.transaction(() => {
        this.connection.exec(sql);
        this.connection.exec(`PRAGMA user_version = ${version}`);
      });
      logger.info("database migrated", { version });
    });
  }
}
