import { beforeEach, describe, expect, it } from "vitest";

import { listProducts, productsForStage } from "~/modules/catalog";
import { InventoryService, OutOfStockError } from "~/modules/inventory";
import { logger } from "~/modules/logger";
import { kopecks, rubles } from "~/modules/money";
import {
  Database,
  memoryPath,
  SqliteCatalogRepository,
  SqliteInventoryRepository,
  SqliteLedgerRepository,
} from "~/modules/persistence";

import {
  applyOperation,
  EmptyOperationError,
  emptyTotals,
  InvalidAmountError,
  LedgerService,
  networkScope,
  NotEnoughCashError,
  OperationNotFoundError,
  startingTotals,
  subtractTotals,
  TooManyLinesError,
  type OperationQuery,
} from ".";

const query: OperationQuery = {
  shopId: null,
  types: [],
  sources: [],
  dayFrom: null,
  dayTo: null,
  search: "",
  cursor: null,
  limit: 50,
};

describe("LedgerService", () => {
  let database: Database;
  let inventory: InventoryService;
  let ledger: LedgerService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    database = Database.open(memoryPath);
    new SqliteCatalogRepository(database).upsertAll(listProducts());
    database.run(
      "INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1), (2, 'Точка 2', 1)",
    );
    inventory = new InventoryService(new SqliteInventoryRepository(database));
    inventory.stock(1, productsForStage("kiosk"));
    inventory.stock(2, productsForStage("kiosk"));
    ledger = new LedgerService(new SqliteLedgerRepository(database), inventory);
    ledger.openScope(networkScope, 0, rubles(15_000));
    ledger.openScope(1, 0, kopecks(0));
    ledger.openScope(2, 0, kopecks(0));
  });

  const buyWater = (qty: number, day = 1) =>
    ledger.post({
      type: "purchase",
      day,
      shopId: 1,
      source: "player",
      ruleId: null,
      lines: [{ productId: "water", qty, unitPrice: rubles(25) }],
    });

  const sellWater = (qty: number, day = 1) =>
    ledger.post({
      type: "sale",
      day,
      shopId: 1,
      source: "player",
      ruleId: null,
      lines: [{ productId: "water", qty, unitPrice: rubles(45) }],
    });

  it("purchase raises stock and lowers cash by exactly its cost", () => {
    const operation = buyWater(20);
    expect(operation).toMatchObject({
      id: 1,
      type: "purchase",
      amount: -50_000,
      cashBefore: 1_500_000,
      cashAfter: 1_450_000,
      units: 20,
      cost: 0,
    });
    expect(operation.lines).toEqual([
      {
        productId: "water",
        qty: 20,
        unitPrice: 2_500,
        unitCost: 2_500,
        stockBefore: 0,
        stockAfter: 20,
      },
    ]);
    expect(inventory.require(1, "water")).toMatchObject({ qty: 20, avgCost: 2_500 });
    expect(ledger.cash()).toBe(1_450_000);
    expect(ledger.totals(1)).toMatchObject({
      purchases: 50_000,
      cash: -50_000,
      unitsPurchased: 20,
    });
  });

  it("sale lowers stock and raises cash by exactly its revenue with cost of goods", () => {
    buyWater(10);
    const operation = sellWater(3);
    expect(operation).toMatchObject({ amount: 13_500, cost: 7_500, cashAfter: 1_488_500 });
    expect(operation.lines[0]).toMatchObject({ stockBefore: 10, stockAfter: 7, unitCost: 2_500 });
    expect(inventory.require(1, "water").qty).toBe(7);
    expect(ledger.totals(networkScope)).toMatchObject({
      revenue: 13_500,
      cogs: 7_500,
      salesCount: 1,
      unitsSold: 3,
      operationsCount: 2,
    });
  });

  it("refuses to sell what is not there and changes nothing", () => {
    buyWater(2);
    expect(() => sellWater(3)).toThrow(OutOfStockError);
    expect(inventory.require(1, "water").qty).toBe(2);
    expect(ledger.totals(networkScope).operationsCount).toBe(1);
  });

  it("refuses a purchase above cash and explains the shortfall", () => {
    expect(() => buyWater(601)).toThrow(NotEnoughCashError);
    expect(() => buyWater(601)).toThrow("нужно 15 025 ₽, в кассе 15 000 ₽");
    expect(inventory.require(1, "water").qty).toBe(0);
    expect(ledger.cash()).toBe(1_500_000);
  });

  it("keeps several lines of one product consistent", () => {
    const operation = ledger.post({
      type: "purchase",
      day: 1,
      shopId: 1,
      source: "player",
      ruleId: null,
      lines: [
        { productId: "water", qty: 2, unitPrice: rubles(25) },
        { productId: "water", qty: 2, unitPrice: rubles(27) },
        { productId: "gum", qty: 1, unitPrice: rubles(15) },
      ],
    });
    expect(operation.lines.map((line) => [line.stockBefore, line.stockAfter])).toEqual([
      [0, 2],
      [2, 4],
      [0, 1],
    ]);
    expect(inventory.require(1, "water")).toMatchObject({ qty: 4, avgCost: 2_600 });
  });

  it("validates goods and money operations", () => {
    const base = { day: 1, shopId: 1, source: "player", ruleId: null } as const;
    expect(() => ledger.post({ ...base, type: "sale", lines: [] })).toThrow(EmptyOperationError);
    const many = Array.from({ length: 21 }, () => ({
      productId: "gum",
      qty: 1,
      unitPrice: rubles(1),
    }));
    expect(() => ledger.post({ ...base, type: "purchase", lines: many })).toThrow(
      TooManyLinesError,
    );
    expect(() => ledger.post({ ...base, type: "rent", amount: kopecks(0) })).toThrow(
      InvalidAmountError,
    );
    expect(() => ledger.post({ ...base, type: "rent", amount: kopecks(1.5) })).toThrow();
  });

  it("books expenses, expansion and withdrawals into their own totals", () => {
    const base = { day: 2, shopId: 1, source: "system", ruleId: null } as const;
    ledger.post({ ...base, type: "rent", amount: rubles(300) });
    ledger.post({ ...base, type: "salary", amount: rubles(1_500) });
    ledger.post({ ...base, source: "player", type: "expansion", amount: rubles(2_000) });
    ledger.post({ ...base, source: "player", type: "withdrawal", amount: rubles(1_000) });
    expect(ledger.totals(networkScope)).toMatchObject({
      cash: rubles(10_200),
      rent: rubles(300),
      salary: rubles(1_500),
      expansion: rubles(2_000),
      ownerTaken: rubles(1_000),
    });
    expect(() => ledger.post({ ...base, type: "withdrawal", amount: rubles(10_201) })).toThrow(
      NotEnoughCashError,
    );
  });

  it("snapshots cumulative totals per day for O(1) period reports", () => {
    buyWater(10, 1);
    sellWater(2, 1);
    sellWater(3, 3);
    expect(ledger.totalsAt(1, 0)).toEqual(emptyTotals);
    expect(ledger.totalsAt(networkScope, 0)).toEqual(startingTotals(rubles(15_000)));
    expect(ledger.totalsAt(1, 2).unitsSold).toBe(2);
    expect(ledger.totalsAt(1, 9).unitsSold).toBe(5);
    expect(ledger.totalsAt(7, 9)).toEqual(emptyTotals);
    const period = subtractTotals(ledger.totalsAt(1, 3), ledger.totalsAt(1, 2));
    expect(period).toMatchObject({ revenue: 13_500, unitsSold: 3, salesCount: 1, purchases: 0 });
    expect(ledger.totals(9)).toEqual(emptyTotals);
    database.run("DELETE FROM totals WHERE scope = 0");
    expect(ledger.cash()).toBe(0);
  });

  it("finds operations and pages them newest first with filters", () => {
    buyWater(10, 1);
    sellWater(1, 1);
    sellWater(1, 2);
    ledger.post({
      type: "rent",
      day: 2,
      shopId: 2,
      source: "system",
      ruleId: null,
      amount: rubles(300),
    });
    expect(ledger.require(2).lines).toHaveLength(1);
    expect(ledger.require(4).lines).toHaveLength(0);
    expect(() => ledger.require(99)).toThrow(OperationNotFoundError);
    const first = ledger.page({ ...query, limit: 3 });
    expect(first.items.map((operation) => operation.id)).toEqual([4, 3, 2]);
    expect(first.items[1]?.lines).toHaveLength(1);
    expect(
      ledger.page({ ...query, cursor: first.nextCursor }).items.map((item) => item.id),
    ).toEqual([1]);
    expect(ledger.page({ ...query, types: ["sale"] }).items).toHaveLength(2);
    expect(ledger.page({ ...query, sources: ["system"] }).items).toHaveLength(1);
    expect(ledger.page({ ...query, shopId: 2 }).items).toHaveLength(1);
    expect(ledger.page({ ...query, dayFrom: 2, dayTo: 2 }).items).toHaveLength(2);
    expect(ledger.page({ ...query, search: "вода" }).items).toHaveLength(3);
    expect(ledger.page({ ...query, search: "сыр" }).items).toHaveLength(0);
  });

  it("folds operations into totals without touching unrelated fields", () => {
    const base = {
      day: 1,
      shopId: 1,
      source: "player",
      ruleId: null,
      cost: kopecks(0),
      units: 0,
      cashBefore: kopecks(0),
      cashAfter: kopecks(0),
      lines: [],
    } as const;
    const totals = applyOperation(emptyTotals, {
      ...base,
      type: "withdrawal",
      amount: kopecks(-500),
    });
    expect(totals).toMatchObject({ cash: -500, ownerTaken: 500, revenue: 0, operationsCount: 1 });
  });
});
