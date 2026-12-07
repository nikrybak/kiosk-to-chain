import type { ProductId } from "~/modules/catalog";
import type { ShopId } from "~/modules/inventory";

export type DemandParam = {
  readonly shopId: ShopId;
  readonly productId: ProductId;
  readonly base: number;
  readonly demand: number;
  readonly observations: number;
  readonly updatedDay: number;
};

export const adaptationLogKinds = ["observe", "reset"] as const;

export type AdaptationLogKind = (typeof adaptationLogKinds)[number];

export type AdaptationLogEntry = {
  readonly id: number;
  readonly day: number;
  readonly shopId: ShopId;
  readonly productId: ProductId | null;
  readonly kind: AdaptationLogKind;
  readonly observed: number | null;
  readonly demandBefore: number | null;
  readonly demandAfter: number | null;
};
