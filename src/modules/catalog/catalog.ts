import { productDefinitions, stageIds, type StageId } from "~/modules/config";

import { UnknownProductError } from "./errors";
import type { Product, ProductId } from "./types";

const products: readonly Product[] = productDefinitions.map((definition, index) => ({
  ...definition,
  sortOrder: index + 1,
}));

const byId = new Map(products.map((product) => [product.id, product]));

export function listProducts(): readonly Product[] {
  return products;
}

export function findProduct(productId: ProductId): Product | undefined {
  return byId.get(productId);
}

export function getProduct(productId: ProductId): Product {
  const product = findProduct(productId);
  if (product === undefined) {
    throw new UnknownProductError(productId);
  }
  return product;
}

export function stageRank(stage: StageId): number {
  return stageIds.indexOf(stage);
}

export function isAvailableAt(product: Product, stage: StageId): boolean {
  return stageRank(product.stage) <= stageRank(stage);
}

export function productsForStage(stage: StageId): readonly Product[] {
  return products.filter((product) => isAvailableAt(product, stage));
}
