import type { CatalogRepository, Product } from "~/modules/catalog";
import { searchKey } from "~/modules/paging";

import type { Database } from "./database";

export class SqliteCatalogRepository implements CatalogRepository {
  constructor(private readonly database: Database) {}

  upsertAll(products: readonly Product[]): void {
    for (const product of products) {
      this.database.run(
        `INSERT INTO products (id, name, search_key, unit, supplier_price, base_price, base_demand, stage, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, search_key = excluded.search_key,
           unit = excluded.unit, supplier_price = excluded.supplier_price, base_price = excluded.base_price,
           base_demand = excluded.base_demand, stage = excluded.stage, sort_order = excluded.sort_order`,
        product.id,
        product.name,
        searchKey(product.name),
        product.unit,
        product.supplierPrice,
        product.basePrice,
        product.baseDemand,
        product.stage,
        product.sortOrder,
      );
    }
  }
}
