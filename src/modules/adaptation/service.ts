import type { Product, ProductId } from "~/modules/catalog";
import { adaptationConfig } from "~/modules/config";
import type { ShopId } from "~/modules/inventory";

import type { AdaptationRepository } from "./repository";
import { smooth } from "./smoothing";
import type { AdaptationLogEntry, DemandParam } from "./types";

export class AdaptationService {
  constructor(private readonly repository: AdaptationRepository) {}

  track(shopId: ShopId, products: readonly Product[], day: number): void {
    for (const product of products) {
      if (this.repository.find(shopId, product.id) === undefined) {
        this.repository.save({
          shopId,
          productId: product.id,
          base: product.baseDemand,
          demand: product.baseDemand,
          observations: 0,
          updatedDay: day,
        });
      }
    }
  }

  demand(shopId: ShopId, productId: ProductId): number {
    return this.repository.find(shopId, productId)?.demand ?? 0;
  }

  params(shopId: ShopId | null): readonly DemandParam[] {
    return this.repository.list(shopId);
  }

  observe(shopId: ShopId, productId: ProductId, observed: number, day: number): DemandParam | null {
    const param = this.repository.find(shopId, productId);
    if (param === undefined) {
      return null;
    }
    const next = {
      ...param,
      demand: smooth(param.demand, observed, param.base),
      observations: param.observations + 1,
      updatedDay: day,
    };
    this.repository.save(next);
    this.repository.log({
      day,
      shopId,
      productId,
      kind: "observe",
      observed,
      demandBefore: param.demand,
      demandAfter: next.demand,
    });
    return next;
  }

  reset(day: number): number {
    const params = this.repository.list(null);
    for (const param of params) {
      this.repository.save({ ...param, demand: param.base, observations: 0, updatedDay: day });
    }
    for (const shopId of new Set(params.map((param) => param.shopId))) {
      this.repository.log({
        day,
        shopId,
        productId: null,
        kind: "reset",
        observed: null,
        demandBefore: null,
        demandAfter: null,
      });
    }
    return params.length;
  }

  recent(shopId: ShopId, productId: ProductId): readonly AdaptationLogEntry[] {
    return this.repository.recent(shopId, productId, adaptationConfig.recentObservations);
  }

  lastReset(): AdaptationLogEntry | null {
    return this.repository.resets(1).at(0) ?? null;
  }
}
