import { beforeEach, describe, expect, it } from "vitest";

import { listProducts, productsForStage } from "~/modules/catalog";
import { logger } from "~/modules/logger";
import {
  Database,
  memoryPath,
  SqliteAdaptationRepository,
  SqliteCatalogRepository,
} from "~/modules/persistence";

import { AdaptationService, clampDemand, roundDemand, smooth } from ".";

describe("demand smoothing", () => {
  it("moves a quarter of the way to the observation", () => {
    expect(smooth(10, 14, 10)).toBe(11);
    expect(smooth(10, 2, 10)).toBe(8);
  });

  it("stays inside the corridor around the base", () => {
    expect(clampDemand(100, 10)).toBe(50);
    expect(clampDemand(0, 10)).toBe(2);
    expect(smooth(2, 0, 10)).toBe(2);
    expect(roundDemand(1.23456)).toBe(1.235);
  });
});

describe("AdaptationService", () => {
  let service: AdaptationService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    const database = Database.open(memoryPath);
    new SqliteCatalogRepository(database).upsertAll(listProducts());
    database.run(
      "INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1), (2, 'Точка', 1)",
    );
    service = new AdaptationService(new SqliteAdaptationRepository(database));
    service.track(1, productsForStage("kiosk"), 1);
  });

  it("starts every product at its base demand once", () => {
    service.track(1, productsForStage("shop"), 4);
    expect(service.params(1)).toHaveLength(10);
    expect(service.params(1)[0]).toMatchObject({
      productId: "water",
      base: 14,
      demand: 14,
      observations: 0,
    });
    expect(service.params(null)).toHaveLength(10);
    expect(service.demand(1, "water")).toBe(14);
    expect(service.demand(2, "water")).toBe(0);
  });

  it("learns from observations and logs every change", () => {
    service.observe(1, "water", 22, 1);
    const param = service.observe(1, "water", 22, 2);
    expect(param).toMatchObject({ demand: 17.5, observations: 2, updatedDay: 2 });
    expect(
      service
        .recent(1, "water")
        .map((entry) => [entry.day, entry.observed, entry.demandBefore, entry.demandAfter]),
    ).toEqual([
      [2, 22, 16, 17.5],
      [1, 22, 14, 16],
    ]);
    expect(service.observe(2, "water", 5, 1)).toBeNull();
  });

  it("resets weights to the base without touching the log of observations", () => {
    service.track(2, productsForStage("kiosk"), 1);
    service.observe(1, "gum", 30, 1);
    expect(service.lastReset()).toBeNull();
    expect(service.reset(5)).toBe(10);
    expect(service.demand(1, "gum")).toBe(10);
    expect(service.params(1)[1]).toMatchObject({ observations: 0, updatedDay: 5 });
    expect(service.recent(1, "gum")).toHaveLength(1);
    expect(service.lastReset()).toMatchObject({
      day: 5,
      kind: "reset",
      productId: null,
      observed: null,
    });
  });
});
