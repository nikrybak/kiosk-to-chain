import type {
  AdaptationLogEntry,
  AdaptationLogKind,
  AdaptationRepository,
  DemandParam,
} from "~/modules/adaptation";
import type { ShopId } from "~/modules/inventory";

import type { Database, Row } from "./database";
import { int, optionalReal, optionalText, real, text } from "./rows";

function toParam(row: Row): DemandParam {
  return {
    shopId: int(row, "shop_id"),
    productId: text(row, "product_id"),
    base: real(row, "base"),
    demand: real(row, "demand"),
    observations: int(row, "observations"),
    updatedDay: int(row, "updated_day"),
  };
}

function toEntry(row: Row): AdaptationLogEntry {
  return {
    id: int(row, "id"),
    day: int(row, "day"),
    shopId: int(row, "shop_id"),
    productId: optionalText(row, "product_id"),
    kind: text(row, "kind") as AdaptationLogKind,
    observed: optionalReal(row, "observed"),
    demandBefore: optionalReal(row, "demand_before"),
    demandAfter: optionalReal(row, "demand_after"),
  };
}

export class SqliteAdaptationRepository implements AdaptationRepository {
  constructor(private readonly database: Database) {}

  find(shopId: ShopId, productId: string): DemandParam | undefined {
    const row = this.database.get(
      "SELECT * FROM adaptation_params WHERE shop_id = ? AND product_id = ?",
      shopId,
      productId,
    );
    return row === undefined ? undefined : toParam(row);
  }

  list(shopId: ShopId | null): readonly DemandParam[] {
    return this.database
      .all(
        `SELECT a.* FROM adaptation_params a JOIN products p ON p.id = a.product_id
         WHERE ? IS NULL OR a.shop_id = ? ORDER BY a.shop_id, p.sort_order`,
        shopId,
        shopId,
      )
      .map(toParam);
  }

  save(param: DemandParam): void {
    this.database.run(
      `INSERT INTO adaptation_params (shop_id, product_id, base, demand, observations, updated_day)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (shop_id, product_id) DO UPDATE SET base = excluded.base, demand = excluded.demand,
         observations = excluded.observations, updated_day = excluded.updated_day`,
      param.shopId,
      param.productId,
      param.base,
      param.demand,
      param.observations,
      param.updatedDay,
    );
  }

  log(entry: Omit<AdaptationLogEntry, "id">): void {
    this.database.run(
      `INSERT INTO adaptation_log (day, shop_id, product_id, kind, observed, demand_before, demand_after)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      entry.day,
      entry.shopId,
      entry.productId,
      entry.kind,
      entry.observed,
      entry.demandBefore,
      entry.demandAfter,
    );
  }

  recent(shopId: ShopId, productId: string, limit: number): readonly AdaptationLogEntry[] {
    return this.database
      .all(
        `SELECT * FROM adaptation_log WHERE shop_id = ? AND product_id = ? ORDER BY id DESC LIMIT ?`,
        shopId,
        productId,
        limit,
      )
      .map(toEntry);
  }

  resets(limit: number): readonly AdaptationLogEntry[] {
    return this.database
      .all("SELECT * FROM adaptation_log WHERE kind = 'reset' ORDER BY id DESC LIMIT ?", limit)
      .map(toEntry);
  }
}
