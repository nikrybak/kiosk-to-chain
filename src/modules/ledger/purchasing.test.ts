import { beforeEach, describe, expect, it } from "vitest";

import { listProducts, productsForStage } from "~/modules/catalog";
import { EventService } from "~/modules/events";
import { CapacityError, InventoryService } from "~/modules/inventory";
import { logger } from "~/modules/logger";
import { kopecks, rubles } from "~/modules/money";
import {
  Database,
  memoryPath,
  SqliteCatalogRepository,
  SqliteEventsRepository,
  SqliteInventoryRepository,
  SqliteLedgerRepository,
} from "~/modules/persistence";

import {
  EmptyOperationError,
  LedgerService,
  networkScope,
  NotEnoughCashError,
  PurchaseService,
  supplierUnitCost,
  type PurchaseRequest,
} from ".";

const terms = { capacity: 40, discountPercent: 0 };

describe("PurchaseService", () => {
  let inventory: InventoryService;
  let ledger: LedgerService;
  let events: EventService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    new SqliteCatalogRepository(database).upsertAll(listProducts());
    database.run("INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1)");
    inventory = new InventoryService(new SqliteInventoryRepository(database));
    inventory.stock(1, productsForStage("kiosk"));
    ledger = new LedgerService(new SqliteLedgerRepository(database), inventory);
    ledger.openScope(networkScope, 0, rubles(1_000));
    ledger.openScope(1, 0, kopecks(0));
    events = new EventService(new SqliteEventsRepository(database));
  });

  const request = (items: PurchaseRequest["items"]): PurchaseRequest => ({
    day: 1,
    shopId: 1,
    source: "player",
    ruleId: null,
    items,
  });

  it("buys at the supplier price with the stage discount", () => {
    const service = new PurchaseService(ledger, inventory, events);
    expect(supplierUnitCost("water", { capacity: 40, discountPercent: 8 })).toBe(2_300);
    const outcome = service.purchase(request([{ productId: "water", qty: 10 }]), terms);
    expect(outcome).toMatchObject({ status: "done", partial: false });
    expect(ledger.cash()).toBe(rubles(750));
    expect(inventory.require(1, "water").qty).toBe(10);
  });

  it("rejects the whole order when cash is short and leaves everything unchanged", () => {
    const service = new PurchaseService(ledger, inventory, events);
    const tooMuch = service.purchase(request([{ productId: "chips", qty: 17 }]), terms);
    expect(tooMuch).toMatchObject({ status: "rejected", need: rubles(1_020), have: rubles(1_000) });
    expect(ledger.cash()).toBe(rubles(1_000));
    expect(inventory.require(1, "chips").qty).toBe(0);
    if (tooMuch.status === "rejected") {
      expect(tooMuch.event).toMatchObject({
        type: "purchase_rejected",
        productId: "chips",
        payload: { need: 102_000, have: 100_000, units: 17 },
      });
      expect(new NotEnoughCashError(tooMuch.need, tooMuch.have).message).toContain(
        "нужно 1 020 ₽, в кассе 1 000 ₽",
      );
    }
    const mixed = service.purchase(
      request([
        { productId: "chips", qty: 10 },
        { productId: "gum", qty: 30 },
      ]),
      terms,
    );
    expect(mixed.status === "rejected" && mixed.event.productId).toBeNull();
    expect(
      events.page({ types: ["purchase_rejected"], cursor: null, limit: 10 }).items,
    ).toHaveLength(2);
  });

  it("buys what cash allows behind the partialWhenShort flag", () => {
    const service = new PurchaseService(ledger, inventory, events, { partialWhenShort: true });
    const outcome = service.purchase(
      request([
        { productId: "chips", qty: 10 },
        { productId: "gum", qty: 30 },
        { productId: "chocolate", qty: 1 },
      ]),
      terms,
    );
    expect(outcome.status === "done" && outcome.partial).toBe(true);
    expect(outcome.status === "done" && outcome.operation.lines.map((line) => line.qty)).toEqual([
      10, 26,
    ]);
    expect(ledger.cash()).toBe(rubles(10));
    const nothing = service.purchase(request([{ productId: "newspaper", qty: 1 }]), terms);
    expect(nothing.status).toBe("rejected");
  });

  it("spends exactly all cash when the order costs that much", () => {
    const service = new PurchaseService(ledger, inventory, events);
    const outcome = service.purchase(request([{ productId: "water", qty: 40 }]), terms);
    expect(outcome.status).toBe("done");
    expect(ledger.cash()).toBe(0);
  });

  it("checks capacity across lines of the same product and validates input", () => {
    const service = new PurchaseService(ledger, inventory, events);
    expect(() =>
      service.quote(
        request([
          { productId: "gum", qty: 30 },
          { productId: "gum", qty: 11 },
        ]),
        terms,
      ),
    ).toThrow(CapacityError);
    expect(() => service.quote(request([]), terms)).toThrow(EmptyOperationError);
    expect(() => service.quote(request([{ productId: "gum", qty: 0 }]), terms)).toThrow(
      "Количество должно быть целым числом",
    );
  });
});
