import { beforeEach, describe, expect, it } from "vitest";

import { simulationConfig, stageDefinitions } from "~/modules/config";
import { createServices, startGame, type Services } from "~/modules/game";
import { OutOfStockError } from "~/modules/inventory";
import { networkScope } from "~/modules/ledger";
import { logger } from "~/modules/logger";
import { kopecks, rubles } from "~/modules/money";
import { Database, memoryPath } from "~/modules/persistence";

import {
  chooseWish,
  InvalidDaysError,
  NoCustomersError,
  plannedCustomers,
  priceFactor,
  weekdayMultiplier,
  type Offer,
} from ".";

const offers: readonly Offer[] = [
  { productId: "water", demand: 10, basePrice: rubles(45), price: rubles(45) },
  { productId: "gum", demand: 10, basePrice: rubles(35), price: rubles(35) },
];

function newGame(seed = 5, cash = rubles(15_000), clock?: () => number): Services {
  const services = createServices(Database.open(memoryPath), clock === undefined ? {} : { clock });
  startGame(services, seed, cash);
  return services;
}

function buy(services: Services, productId: string, qty: number, shopId = 1): void {
  services.purchases.purchase(
    {
      day: services.progression.state().day,
      shopId,
      source: "player",
      ruleId: null,
      items: [{ productId, qty }],
    },
    services.progression.terms(),
  );
}

describe("customer model", () => {
  it("plans a repeatable number of customers around the stage flow", () => {
    const planned = plannedCustomers(1, 3, 1, 100);
    expect(plannedCustomers(1, 3, 1, 100)).toBe(planned);
    const low = 100 * weekdayMultiplier(3) * (1 - simulationConfig.flowNoise);
    const high = 100 * weekdayMultiplier(3) * (1 + simulationConfig.flowNoise);
    expect(planned).toBeGreaterThanOrEqual(Math.floor(low));
    expect(planned).toBeLessThanOrEqual(Math.ceil(high));
    expect(plannedCustomers(1, 3, 1, 0)).toBe(0);
    expect(plannedCustomers(1, 3, 1, 1_000_000)).toBe(simulationConfig.maxCustomersPerDay);
    expect(weekdayMultiplier(1)).toBe(simulationConfig.weekdayMultipliers[0]);
    expect(weekdayMultiplier(8)).toBe(simulationConfig.weekdayMultipliers[0]);
  });

  it("makes expensive goods less attractive within limits", () => {
    expect(priceFactor(rubles(45), rubles(45))).toBe(1);
    expect(priceFactor(rubles(45), rubles(90))).toBeCloseTo(0.354, 3);
    expect(priceFactor(rubles(45), rubles(10_000))).toBe(simulationConfig.minPriceFactor);
    expect(priceFactor(rubles(45), kopecks(100))).toBe(simulationConfig.maxPriceFactor);
  });

  it("chooses a product by weight and a quantity from the distribution", () => {
    const wish = chooseWish(1, 1, 1, 0, offers);
    expect(wish).toEqual(chooseWish(1, 1, 1, 0, offers));
    expect(["water", "gum"]).toContain(wish?.productId);
    expect([1, 2, 3]).toContain(wish?.qty);
    expect(chooseWish(1, 1, 1, 0, [])).toBeNull();
    const counts = { water: 0, gum: 0 };
    const skewed: readonly Offer[] = [{ ...offers[0], demand: 30 }, offers[1]];
    for (let index = 0; index < 500; index += 1) {
      const pick = chooseWish(2, 1, 1, index, skewed);
      if (pick !== null) {
        counts[pick.productId as keyof typeof counts] += 1;
      }
    }
    expect(counts.water).toBeGreaterThan(counts.gum * 2);
  });
});

describe("SimulationService", () => {
  let services: Services;

  beforeEach(() => {
    logger.setSink(() => undefined);
    services = newGame();
  });

  it("opens the first day with a queue of customers", () => {
    const shop = services.progression.shop(1);
    expect(shop.customersPlanned).toBeGreaterThan(0);
    expect(shop.customersServed).toBe(0);
  });

  it("serves a customer from stock or records lost demand when the shelf is empty", () => {
    const { simulation, inventory } = services;
    const empty = simulation.serveCustomer(1);
    expect(empty).toMatchObject({ sold: 0, operation: null });
    expect(empty.lost).toBe(empty.wanted);
    expect(empty.lostEvent?.type).toBe("demand_lost");
    for (const item of inventory.list(1)) {
      buy(services, item.productId, 30);
    }
    const served = simulation.serveCustomer(1);
    expect(served.sold).toBe(served.wanted);
    expect(served.operation).toMatchObject({ type: "sale", source: "simulation" });
    expect(served.lostEvent).toBeNull();
    const item = inventory.require(1, served.productId ?? "");
    expect(item.qty).toBe(30 - served.sold);
    expect(item.soldToday).toBe(served.sold);
    expect(services.progression.shop(1).customersServed).toBe(2);
  });

  it("sells partly when stock covers only part of the wish", () => {
    const { simulation, inventory } = services;
    for (const item of inventory.list(1)) {
      buy(services, item.productId, 1);
    }
    let outcome = simulation.serveCustomer(1);
    while (outcome.wanted < 2) {
      outcome = simulation.serveCustomer(1);
    }
    expect(outcome.sold).toBeLessThanOrEqual(1);
    expect(outcome.lost).toBeGreaterThan(0);
  });

  it("stops serving when the queue for the day is over", () => {
    const shop = services.progression.shop(1);
    services.progression.saveShop({ ...shop, customersServed: shop.customersPlanned });
    expect(() => services.simulation.serveCustomer(1)).toThrow(NoCustomersError);
  });

  it("serves nobody when a shop has nothing on offer", () => {
    services.database.run("DELETE FROM adaptation_params");
    const outcome = services.simulation.serveCustomer(1);
    expect(outcome).toMatchObject({ productId: null, wanted: 0, operation: null });
  });

  it("lets the player sell by hand and refuses to sell missing goods", () => {
    buy(services, "water", 5);
    const sale = services.simulation.sell(1, "water", 2);
    expect(sale.operation).toMatchObject({ source: "player", amount: rubles(90) });
    expect(services.inventory.require(1, "water")).toMatchObject({ qty: 3, soldToday: 2 });
    expect(() => services.simulation.sell(1, "gum", 1)).toThrow(OutOfStockError);
    expect(() => services.simulation.sell(1, "gum", 1)).toThrow("на складе 0 шт");
  });

  it("closes a day: serves the rest, pays rent, learns demand and opens the next day", () => {
    for (const item of services.inventory.list(1)) {
      buy(services, item.productId, 20);
    }
    const summary = services.simulation.closeDay();
    expect(summary.day).toBe(1);
    expect(summary.customers).toBeGreaterThan(0);
    expect(summary.unitsSold).toBeGreaterThan(0);
    expect(services.ledger.totals(networkScope).rent).toBe(stageDefinitions.kiosk.rentPerDay);
    expect(services.progression.state().day).toBe(2);
    expect(services.progression.shop(1).customersServed).toBe(0);
    expect(services.adaptation.params(1).every((param) => param.observations === 1)).toBe(true);
    const closed = services.events.page({ types: ["day_closed"], cursor: null, limit: 1 }).items[0];
    expect(closed.payload.revenue).toBe(summary.revenue);
    expect(summary.result).toBe(services.reports.period(networkScope, 1, 1).result);
  });

  it("counts the hand-served part of the day in the day summary", () => {
    buy(services, "water", 30);
    services.simulation.sell(1, "water", 3);
    const served = services.simulation.serveCustomer(1);
    const planned = services.progression.shop(1).customersPlanned;
    const summary = services.simulation.closeDay();
    const report = services.reports.period(networkScope, 1, 1);
    expect(summary.customers).toBe(planned);
    expect(summary.unitsSold).toBe(report.unitsSold);
    expect(summary.unitsSold).toBeGreaterThanOrEqual(3 + served.sold);
    expect(summary.sales).toBe(report.salesCount);
    expect(summary.revenue).toBe(report.revenue);
    expect(summary.operations).toBe(report.operationsCount);
  });

  it("keeps unpaid rent as debt instead of going below zero and pays it later", () => {
    const { ledger, simulation, progression } = services;
    ledger.post({
      type: "withdrawal",
      day: 1,
      shopId: 1,
      source: "player",
      ruleId: null,
      amount: rubles(14_900),
    });
    const first = simulation.closeDay();
    const unpaid = stageDefinitions.kiosk.rentPerDay - rubles(100);
    expect(ledger.cash()).toBe(0);
    expect(first.unpaid).toBe(unpaid);
    expect(progression.shop(1).rentDebt).toBe(unpaid);
    expect(
      services.events.page({ types: ["expense_unpaid"], cursor: null, limit: 5 }).items,
    ).toHaveLength(1);
    ledger.openScope(networkScope, 1, rubles(1_000));
    simulation.closeDay();
    expect(progression.shop(1).rentDebt).toBe(0);
  });

  it("generates many days with the same code, fires rules and stays reconciled", () => {
    const { automation, simulation, reconciliation, progression } = services;
    for (const item of services.inventory.list(1)) {
      automation.create(
        {
          shopId: 1,
          productId: item.productId,
          threshold: 5,
          targetMode: "fixed",
          target: 20,
          coverDays: 3,
          enabled: true,
        },
        1,
        { maxRulesPerShop: 10, capacity: 40 },
      );
    }
    const summary = simulation.generate(10);
    expect(summary).toMatchObject({ days: 10, fromDay: 1, toDay: 10 });
    expect(summary.rulesFired).toBeGreaterThan(0);
    expect(summary.sales).toBeGreaterThan(0);
    expect(summary.operations).toBeGreaterThan(summary.sales);
    expect(summary.cashAfter - summary.cashBefore).toBe(
      services.reports.period(networkScope, 1, 10).cashFlow,
    );
    expect(progression.state().day).toBe(11);
    expect(reconciliation.run(rubles(15_000)).ok).toBe(true);
    expect(() => simulation.generate(0)).toThrow(InvalidDaysError);
    expect(() => simulation.generate(91)).toThrow("от 1 до 90 дней");
    expect(() => simulation.generate(1.5)).toThrow(InvalidDaysError);
  });

  it("counts rule skips when a generated day runs out of cash", () => {
    const { automation, ledger, simulation } = services;
    automation.create(
      {
        shopId: 1,
        productId: "chips",
        threshold: 5,
        targetMode: "fixed",
        target: 40,
        coverDays: 3,
        enabled: true,
      },
      1,
      { maxRulesPerShop: 5, capacity: 40 },
    );
    ledger.post({
      type: "withdrawal",
      day: 1,
      shopId: 1,
      source: "player",
      ruleId: null,
      amount: rubles(14_990),
    });
    const summary = simulation.generate(1);
    expect(summary.rulesSkipped).toBeGreaterThan(0);
    expect(summary.rulesFired).toBe(0);
  });

  it("repeats exactly with the same seed", () => {
    const left = newGame(77);
    const right = newGame(77);
    buy(left, "water", 30);
    buy(right, "water", 30);
    left.simulation.generate(3);
    right.simulation.generate(3);
    expect(left.ledger.totals(networkScope)).toEqual(right.ledger.totals(networkScope));
  });
});
