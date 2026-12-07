import { getProduct, type Product, type ProductId } from "~/modules/catalog";
import { accountingConfig } from "~/modules/config";
import { zero, type Kopecks } from "~/modules/money";
import type { Page } from "~/modules/paging";

import { InvalidPriceError, NotStockedError } from "./errors";
import type { InventoryRepository } from "./repository";
import type { ShopId, StockItem, StockQuery } from "./types";

export class InventoryService {
  constructor(private readonly repository: InventoryRepository) {}

  find(shopId: ShopId, productId: ProductId): StockItem | undefined {
    return this.repository.find(shopId, productId);
  }

  require(shopId: ShopId, productId: ProductId): StockItem {
    const item = this.repository.find(shopId, productId);
    if (item === undefined) {
      throw new NotStockedError(getProduct(productId).name);
    }
    return item;
  }

  list(shopId: ShopId): readonly StockItem[] {
    return this.repository.listByShop(shopId);
  }

  stock(shopId: ShopId, products: readonly Product[]): void {
    for (const product of products) {
      if (this.repository.find(shopId, product.id) === undefined) {
        this.repository.insert({
          shopId,
          productId: product.id,
          price: product.basePrice,
          qty: 0,
          avgCost: zero,
          soldToday: 0,
          lostToday: 0,
        });
      }
    }
  }

  save(item: StockItem): void {
    this.repository.save(item);
  }

  setPrice(shopId: ShopId, productId: ProductId, price: Kopecks): StockItem {
    if (
      !Number.isSafeInteger(price) ||
      price < accountingConfig.minUnitPrice ||
      price > accountingConfig.maxUnitPrice
    ) {
      throw new InvalidPriceError();
    }
    const item = { ...this.require(shopId, productId), price };
    this.repository.save(item);
    return item;
  }

  countDemand(item: StockItem, sold: number, lost: number): StockItem {
    const next = { ...item, soldToday: item.soldToday + sold, lostToday: item.lostToday + lost };
    this.repository.save(next);
    return next;
  }

  resetDay(shopId: ShopId): void {
    this.repository.resetDayCounters(shopId);
  }

  page(query: StockQuery): Page<StockItem> {
    return this.repository.page(query);
  }
}
