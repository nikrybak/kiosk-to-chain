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
} from "~/modules/persistence";

import { InvalidPeriodError, ReportService } from ".";

describe("ReportService", () => {
  let ledger: LedgerService;
  let reports: ReportService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    new SqliteCatalogRepository(database).upsertAll(listProducts());
    database.run("INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1)");
    const inventory = new InventoryService(new SqliteInventoryRepository(database));
    inventory.stock(1, productsForStage("kiosk"));
    ledger = new LedgerService(new SqliteLedgerRepository(database), inventory);
    ledger.openScope(networkScope, 0, rubles(15_000));
    ledger.openScope(1, 0, kopecks(0));
    reports = new ReportService(ledger);
    const base = { shopId: 1, source: "player", ruleId: null } as const;
    ledger.post({
      ...base,
      day: 1,
      type: "purchase",
      lines: [{ productId: "water", qty: 20, unitPrice: rubles(25) }],
    });
    ledger.post({
      ...base,
      day: 1,
      type: "sale",
      lines: [{ productId: "water", qty: 4, unitPrice: rubles(45) }],
    });
    ledger.post({ ...base, day: 1, type: "rent", amount: rubles(300) });
    ledger.post({
      ...base,
      day: 2,
      type: "sale",
      lines: [{ productId: "water", qty: 10, unitPrice: rubles(45) }],
    });
    ledger.post({ ...base, day: 2, type: "rent", amount: rubles(300) });
    ledger.post({ ...base, day: 2, type: "salary", amount: rubles(50) });
    ledger.post({ ...base, day: 2, type: "withdrawal", amount: rubles(100) });
    ledger.post({ ...base, day: 2, type: "expansion", amount: rubles(200) });
  });

  it("computes the result by the shown formula and keeps purchases, expansion and owner money out", () => {
    const report = reports.period(networkScope, 2, 2);
    expect(report).toMatchObject({
      revenue: rubles(450),
      cogs: rubles(250),
      grossProfit: rubles(200),
      rent: rubles(300),
      salary: rubles(50),
      operatingExpenses: rubles(350),
      result: rubles(-150),
      purchases: 0,
      expansion: rubles(200),
      ownerTaken: rubles(100),
      salesCount: 1,
      unitsSold: 10,
      operationsCount: 5,
    });
  });

  it("matches the cash movement with the cash difference", () => {
    const report = reports.period(networkScope, 1, 2);
    expect(report.cashStart).toBe(rubles(15_000));
    expect(report.cashEnd).toBe(rubles(14_180));
    expect(report.cashFlow).toBe(rubles(-820));
    expect(report.cashFlowMatches).toBe(true);
    expect(report.result).toBe(rubles(-370));
  });

  it("reports one shop and future days with no operations", () => {
    expect(reports.period(1, 1, 1).result).toBe(rubles(-220));
    expect(reports.period(1, 3, 9).operationsCount).toBe(0);
  });

  it("splits a period into daily reports that add up to the period", () => {
    const days = reports.daily(networkScope, 1, 3);
    expect(days.map((day) => day.from)).toEqual([1, 2, 3]);
    expect(days.map((day) => day.result)).toEqual([rubles(-220), rubles(-150), 0]);
    expect(days[1].cashStart).toBe(days[0].cashEnd);
    expect(days.reduce((sum, day) => sum + day.result, 0)).toBe(
      reports.period(networkScope, 1, 3).result,
    );
    expect(() => reports.daily(networkScope, 2, 1)).toThrow(InvalidPeriodError);
  });

  it("refuses broken periods", () => {
    expect(() => reports.period(networkScope, 0, 1)).toThrow(InvalidPeriodError);
    expect(() => reports.period(networkScope, 3, 2)).toThrow("первый день не может быть позже");
    expect(() => reports.period(networkScope, 1.5, 2)).toThrow(InvalidPeriodError);
    expect(() => reports.period(networkScope, 1, Number.NaN)).toThrow(InvalidPeriodError);
  });
});
