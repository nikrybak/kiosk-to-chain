import { beforeEach, describe, expect, it } from "vitest";

import { createServices, startGame, type Services } from "~/modules/game";
import { logger } from "~/modules/logger";
import { negate, rubles } from "~/modules/money";
import { Database, memoryPath } from "~/modules/persistence";

import {
  forecastTarget,
  InvalidRuleError,
  RuleLimitError,
  RuleNotFoundError,
  type RuleInput,
} from ".";

const limits = { maxRulesPerShop: 2, capacity: 40 };
const terms = { capacity: 40, discountPercent: 0 };

const waterRule: RuleInput = {
  shopId: 1,
  productId: "water",
  threshold: 5,
  targetMode: "fixed",
  target: 20,
  coverDays: 3,
  enabled: true,
};

describe("AutomationService", () => {
  let services: Services;

  beforeEach(() => {
    logger.setSink(() => undefined);
    services = createServices(Database.open(memoryPath));
    startGame(services, 11, rubles(15_000));
  });

  const stock = (productId: string) => services.inventory.require(1, productId).qty;

  it("creates, lists, updates and removes rules within the stage limit", () => {
    const { automation } = services;
    const rule = automation.create(waterRule, 1, limits);
    expect(rule).toMatchObject({ id: 1, createdDay: 1, firedCount: 0, lastSkipReason: null });
    automation.create({ ...waterRule, productId: "gum" }, 1, limits);
    expect(() => automation.create({ ...waterRule, productId: "chips" }, 1, limits)).toThrow(
      RuleLimitError,
    );
    expect(automation.update(1, { enabled: false, target: 30 }, limits)).toMatchObject({
      enabled: false,
      target: 30,
    });
    expect(automation.list(1)).toHaveLength(2);
    expect(automation.list(null)).toHaveLength(2);
    automation.remove(2);
    expect(automation.list(1)).toHaveLength(1);
    expect(() => automation.require(2)).toThrow(RuleNotFoundError);
    expect(() => {
      automation.remove(2);
    }).toThrow("Правило №2 не найдено");
  });

  it("validates thresholds, targets, capacity and cover days", () => {
    const { automation } = services;
    const bad = (input: Partial<RuleInput>) => () =>
      automation.create({ ...waterRule, ...input }, 1, limits);
    expect(bad({ threshold: -1 })).toThrow(InvalidRuleError);
    expect(bad({ threshold: 0 })).toThrow("остаток ниже порога");
    expect(bad({ threshold: 1.5 })).toThrow("Порог");
    expect(bad({ target: 5 })).toThrow("больше порога");
    expect(bad({ target: 2.5 })).toThrow("больше порога");
    expect(bad({ target: 41 })).toThrow("не может быть больше склада: 40 шт");
    expect(bad({ targetMode: "forecast", coverDays: 0 })).toThrow("Запас по прогнозу");
    expect(bad({ targetMode: "forecast", coverDays: 31 })).toThrow("Запас по прогнозу");
    expect(bad({ targetMode: "forecast", coverDays: 1.5 })).toThrow("Запас по прогнозу");
    expect(bad({ productId: "cheese" })).toThrow("ещё не продаётся");
    expect(bad({ targetMode: "forecast", coverDays: 2, target: 1 })).not.toThrow();
  });

  it("orders up to the target when stock falls below the threshold and reports what changed", () => {
    const { automation, events } = services;
    automation.create(waterRule, 1, limits);
    const [check] = automation.check(1, "water", 1, terms);
    expect(check.status).toBe("fired");
    if (check.status === "fired") {
      expect(check.operation).toMatchObject({
        source: "automation",
        ruleId: 1,
        amount: negate(rubles(500)),
      });
      expect(check.event.payload).toMatchObject({
        qty: 20,
        stockBefore: 0,
        stockAfter: 20,
        amount: rubles(500),
      });
      expect(check.rule.firedCount).toBe(1);
    }
    expect(stock("water")).toBe(20);
    expect(automation.check(1, "water", 1, terms)).toEqual([]);
    expect(events.page({ types: ["rule_fired"], cursor: null, limit: 5 }).items).toHaveLength(1);
  });

  it("logs the bought quantity when cash covers only part of the order", () => {
    const partial = createServices(Database.open(memoryPath), {
      purchasing: { partialWhenShort: true },
    });
    startGame(partial, 11, rubles(15_000));
    partial.automation.create({ ...waterRule, productId: "chips", target: 40 }, 1, limits);
    partial.ledger.post({
      type: "withdrawal",
      day: 1,
      shopId: 1,
      source: "player",
      ruleId: null,
      amount: rubles(14_000),
    });
    const [check] = partial.automation.check(1, "chips", 1, terms);
    const bought = partial.inventory.require(1, "chips").qty;
    expect(bought).toBeGreaterThan(0);
    expect(bought).toBeLessThan(40);
    expect(check.event?.payload).toMatchObject({
      qty: bought,
      planned: 40,
      stockBefore: 0,
      stockAfter: bought,
    });
  });

  it("skips without cash, retries later and logs a skip once per day and reason", () => {
    const { automation, events, ledger } = services;
    automation.create({ ...waterRule, productId: "chips", target: 40 }, 1, limits);
    ledger.post({
      type: "withdrawal",
      day: 1,
      shopId: 1,
      source: "player",
      ruleId: null,
      amount: rubles(14_000),
    });
    const [first] = automation.check(1, "chips", 1, terms);
    expect(first).toMatchObject({ status: "skipped", reason: "no_cash" });
    expect(first.event?.payload).toMatchObject({ need: rubles(2_400), have: rubles(1_000) });
    const [second] = automation.check(1, "chips", 1, terms);
    expect(second.event).toBeNull();
    expect(second.rule.skippedCount).toBe(2);
    const [nextDay] = automation.check(1, "chips", 2, terms);
    expect(nextDay.event).not.toBeNull();
    expect(stock("chips")).toBe(0);
    expect(events.page({ types: ["rule_skipped"], cursor: null, limit: 5 }).items).toHaveLength(2);
    expect(
      events.page({ types: ["purchase_rejected"], cursor: null, limit: 5 }).items,
    ).toHaveLength(0);
  });

  it("uses the demand forecast and explains stock_ok and capacity skips", () => {
    const { automation, adaptation } = services;
    expect(forecastTarget(6.2, 3)).toBe(19);
    expect(forecastTarget(0, 3)).toBe(1);
    const rule = automation.create(
      { ...waterRule, productId: "newspaper", targetMode: "forecast", coverDays: 2, threshold: 30 },
      1,
      limits,
    );
    expect(automation.target(rule)).toBe(10);
    const [fired] = automation.check(1, "newspaper", 1, terms);
    expect(fired.status === "fired" && fired.operation.lines[0]?.qty).toBe(10);
    const [ok] = automation.check(1, "newspaper", 1, terms);
    expect(ok).toMatchObject({ status: "skipped", reason: "stock_ok" });
    for (let day = 1; day <= 12; day += 1) {
      adaptation.observe(1, "newspaper", 40, day);
    }
    expect(automation.target(rule)).toBeGreaterThan(40);
    const [capacity] = automation.check(1, "newspaper", 2, { capacity: 10, discountPercent: 0 });
    expect(capacity).toMatchObject({ status: "skipped", reason: "capacity" });
  });

  it("checks every enabled rule of a shop at the start of a day", () => {
    const { automation } = services;
    automation.create(waterRule, 1, limits);
    automation.create({ ...waterRule, productId: "gum", enabled: false }, 1, limits);
    const checks = automation.checkShop(1, 1, terms);
    expect(checks.map((check) => check.rule.productId)).toEqual(["water"]);
    expect(stock("gum")).toBe(0);
  });
});
