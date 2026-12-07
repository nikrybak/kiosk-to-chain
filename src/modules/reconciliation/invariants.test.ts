import { describe, expect, it } from "vitest";

import { listProducts, productsForStage } from "~/modules/catalog";
import { stageDefinitions } from "~/modules/config";
import { isDomainError } from "~/modules/errors";
import { EventService } from "~/modules/events";
import { InventoryService } from "~/modules/inventory";
import { LedgerService, networkScope, PurchaseService } from "~/modules/ledger";
import { logger } from "~/modules/logger";
import { kopecks, rubles } from "~/modules/money";
import {
  Database,
  memoryPath,
  SqliteCatalogRepository,
  SqliteEventsRepository,
  SqliteInventoryRepository,
  SqliteLedgerRepository,
  SqliteReconciliationRepository,
} from "~/modules/persistence";
import { createRng } from "~/modules/random";
import { ReportService } from "~/modules/reports";

import { ReconciliationService } from ".";

const scenarios = 200;
const actionsPerScenario = 40;
const startingCash = rubles(5_000);
const shops = [1, 2];
const terms = { capacity: stageDefinitions.shop.capacityPerProduct, discountPercent: 8 };

function runScenario(seed: number) {
  const database = Database.open(memoryPath);
  new SqliteCatalogRepository(database).upsertAll(listProducts());
  database.run("INSERT INTO shops (id, name, opened_day) VALUES (1, 'Ларёк', 1), (2, 'Точка', 1)");
  const inventory = new InventoryService(new SqliteInventoryRepository(database));
  const ledger = new LedgerService(new SqliteLedgerRepository(database), inventory);
  const purchases = new PurchaseService(
    ledger,
    inventory,
    new EventService(new SqliteEventsRepository(database)),
  );
  const reconciliation = new ReconciliationService(new SqliteReconciliationRepository(database));
  const reports = new ReportService(ledger);
  ledger.openScope(networkScope, 0, startingCash);
  for (const shopId of shops) {
    inventory.stock(shopId, productsForStage("shop"));
    ledger.openScope(shopId, 0, kopecks(0));
  }
  const products = productsForStage("shop");
  const rng = createRng(seed);
  let day = 1;
  for (let step = 0; step < actionsPerScenario; step += 1) {
    const shopId = shops[rng.int(0, shops.length - 1)];
    const product = products[rng.int(0, products.length - 1)];
    const action = rng.int(0, 5);
    const base = { day, shopId, source: "player", ruleId: null } as const;
    database.transaction(() => {
      try {
        if (action === 0 || action === 1) {
          purchases.purchase(
            { ...base, items: [{ productId: product.id, qty: rng.int(1, 30) }] },
            terms,
          );
        } else if (action === 2) {
          const item = inventory.require(shopId, product.id);
          ledger.post({
            ...base,
            type: "sale",
            lines: [{ productId: item.productId, qty: rng.int(1, 6), unitPrice: item.price }],
          });
        } else if (action === 3) {
          ledger.post({ ...base, type: "rent", amount: rubles(rng.int(50, 400)) });
        } else if (action === 4) {
          ledger.post({ ...base, type: "withdrawal", amount: rubles(rng.int(10, 900)) });
        } else {
          day += 1;
        }
      } catch (error) {
        if (!isDomainError(error)) {
          throw error;
        }
      }
    });
  }
  const report = reconciliation.run(startingCash);
  const network = ledger.totals(networkScope);
  const whole = reports.period(networkScope, 1, day);
  const negativeStock = database.get("SELECT COUNT(*) AS n FROM shop_products WHERE qty < 0");
  database.close();
  return { report, network, whole, negativeStock };
}

describe("accounting invariants", () => {
  it(`holds for ${scenarios} random seeded scenarios`, () => {
    logger.setSink(() => undefined);
    for (let seed = 1; seed <= scenarios; seed += 1) {
      const { report, network, whole, negativeStock } = runScenario(seed);
      expect(report.mismatches, `seed ${seed}`).toEqual([]);
      expect(report.ok).toBe(true);
      expect(network.cash).toBeGreaterThanOrEqual(0);
      expect(negativeStock).toEqual({ n: 0 });
      expect(whole.revenue).toBe(network.revenue);
      expect(whole.ownerTaken).toBe(network.ownerTaken);
      expect(whole.cashEnd).toBe(network.cash);
      expect(whole.cashFlowMatches).toBe(true);
    }
  });
});
