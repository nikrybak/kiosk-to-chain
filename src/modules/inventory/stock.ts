import { getProduct } from "~/modules/catalog";
import { add, divideRound, multiply, zero, type Kopecks } from "~/modules/money";

import { CapacityError, InvalidQuantityError, OutOfStockError } from "./errors";
import type { StockItem } from "./types";

export function assertQuantity(qty: number): void {
  if (!Number.isSafeInteger(qty) || qty <= 0) {
    throw new InvalidQuantityError();
  }
}

export function freeSpace(item: StockItem, capacity: number): number {
  return Math.max(0, capacity - item.qty);
}

export function assertFits(item: StockItem, qty: number, capacity: number): void {
  if (qty > freeSpace(item, capacity)) {
    throw new CapacityError(getProduct(item.productId).name, capacity, freeSpace(item, capacity));
  }
}

export function averageCost(item: StockItem, qty: number, unitCost: Kopecks): Kopecks {
  const value = add(multiply(item.avgCost, item.qty), multiply(unitCost, qty));
  return divideRound(value, item.qty + qty);
}

export function receive(item: StockItem, qty: number, unitCost: Kopecks): StockItem {
  assertQuantity(qty);
  return { ...item, qty: item.qty + qty, avgCost: averageCost(item, qty, unitCost) };
}

export function issue(item: StockItem, qty: number): StockItem {
  assertQuantity(qty);
  if (qty > item.qty) {
    throw new OutOfStockError(getProduct(item.productId).name, qty, item.qty);
  }
  return { ...item, qty: item.qty - qty, avgCost: item.qty === qty ? zero : item.avgCost };
}

export function stockValue(item: StockItem): Kopecks {
  return multiply(item.avgCost, item.qty);
}
