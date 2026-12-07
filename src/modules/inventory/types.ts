import type { ProductId } from "~/modules/catalog";
import type { Kopecks } from "~/modules/money";
import type { PageRequest } from "~/modules/paging";

export type ShopId = number;

export type StockItem = {
  readonly shopId: ShopId;
  readonly productId: ProductId;
  readonly price: Kopecks;
  readonly qty: number;
  readonly avgCost: Kopecks;
  readonly soldToday: number;
  readonly lostToday: number;
};

export const stockFilters = ["all", "low", "out"] as const;

export type StockFilter = (typeof stockFilters)[number];

export type StockQuery = PageRequest & {
  readonly shopId: ShopId | null;
  readonly search: string;
  readonly filter: StockFilter;
  readonly lowThreshold: number;
};
