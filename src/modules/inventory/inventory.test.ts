import { beforeEach, describe, expect, it } from "vitest";

import { listProducts, productsForStage } from "~/modules/catalog";
import { logger } from "~/modules/logger";
import { kopecks, rubles } from "~/modules/money";
import {
  Database,
  memoryPath,
  SqliteCatalogRepository,
  SqliteInventoryRepository,
} from "~/modules/persistence";

import {
  assertFits,
  CapacityError,
  freeSpace,
  InvalidPriceError,
  InvalidQuantityError,
  InventoryService,
  issue,
  NotStockedError,
  OutOfStockError,
  receive,
  stockValue,
  type StockItem,
} from ".";

const empty: StockItem = {
  shopId: 1,
  productId: "water",
  price: rubles(45),
  qty: 0,
  avgCost: kopecks(0),
  soldToday: 0,
  lostToday: 0,
};

describe("stock rules", () => {
  it("receives goods with a weighted average cost rounded to a kopeck", () => {
    const first = receive(empty, 10, rubles(25));
    expect(first).toMatchObject({ qty: 10, avgCost: 2_500 });
    const second = receive(first, 5, kopecks(2_801));
    expect(second).toMatchObject({ qty: 15, avgCost: 2_600 });
    expect(stockValue(second)).toBe(39_000);
  });

  it("issues goods and never goes below zero", () => {
    const stocked = receive(empty, 3, rubles(25));
    expect(issue(stocked, 2)).toMatchObject({ qty: 1, avgCost: 2_500 });
    expect(issue(stocked, 3)).toMatchObject({ qty: 0, avgCost: 0 });
    expect(() => issue(stocked, 4)).toThrow(OutOfStockError);
    expect(() => issue(stocked, 4)).toThrow(
      'Нельзя продать 4 шт "Вода 0,5 л": на складе только 3 шт',
    );
    expect(() => issue(empty, 1)).toThrow("на складе 0 шт. Сначала примите поставку");
  });

  it("accepts only positive whole quantities", () => {
    expect(() => receive(empty, 0, rubles(1))).toThrow(InvalidQuantityError);
    expect(() => issue(empty, 1.5)).toThrow(InvalidQuantityError);
  });

  it("checks warehouse capacity", () => {
    const stocked = receive(empty, 35, rubles(25));
    expect(freeSpace(stocked, 40)).toBe(5);
    expect(freeSpace(stocked, 30)).toBe(0);
    const fits = (qty: number) => () => {
      assertFits(stocked, qty, 40);
    };
    expect(fits(5)).not.toThrow();
    expect(fits(6)).toThrow(CapacityError);
    expect(fits(6)).toThrow("вмещает 40 шт, свободно 5 шт");
  });
});

describe("InventoryService", () => {
  let database: Database;
  let service: InventoryService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    database = Database.open(memoryPath);
    new SqliteCatalogRepository(database).upsertAll(listProducts());
    database.run(
      "INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1), (2, 'Точка 2', 1)",
    );
    service = new InventoryService(new SqliteInventoryRepository(database));
    service.stock(1, productsForStage("kiosk"));
  });

  it("stocks stage products once with base prices", () => {
    service.stock(1, productsForStage("shop"));
    const items = service.list(1);
    expect(items).toHaveLength(10);
    expect(items[0]).toMatchObject({ productId: "water", price: 4_500, qty: 0 });
    expect(service.find(2, "water")).toBeUndefined();
  });

  it("requires a stocked product", () => {
    expect(service.require(1, "gum").productId).toBe("gum");
    expect(() => service.require(1, "cheese")).toThrow(NotStockedError);
    expect(() => service.require(1, "cheese")).toThrow('"Сыр 200 г" ещё не продаётся в этой точке');
  });

  it("changes price within limits", () => {
    expect(service.setPrice(1, "water", rubles(50)).price).toBe(5_000);
    expect(service.require(1, "water").price).toBe(5_000);
    expect(() => service.setPrice(1, "water", kopecks(50))).toThrow(InvalidPriceError);
    expect(() => service.setPrice(1, "water", rubles(100_001))).toThrow(
      "Цена должна быть от 1 ₽ до 100 000 ₽",
    );
  });

  it("counts daily demand and resets it", () => {
    const item = service.require(1, "water");
    service.save(receive(item, 4, rubles(25)));
    service.countDemand(service.require(1, "water"), 2, 1);
    expect(service.require(1, "water")).toMatchObject({ qty: 4, soldToday: 2, lostToday: 1 });
    service.resetDay(1);
    expect(service.require(1, "water")).toMatchObject({ soldToday: 0, lostToday: 0 });
  });

  it("pages, searches and filters stock with a keyset cursor", () => {
    service.stock(2, productsForStage("kiosk"));
    service.save(receive(service.require(1, "gum"), 3, rubles(15)));
    service.save(receive(service.require(1, "water"), 30, rubles(25)));
    const base = {
      shopId: null,
      search: "",
      filter: "all" as const,
      lowThreshold: 5,
      cursor: null,
    };
    const first = service.page({ ...base, limit: 4 });
    expect(first.items.map((item) => item.productId)).toEqual([
      "water",
      "gum",
      "chocolate",
      "chips",
    ]);
    expect(first.nextCursor).toBe("1.4");
    const second = service.page({ ...base, limit: 4, cursor: first.nextCursor });
    expect(second.items.map((item) => [item.shopId, item.productId])).toEqual([
      [1, "newspaper"],
      [2, "water"],
      [2, "gum"],
      [2, "chocolate"],
    ]);
    expect(service.page({ ...base, limit: 20, search: "ВОД" }).items).toHaveLength(2);
    expect(service.page({ ...base, limit: 20, shopId: 1, filter: "out" }).items).toHaveLength(3);
    expect(service.page({ ...base, limit: 20, shopId: 1, filter: "low" }).items).toHaveLength(4);
    expect(service.page({ ...base, limit: 20, search: "%" }).items).toHaveLength(0);
  });
});
