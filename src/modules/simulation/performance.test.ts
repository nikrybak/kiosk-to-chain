import { describe, expect, it } from "vitest";

import { createServices, startGame } from "~/modules/game";
import { logger } from "~/modules/logger";
import { rubles } from "~/modules/money";
import { Database, memoryPath } from "~/modules/persistence";

const budgetMs = 3_000;
const startingCash = rubles(10_000_000);

describe("generator performance", () => {
  it("generates 30 days of a four-shop chain within the time budget", () => {
    logger.setSink(() => undefined);
    let now = 0;
    const chain = createServices(Database.open(memoryPath), { clock: () => (now += 1) });
    startGame(chain, 3, startingCash);
    const state = chain.progression.state();
    chain.progression.save({ ...state, stage: "chain" });
    chain.database.transaction(() => {
      for (let index = 0; index < 3; index += 1) {
        chain.progression.openShop();
      }
    });
    for (const shop of chain.progression.shops()) {
      for (const item of chain.inventory.list(shop.id)) {
        chain.automation.create(
          {
            shopId: shop.id,
            productId: item.productId,
            threshold: 30,
            targetMode: "fixed",
            target: 120,
            coverDays: 3,
            enabled: true,
          },
          1,
          { maxRulesPerShop: 10, capacity: 150 },
        );
      }
    }
    const started = performance.now();
    const summary = chain.database.transaction(() => chain.simulation.generate(30));
    const elapsed = performance.now() - started;
    expect(summary.operations).toBeGreaterThan(9_000);
    expect(summary.elapsedMs).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(budgetMs);
    expect(chain.reconciliation.run(startingCash).ok).toBe(true);
  });
});
