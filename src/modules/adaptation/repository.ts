import type { ProductId } from "~/modules/catalog";
import type { ShopId } from "~/modules/inventory";

import type { AdaptationLogEntry, DemandParam } from "./types";

export interface AdaptationRepository {
  find(shopId: ShopId, productId: ProductId): DemandParam | undefined;
  list(shopId: ShopId | null): readonly DemandParam[];
  save(param: DemandParam): void;
  log(entry: Omit<AdaptationLogEntry, "id">): void;
  recent(shopId: ShopId, productId: ProductId, limit: number): readonly AdaptationLogEntry[];
  resets(limit: number): readonly AdaptationLogEntry[];
}
