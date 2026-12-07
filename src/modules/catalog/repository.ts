import type { Product } from "./types";

export interface CatalogRepository {
  upsertAll(products: readonly Product[]): void;
}
