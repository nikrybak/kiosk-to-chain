import { describe, expect, it } from "vitest";

import {
  accountingConfig,
  adaptationConfig,
  automationConfig,
  gameConfig,
  newShopPrice,
  newShopReserve,
  productDefinitions,
  simulationConfig,
  stageDefinitions,
  stageIds,
  stageRequirements,
  uiConfig,
} from ".";

describe("config", () => {
  it("names the game and starts with money", () => {
    expect(gameConfig.title).toBe("От ларька до торговой сети");
    expect(gameConfig.startingCash).toBe(500_000);
  });

  it("keeps product ids unique and sells above supplier price", () => {
    const ids = new Set(productDefinitions.map((product) => product.id));
    expect(ids.size).toBe(productDefinitions.length);
    for (const product of productDefinitions) {
      expect(product.basePrice).toBeGreaterThan(product.supplierPrice);
      expect(product.baseDemand).toBeGreaterThan(0);
      expect(stageIds).toContain(product.stage);
    }
  });

  it("grows every stage", () => {
    const [kiosk, shop, chain] = stageIds.map((id) => stageDefinitions[id]);
    expect(shop.capacityPerProduct).toBeGreaterThan(kiosk.capacityPerProduct);
    expect(shop.customerFlow).toBe(kiosk.customerFlow * 3);
    expect(chain.maxShops).toBeGreaterThan(shop.maxShops);
    expect(stageRequirements.chain.minCash).toBeGreaterThan(stageRequirements.shop.minCash);
    expect(newShopPrice).toBeGreaterThan(0);
    expect(newShopReserve).toBeGreaterThan(0);
  });

  it("keeps simulation weights consistent", () => {
    expect(simulationConfig.weekdayMultipliers).toHaveLength(gameConfig.daysPerWeek);
    const weights = simulationConfig.quantityWeights.reduce(
      (total, item) => total + item.weight,
      0,
    );
    expect(weights).toBeCloseTo(1);
    expect(simulationConfig.minPriceFactor).toBeLessThan(simulationConfig.maxPriceFactor);
  });

  it("keeps adaptation, automation, accounting and ui limits sane", () => {
    expect(adaptationConfig.alpha).toBeGreaterThan(0);
    expect(adaptationConfig.alpha).toBeLessThan(1);
    expect(adaptationConfig.minFactor).toBeLessThan(adaptationConfig.maxFactor);
    expect(automationConfig.defaultTarget).toBeGreaterThan(automationConfig.defaultThreshold);
    expect(accountingConfig.partialWhenShort).toBe(false);
    expect(uiConfig.pageSize).toBeLessThanOrEqual(uiConfig.maxPageSize);
  });
});
