import type { ProductId } from "~/modules/catalog";
import type { ShopId } from "~/modules/inventory";

import type { Rule } from "./types";

export interface RulesRepository {
  list(shopId: ShopId | null): readonly Rule[];
  find(id: number): Rule | undefined;
  forProduct(shopId: ShopId, productId: ProductId): readonly Rule[];
  insert(rule: Omit<Rule, "id">): Rule;
  save(rule: Rule): void;
  remove(id: number): void;
  count(shopId: ShopId): number;
}
