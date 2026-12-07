import { beforeEach, describe, expect, it } from "vitest";

import { listProducts, productsForStage } from "~/modules/catalog";
import { InventoryService } from "~/modules/inventory";
import { LedgerService, networkScope } from "~/modules/ledger";
import { logger } from "~/modules/logger";
import { kopecks, rubles } from "~/modules/money";
import {
  Database,
  memoryPath,
  SqliteCatalogRepository,
  SqliteInventoryRepository,
  SqliteLedgerRepository,
  SqliteReconciliationRepository,
} from "~/modules/persistence";

import { reconciliationLabels, ReconciliationService } from ".";

const startingCash = rubles(15_000);

describe("ReconciliationService", () => {
  let database: Database;
  let service: ReconciliationService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    database = Database.open(memoryPath);
    new SqliteCatalogRepository(database).upsertAll(listProducts());
    database.run(
      "INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1), (2, 'Точка', 2)",
    );
    const inventory = new InventoryService(new SqliteInventoryRepository(database));
    inventory.stock(1, productsForStage("kiosk"));
    inventory.stock(2, productsForStage("kiosk"));
    const ledger = new LedgerService(new SqliteLedgerRepository(database), inventory);
    ledger.openScope(networkScope, 0, startingCash);
    ledger.openScope(1, 0, kopecks(0));
    const base = { source: "player", ruleId: null } as const;
    ledger.post({
      ...base,
      shopId: 1,
      day: 1,
      type: "purchase",
      lines: [{ productId: "water", qty: 20, unitPrice: rubles(25) }],
    });
    ledger.post({
      ...base,
      shopId: 1,
      day: 1,
      type: "sale",
      lines: [{ productId: "water", qty: 5, unitPrice: rubles(45) }],
    });
    ledger.post({ ...base, shopId: 1, day: 1, type: "rent", amount: rubles(300) });
    ledger.openScope(2, 2, kopecks(0));
    ledger.post({
      ...base,
      shopId: 2,
      day: 2,
      type: "purchase",
      lines: [{ productId: "gum", qty: 10, unitPrice: rubles(15) }],
    });
    ledger.post({
      ...base,
      shopId: 2,
      day: 3,
      type: "sale",
      lines: [{ productId: "gum", qty: 2, unitPrice: rubles(35) }],
    });
    ledger.post({ ...base, shopId: 1, day: 3, type: "withdrawal", amount: rubles(500) });
    service = new ReconciliationService(new SqliteReconciliationRepository(database));
  });

  it("finds no differences in an honest journal", () => {
    const report = service.run(startingCash);
    expect(report.ok).toBe(true);
    expect(report.mismatches).toEqual([]);
    expect(report).toMatchObject({ operations: 6, lines: 4 });
    expect(report.days).toBeGreaterThanOrEqual(6);
    const cash = report.rows.find(
      (row) => row.metric === "Деньги магазина" && row.scope === networkScope,
    );
    expect(cash).toMatchObject({
      byTotals: 1_384_500,
      byRecords: 1_384_500,
      difference: 0,
      unit: "money",
    });
    expect(report.rows.find((row) => row.metric === "Забрано себе")?.byRecords).toBe(50_000);
  });

  it("catches a changed total", () => {
    database.run("UPDATE totals SET cash = cash + 100 WHERE scope = 0");
    const report = service.run(startingCash);
    expect(report.ok).toBe(false);
    expect(report.mismatches).toContainEqual(
      expect.objectContaining({ metric: "Деньги магазина", scope: 0, difference: 100 }),
    );
  });

  it("catches changed stock, a broken stock chain and a broken cash chain", () => {
    database.run(
      "UPDATE shop_products SET qty = qty + 1 WHERE shop_id = 1 AND product_id = 'water'",
    );
    database.run("UPDATE operation_lines SET stock_before = 3, stock_after = 23 WHERE id = 1");
    database.run(
      "UPDATE operations SET cash_before = cash_before + 1, cash_after = cash_after + 1 WHERE id = 2",
    );
    const metrics = service.run(startingCash).mismatches.map((row) => row.metric);
    expect(metrics).toEqual(
      expect.arrayContaining([
        reconciliationLabels.stock,
        reconciliationLabels.stockChain,
        reconciliationLabels.cashChain,
      ]),
    );
  });

  it("catches a broken daily snapshot, a missing one and journal rows without totals", () => {
    database.run("UPDATE daily_totals SET revenue = revenue + 1 WHERE scope = 1 AND day = 1");
    database.run("DELETE FROM daily_totals WHERE scope = 2 AND day = 3");
    database.run("DELETE FROM totals WHERE scope = 2");
    database.run("DELETE FROM shop_products WHERE shop_id = 2 AND product_id = 'gum'");
    const metrics = service.run(startingCash).mismatches.map((row) => row.metric);
    expect(metrics).toEqual(
      expect.arrayContaining([
        reconciliationLabels.days,
        reconciliationLabels.missingDays,
        reconciliationLabels.missingScopes,
        reconciliationLabels.orphanStock,
      ]),
    );
  });

  it("uses the opening state for scopes and days before the first operation", () => {
    database.run("INSERT INTO shops (id, name, opened_day) VALUES (3, 'Пустая', 3)");
    database.run("INSERT INTO totals SELECT 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0");
    database.run("INSERT INTO daily_totals SELECT 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0");
    expect(service.run(startingCash).ok).toBe(true);
  });
});
