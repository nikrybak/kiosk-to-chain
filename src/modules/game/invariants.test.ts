import { describe, expect, it } from "vitest";

import { productsForStage } from "~/modules/catalog";
import { isDomainError } from "~/modules/errors";
import { networkScope } from "~/modules/ledger";
import { logger } from "~/modules/logger";
import { rubles } from "~/modules/money";
import { memoryPath } from "~/modules/persistence";
import { createRng, type Rng } from "~/modules/random";

import { Game } from ".";

const scenarios = 200;
const actionsPerScenario = 15;
const timeoutMs = 60_000;

type Action = (game: Game, rng: Rng) => unknown;

const actions: readonly Action[] = [
  (game, rng) => game.purchase({ shopId: 1, items: [pickItem(game, rng)] }),
  (game) => game.purchase({ shopId: 1, items: game.suggestPurchase(1) }),
  (game) => game.serveCustomer(1),
  (game, rng) => game.sell(1, pickItem(game, rng).productId, rng.int(1, 4)),
  (game) => game.nextDay(),
  (game, rng) => game.generate(rng.int(1, 3)),
  (game, rng) => game.withdraw(rubles(rng.int(10, 3_000))),
  (game, rng) =>
    game.setPrice({
      shopId: 1,
      productId: pickItem(game, rng).productId,
      price: rubles(rng.int(5, 200)),
    }),
  (game, rng) =>
    game.createRule({
      shopId: 1,
      productId: pickItem(game, rng).productId,
      threshold: rng.int(1, 10),
      targetMode: rng.int(0, 1) === 0 ? "fixed" : "forecast",
      target: rng.int(11, 40),
      coverDays: rng.int(1, 5),
      enabled: true,
    }),
  (game) => game.resetAdaptation(),
  (game) => game.advance(),
];

function pickItem(game: Game, rng: Rng) {
  const products = productsForStage(game.view().state.stage);
  return { productId: products[rng.int(0, products.length - 1)].id, qty: rng.int(1, 30) };
}

function runScenario(seed: number) {
  const game = Game.open(memoryPath);
  game.newGame(seed);
  const rng = createRng(seed);
  for (let step = 0; step < actionsPerScenario; step += 1) {
    try {
      actions[rng.int(0, actions.length - 1)](game, rng);
    } catch (error) {
      if (!isDomainError(error)) {
        throw error;
      }
    }
  }
  const view = game.view();
  const report = game.reconcile();
  const whole = game.report(networkScope, 1, view.state.day);
  const stock = view.shops.flatMap((shop) => shop.stock.map((item) => item.qty));
  game.close();
  return { view, report, whole, stock };
}

describe("game invariants", () => {
  it(
    `hold for ${scenarios} random seeded games played through the facade`,
    () => {
      logger.setSink(() => undefined);
      for (let seed = 1; seed <= scenarios; seed += 1) {
        const { view, report, whole, stock } = runScenario(seed);
        expect(report.mismatches, `seed ${seed}`).toEqual([]);
        expect(view.network.cash).toBeGreaterThanOrEqual(0);
        expect(stock.every((qty) => qty >= 0)).toBe(true);
        expect(whole.revenue).toBe(view.network.revenue);
        expect(whole.ownerTaken).toBe(view.network.ownerTaken);
        expect(whole.cashEnd).toBe(view.network.cash);
        expect(whole.cashFlowMatches).toBe(true);
      }
      logger.resetSink();
    },
    timeoutMs,
  );
});
