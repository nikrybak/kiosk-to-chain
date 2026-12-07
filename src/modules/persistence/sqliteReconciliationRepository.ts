import type { OperationType } from "~/modules/ledger";
import { kopecks } from "~/modules/money";
import type {
  JournalLine,
  JournalOperation,
  ReconciliationRepository,
  StoredDailyTotals,
  StoredStock,
  StoredTotals,
} from "~/modules/reconciliation";

import type { Database } from "./database";
import { int, text } from "./rows";
import { toTotals } from "./totalsColumns";

export class SqliteReconciliationRepository implements ReconciliationRepository {
  constructor(private readonly database: Database) {}

  *operations(): Iterable<JournalOperation> {
    for (const row of this.database.iterate(
      "SELECT id, day, shop_id, type, amount, cost, units, cash_before, cash_after FROM operations ORDER BY id",
    )) {
      yield {
        id: int(row, "id"),
        day: int(row, "day"),
        shopId: int(row, "shop_id"),
        type: text(row, "type") as OperationType,
        amount: kopecks(int(row, "amount")),
        cost: kopecks(int(row, "cost")),
        units: int(row, "units"),
        cashBefore: kopecks(int(row, "cash_before")),
        cashAfter: kopecks(int(row, "cash_after")),
      };
    }
  }

  *lines(): Iterable<JournalLine> {
    for (const row of this.database.iterate(
      `SELECT o.shop_id, o.type, l.product_id, l.qty, l.stock_before, l.stock_after
       FROM operation_lines l JOIN operations o ON o.id = l.operation_id ORDER BY l.id`,
    )) {
      yield {
        shopId: int(row, "shop_id"),
        type: text(row, "type") as OperationType,
        productId: text(row, "product_id"),
        qty: int(row, "qty"),
        stockBefore: int(row, "stock_before"),
        stockAfter: int(row, "stock_after"),
      };
    }
  }

  totals(): readonly StoredTotals[] {
    return this.database.all("SELECT * FROM totals ORDER BY scope").map((row) => ({
      scope: int(row, "scope"),
      totals: toTotals(row),
    }));
  }

  dailyTotals(): readonly StoredDailyTotals[] {
    return this.database.all("SELECT * FROM daily_totals ORDER BY scope, day").map((row) => ({
      scope: int(row, "scope"),
      day: int(row, "day"),
      totals: toTotals(row),
    }));
  }

  stock(): readonly StoredStock[] {
    return this.database
      .all("SELECT shop_id, product_id, qty FROM shop_products ORDER BY shop_id, product_id")
      .map((row) => ({
        shopId: int(row, "shop_id"),
        productId: text(row, "product_id"),
        qty: int(row, "qty"),
      }));
  }
}
