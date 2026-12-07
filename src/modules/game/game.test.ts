import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { RuleLimitError } from "~/modules/automation";
import { gameConfig, stageDefinitions } from "~/modules/config";
import { OutOfStockError } from "~/modules/inventory";
import { networkScope, NotEnoughCashError } from "~/modules/ledger";
import { logger } from "~/modules/logger";
import { rubles } from "~/modules/money";
import { memoryPath } from "~/modules/persistence";
import { ShopNotFoundError } from "~/modules/progression";

import { closeGame, databasePath, Game, game } from ".";

const page = { cursor: null, limit: 50 } as const;
const allOperations = {
  ...page,
  shopId: null,
  types: [],
  sources: [],
  dayFrom: null,
  dayTo: null,
  search: "",
} as const;

function restockAll(target: Game): void {
  for (const { shop } of target.view().shops) {
    const items = target.suggestPurchase(shop.id);
    if (items.length > 0) {
      try {
        target.purchase({ shopId: shop.id, items });
      } catch (error) {
        if (!(error instanceof NotEnoughCashError)) {
          throw error;
        }
      }
    }
  }
}

function playUntilReady(target: Game, kind: "stage" | "shop"): void {
  for (let round = 0; round < 60; round += 1) {
    if (target.view().options.some((option) => option.kind === kind && option.ready)) {
      return;
    }
    restockAll(target);
    target.generate(3);
  }
  throw new Error(`${kind} never became ready`);
}

describe("Game facade", () => {
  let current: Game;

  beforeEach(() => {
    logger.setSink(() => undefined);
    current = Game.open(memoryPath);
  });

  afterEach(() => {
    current.close();
    logger.resetSink();
  });

  it("starts a new game on an empty database", () => {
    const view = current.view();
    expect(view.state).toMatchObject({ day: gameConfig.firstDay, stage: "kiosk" });
    expect(view.network.cash).toBe(gameConfig.startingCash);
    expect(view.stage).toBe(stageDefinitions.kiosk);
    expect(view.shops).toHaveLength(1);
    expect(view.shops[0]?.stock).toHaveLength(5);
    expect(view.shops[0]?.queue).toBeGreaterThan(0);
    expect(view.today.revenue).toBe(0);
    expect(view.options[0]?.ready).toBe(false);
  });

  it("buys, serves and sells with exact money and stock changes", () => {
    const done = current.purchase({ shopId: 1, items: [{ productId: "water", qty: 10 }] });
    expect(done.operation.cashAfter).toBe(gameConfig.startingCash - rubles(250));
    expect(done.operation.lines[0]).toMatchObject({ stockBefore: 0, stockAfter: 10 });
    const sale = current.sell(1, "water", 2);
    expect(sale.operation.cashAfter - sale.operation.cashBefore).toBe(rubles(90));
    expect(sale.operation.lines[0]).toMatchObject({ stockBefore: 10, stockAfter: 8 });
    expect(() => current.sell(1, "gum", 1)).toThrow(OutOfStockError);
    const served = current.serveCustomer(1);
    expect(served.shopId).toBe(1);
    expect(current.view().shops[0]?.queue).toBe(current.view().shops[0].shop.customersPlanned - 1);
  });

  it("rejects an unaffordable purchase, keeps everything and logs why", () => {
    const before = current.view();
    const everything = before.shops[0].stock.map((item) => ({
      productId: item.productId,
      qty: before.stage.capacityPerProduct,
    }));
    expect(() => current.purchase({ shopId: 1, items: everything })).toThrow(
      "Не хватает денег: нужно 6 600 ₽, в кассе 5 000 ₽",
    );
    expect(current.view().network).toEqual(before.network);
    expect(current.view().shops[0]?.stock).toEqual(before.shops[0]?.stock);
    const feed = current.feed({ ...page, types: ["purchase_rejected"] });
    expect(feed.items[0]).toMatchObject({ tone: "loss", title: "Заказ отклонён" });
    expect(() => current.purchase({ shopId: 9, items: [] })).toThrow(ShopNotFoundError);
  });

  it("moves days, generates many operations and reconciles them", () => {
    current.purchase({ shopId: 1, items: current.suggestPurchase(1) });
    expect(current.suggestPurchase(1)).toEqual([]);
    const day = current.nextDay();
    expect(day.day).toBe(1);
    expect(current.view().state.day).toBe(2);
    const generated = current.generate(5);
    expect(generated).toMatchObject({ days: 5, fromDay: 2, toDay: 6 });
    const operations = current.operations(allOperations);
    expect(operations.items.length).toBeGreaterThan(10);
    const first = operations.items[0];
    expect(current.operation(first.id)).toEqual(first);
    expect(
      current.products({ ...page, shopId: 1, search: "вод", filter: "all", lowThreshold: 5 }).items,
    ).toHaveLength(1);
    expect(current.report(networkScope, 1, 6).cashFlowMatches).toBe(true);
    expect(current.reconcile().ok).toBe(true);
  });

  it("keeps the owner's money apart from the period result", () => {
    current.purchase({ shopId: 1, items: current.suggestPurchase(1) });
    current.generate(2);
    const day = current.view().state.day;
    const before = current.report(networkScope, 1, day);
    const withdrawal = current.withdraw(rubles(1_000));
    expect(withdrawal.type).toBe("withdrawal");
    const after = current.report(networkScope, 1, day);
    expect(after.ownerTaken - before.ownerTaken).toBe(rubles(1_000));
    expect(after.result).toBe(before.result);
    expect(current.view().network.cash).toBe(before.cashEnd - rubles(1_000));
  });

  it("changes prices with an event and manages rules within stage limits", () => {
    const item = current.setPrice({ shopId: 1, productId: "water", price: rubles(60) });
    expect(item.price).toBe(rubles(60));
    expect(current.feed({ ...page, types: ["price_changed"] }).items[0]?.text).toBe(
      "Вода 0,5 л: было 45 ₽, стало 60 ₽",
    );
    const rule = current.createRule({
      shopId: 1,
      productId: "water",
      threshold: 5,
      targetMode: "fixed",
      target: 20,
      coverDays: 3,
      enabled: true,
    });
    expect(current.rules(1)).toEqual([rule]);
    expect(() => current.createRule({ ...rule, productId: "gum" })).toThrow(RuleLimitError);
    expect(() => current.createRule({ ...rule, shopId: 5 })).toThrow(ShopNotFoundError);
    expect(current.updateRule(rule.id, { target: 30 }).target).toBe(30);
    current.removeRule(rule.id);
    expect(current.rules(null)).toEqual([]);
  });

  it("shows how adaptation changes forecast rules and resets to the base", () => {
    current.purchase({ shopId: 1, items: current.suggestPurchase(1) });
    current.createRule({
      shopId: 1,
      productId: "newspaper",
      threshold: 5,
      targetMode: "forecast",
      target: 20,
      coverDays: 5,
      enabled: true,
    });
    current.generate(10);
    const adapted = current.adaptation(1);
    expect(adapted.demand).toHaveLength(5);
    expect(adapted.demand.some((entry) => entry.param.demand !== entry.param.base)).toBe(true);
    expect(adapted.demand[0]?.recent.length).toBeGreaterThan(0);
    expect(adapted.forecastRules[0]).toMatchObject({ base: 5, baseTarget: 25 });
    expect(adapted.lastReset).toBeNull();
    expect(current.resetAdaptation()).toBe(5);
    const reset = current.adaptation(1);
    expect(reset.demand.every((entry) => entry.param.demand === entry.param.base)).toBe(true);
    expect(reset.forecastRules[0]?.target).toBe(25);
    expect(reset.lastReset?.kind).toBe("reset");
    expect(current.feed({ ...page, types: ["adaptation_reset"] }).items).toHaveLength(1);
    expect(() => current.adaptation(4)).toThrow(ShopNotFoundError);
  });

  it("grows from a kiosk to a chain and starts over on request", () => {
    playUntilReady(current, "stage");
    expect(current.advance().state.stage).toBe("shop");
    playUntilReady(current, "stage");
    expect(current.advance().state.stage).toBe("chain");
    playUntilReady(current, "shop");
    const opened = current.openShop();
    expect(opened.shop.id).toBe(2);
    expect(current.view().shops).toHaveLength(2);
    expect(current.reconcile().ok).toBe(true);
    const fresh = current.newGame(7);
    expect(fresh.state).toMatchObject({ seed: 7, day: 1, stage: "kiosk" });
    expect(fresh.shops).toHaveLength(1);
    expect(fresh.network.operationsCount).toBe(0);
    expect(current.newGame().state.seed).toBe(gameConfig.defaultSeed);
  });
});

describe("game instance", () => {
  const variable = gameConfig.databasePathVariable;
  let folder: string;

  beforeEach(() => {
    logger.setSink(() => undefined);
    folder = mkdtempSync(join(tmpdir(), "kiosk-game-"));
  });

  afterEach(() => {
    closeGame();
    Reflect.deleteProperty(process.env, variable);
    rmSync(folder, { recursive: true, force: true });
    logger.resetSink();
  });

  it("opens one shared game from the configured path and keeps progress", () => {
    expect(databasePath()).toBe(gameConfig.databasePath);
    process.env[variable] = join(folder, "game.sqlite");
    const first = game();
    expect(game()).toBe(first);
    first.nextDay();
    closeGame();
    closeGame();
    expect(game().view().state.day).toBe(2);
  });
});
