import type { ProductId } from "~/modules/catalog";
import type { EventType } from "~/modules/events";
import type { ShopId } from "~/modules/inventory";

export const feedTones = ["gain", "loss", "warn", "rule", "milestone", "info"] as const;

export type FeedTone = (typeof feedTones)[number];

export type FeedEntry = {
  readonly id: number;
  readonly day: number;
  readonly shopId: ShopId | null;
  readonly productId: ProductId | null;
  readonly ruleId: number | null;
  readonly operationId: number | null;
  readonly type: EventType;
  readonly tone: FeedTone;
  readonly title: string;
  readonly text: string;
};
