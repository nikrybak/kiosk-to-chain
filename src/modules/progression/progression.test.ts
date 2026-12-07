import { beforeEach, describe, expect, it } from "vitest";

import { newShopPrice, stageRequirements } from "~/modules/config";
import { createServices, startGame, type Services } from "~/modules/game";
import { networkScope } from "~/modules/ledger";
import { logger } from "~/modules/logger";
import { negate, rubles, type Kopecks } from "~/modules/money";
import { Database, memoryPath } from "~/modules/persistence";

import {
  ExpansionNotReadyError,
  GameNotStartedError,
  NoExpansionError,
  shopName,
  ShopNotFoundError,
  stageOpenings,
} from ".";

function grow(services: Services, revenue: Kopecks, days: number): void {
  const { ledger, progression } = services;
  const state = progression.state();
  const qty = Math.ceil(revenue / rubles(110));
  ledger.post({
    type: "purchase",
    day: state.day,
    shopId: 1,
    source: "player",
    ruleId: null,
    lines: [{ productId: "chips", qty, unitPrice: rubles(1) }],
  });
  ledger.post({
    type: "sale",
    day: state.day,
    shopId: 1,
    source: "player",
    ruleId: null,
    lines: [{ productId: "chips", qty, unitPrice: rubles(110) }],
  });
  progression.save({ ...state, day: state.day + days });
}

describe("ProgressionService", () => {
  let services: Services;

  beforeEach(() => {
    logger.setSink(() => undefined);
    services = createServices(Database.open(memoryPath));
  });

  it("refuses to work before a game starts", () => {
    expect(services.progression.isStarted()).toBe(false);
    expect(() => services.progression.state()).toThrow(GameNotStartedError);
  });

  it("starts as a kiosk with one shop, stock lines, demand and starting cash", () => {
    startGame(services, 7, rubles(15_000));
    const { progression, inventory, adaptation, ledger } = services;
    expect(progression.isStarted()).toBe(true);
    expect(progression.state()).toEqual({
      seed: 7,
      day: 1,
      stage: "kiosk",
      stageSinceDay: 1,
      startingCash: rubles(15_000),
    });
    expect(progression.shops()).toHaveLength(1);
    expect(progression.shop(1).name).toBe("Ларёк");
    expect(() => progression.shop(9)).toThrow(ShopNotFoundError);
    expect(inventory.list(1)).toHaveLength(5);
    expect(adaptation.params(1)).toHaveLength(5);
    expect(ledger.cash()).toBe(rubles(15_000));
    expect(progression.terms()).toEqual({ capacity: 40, discountPercent: 0 });
  });

  it("shows conditions with progress and refuses an early expansion", () => {
    startGame(services, 7, rubles(15_000));
    const [option] = services.progression.options();
    expect(option).toMatchObject({
      kind: "stage",
      ready: false,
      price: stageRequirements.shop.price,
    });
    expect(
      option.conditions.map((condition) => [condition.id, condition.have, condition.need]),
    ).toEqual([
      ["cash", rubles(15_000), stageRequirements.shop.minCash],
      ["revenue", 0, stageRequirements.shop.minRevenue],
      ["days", 0, stageRequirements.shop.minDaysOnPreviousStage],
    ]);
    expect(option.openings[0]).toContain("Хлеб");
    expect(() => services.progression.advance()).toThrow(ExpansionNotReadyError);
    expect(() => services.progression.advance()).toThrow("Деньги магазина");
    expect(() => services.progression.openShop()).toThrow(NoExpansionError);
  });

  it("moves to a shop, pays for it and opens new products", () => {
    startGame(services, 7, rubles(100_000));
    grow(services, rubles(60_000), 5);
    const result = services.progression.advance();
    expect(result.state).toMatchObject({ stage: "shop", stageSinceDay: 6 });
    expect(result.operation).toMatchObject({
      type: "expansion",
      amount: negate(stageRequirements.shop.price),
    });
    expect(result.shop.name).toBe("Магазин");
    expect(services.inventory.list(1)).toHaveLength(10);
    expect(services.adaptation.params(1)).toHaveLength(10);
    expect(services.ledger.totals(networkScope).expansion).toBe(stageRequirements.shop.price);
    const event = services.events.page({ types: ["stage_changed"], cursor: null, limit: 1 })
      .items[0];
    expect(event.payload).toMatchObject({ from: "kiosk", to: "shop" });
    expect(services.progression.terms().capacity).toBe(150);
  });

  it("grows into a chain and opens shops up to the limit", () => {
    startGame(services, 7, rubles(1_000_000));
    grow(services, rubles(60_000), 5);
    services.progression.advance();
    grow(services, rubles(400_000), 15);
    services.progression.advance();
    expect(services.progression.state().stage).toBe("chain");
    expect(services.progression.terms().discountPercent).toBe(8);
    expect(services.progression.shop(1).name).toBe("Головной магазин");
    const opened = services.progression.openShop();
    expect(opened.shop).toMatchObject({ id: 2, name: "Магазин сети №2" });
    expect(opened.operation).toMatchObject({ shopId: 2, amount: negate(newShopPrice) });
    expect(services.inventory.list(2)).toHaveLength(10);
    expect(services.ledger.totals(2).expansion).toBe(newShopPrice);
    services.progression.openShop();
    services.progression.openShop();
    expect(services.progression.shops()).toHaveLength(4);
    const shopChoice = services.progression.options().find((option) => option.kind === "shop");
    expect(shopChoice?.ready).toBe(false);
    expect(() => services.progression.openShop()).toThrow("Свободных мест в сети");
    expect(services.progression.options().some((option) => option.kind === "stage")).toBe(false);
    expect(() => services.progression.advance()).toThrow(NoExpansionError);
    expect(services.reconciliation.run(rubles(1_000_000)).ok).toBe(true);
  });

  it("names shops and lists stage openings from config", () => {
    expect(shopName("kiosk", 1, 1)).toBe("Ларёк");
    expect(shopName("chain", 3, 1)).toBe("Магазин сети №3");
    expect(stageOpenings("shop", "chain")).toContain("Скидка поставщика 8%");
    expect(stageOpenings("shop", "chain").some((line) => line.startsWith("Новые товары"))).toBe(
      false,
    );
  });
});
