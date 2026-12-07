import { afterEach, describe, expect, it } from "vitest";

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { logger } from "~/modules/logger";

import { Database, memoryPath } from ".";
import { bool, int, optionalInt, optionalReal, optionalText, real, text } from "./rows";
import { migrations } from "./schema";

const tables = [
  "game",
  "shops",
  "products",
  "shop_products",
  "operations",
  "operation_lines",
  "events",
  "rules",
  "adaptation_params",
  "adaptation_log",
  "totals",
  "daily_totals",
];

const indexes = [
  "operations_day",
  "operations_shop",
  "operations_type",
  "operation_lines_product",
  "events_day",
];

describe("Database", () => {
  afterEach(() => {
    logger.resetSink();
  });

  it("migrates an empty database to the latest version with every table and index", () => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    expect(database.version).toBe(migrations.length);
    const names = database
      .all("SELECT name FROM sqlite_master WHERE type IN ('table', 'index')")
      .map((row) => text(row, "name"));
    expect(names).toEqual(expect.arrayContaining([...tables, ...indexes]));
    expect(database.get("PRAGMA foreign_keys")).toEqual({ foreign_keys: 1 });
    database.close();
  });

  it("creates the folder, keeps data after reopening and skips applied migrations", () => {
    const records: string[] = [];
    logger.setSink((record) => records.push(record.message));
    const folder = mkdtempSync(join(tmpdir(), "kiosk-db-"));
    const path = join(folder, "nested", "game.sqlite");
    const first = Database.open(path);
    first.run(
      "INSERT INTO game (id, seed, day, stage, stage_since_day, starting_cash) VALUES (1, ?, ?, ?, ?, 0)",
      7,
      1,
      "kiosk",
      1,
    );
    first.close();
    const second = Database.open(path);
    expect(int(second.get("SELECT seed FROM game") ?? {}, "seed")).toBe(7);
    expect(second.get("PRAGMA journal_mode")).toEqual({ journal_mode: "wal" });
    second.close();
    rmSync(folder, { recursive: true, force: true });
    expect(records.filter((message) => message === "database migrated")).toHaveLength(1);
  });

  it("commits a transaction, rolls back on error and joins nested work", () => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    const insertShop = (id: number) =>
      database.run(
        "INSERT INTO shops (id, name, opened_day) VALUES (?, ?, ?)",
        id,
        `Точка ${id}`,
        1,
      );
    expect(database.transaction(() => insertShop(1))).toBe(1);
    expect(() =>
      database.transaction(() => {
        database.transaction(() => insertShop(2));
        throw new Error("boom");
      }),
    ).toThrow("boom");
    const ids = database.all("SELECT id FROM shops").map((row) => int(row, "id"));
    expect(ids).toEqual([1]);
    expect([...database.iterate("SELECT id FROM shops")]).toHaveLength(1);
    database.close();
  });

  it("clears every table, rules referenced by operations included, and keeps the schema", () => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    database.run("INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1)");
    database.run(
      "INSERT INTO products VALUES ('water', 'Вода', 'вода', 'шт', 2500, 4500, 14, 'kiosk', 1)",
    );
    database.run(
      "INSERT INTO rules (id, shop_id, product_id, threshold, target_mode, target, cover_days, enabled, created_day) VALUES (1, 1, 'water', 5, 'fixed', 20, 3, 1, 1)",
    );
    database.run(
      "INSERT INTO operations (day, shop_id, type, source, rule_id, amount, cash_before, cash_after) VALUES (1, 1, 'purchase', 'rule', 1, -500, 1000, 500)",
    );
    database.clear();
    const counts = tables.map((table) => database.get(`SELECT COUNT(*) AS n FROM ${table}`)?.n);
    expect(counts.every((count) => count === 0)).toBe(true);
    expect(database.version).toBe(migrations.length);
    database.close();
  });

  it("rejects negative stock and cash at the database level", () => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    database.run("INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1)");
    database.run(
      "INSERT INTO products VALUES ('water', 'Вода', 'вода', 'шт', 2500, 4500, 14, 'kiosk', 1)",
    );
    expect(() =>
      database.run(
        "INSERT INTO shop_products (shop_id, product_id, price, qty, avg_cost) VALUES (1, 'water', 4500, -1, 0)",
      ),
    ).toThrow(/CHECK/u);
    expect(() =>
      database.run(
        "INSERT INTO operations (day, shop_id, type, source, amount, cash_before, cash_after) VALUES (1, 1, 'purchase', 'player', -200, 100, -100)",
      ),
    ).toThrow(/CHECK/u);
    database.close();
  });

  it("reads typed values from rows", () => {
    const row = { a: 1, b: 2.5, c: "x", d: null, e: 1 };
    expect(int(row, "a")).toBe(1);
    expect(real(row, "b")).toBe(2.5);
    expect(text(row, "c")).toBe("x");
    expect(optionalInt(row, "d")).toBeNull();
    expect(optionalInt(row, "a")).toBe(1);
    expect(optionalText(row, "d")).toBeNull();
    expect(optionalText(row, "c")).toBe("x");
    expect(bool(row, "e")).toBe(true);
    expect(optionalReal(row, "d")).toBeNull();
    expect(optionalReal(row, "b")).toBe(2.5);
  });
});
