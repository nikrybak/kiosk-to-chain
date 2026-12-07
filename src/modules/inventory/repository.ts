import type { ProductId } from "~/modules/catalog";
import type { Page } from "~/modules/paging";

import type { ShopId, StockItem, StockQuery } from "./types";

export interface InventoryRepository {
  find(shopId: ShopId, productId: ProductId): StockItem | undefined;
  listByShop(shopId: ShopId): readonly StockItem[];
  insert(item: StockItem): void;
  save(item: StockItem): void;
  addDemand(shopId: ShopId, productId: ProductId, sold: number, lost: number): void;
  resetDayCounters(shopId: ShopId): void;
  page(query: StockQuery): Page<StockItem>;
}
