import type { ProductId } from "~/modules/catalog";
import type { ShopId } from "~/modules/inventory";
import type { PageRequest } from "~/modules/paging";

export const eventTypes = [
  "purchase_rejected",
  "demand_lost",
  "rule_fired",
  "rule_skipped",
  "day_closed",
  "stage_changed",
  "shop_opened",
  "price_changed",
  "adaptation_reset",
  "expense_unpaid",
] as const;

export type EventType = (typeof eventTypes)[number];

export type EventPayload = Readonly<Record<string, number | string>>;

export type GameEvent = {
  readonly id: number;
  readonly day: number;
  readonly shopId: ShopId | null;
  readonly type: EventType;
  readonly productId: ProductId | null;
  readonly ruleId: number | null;
  readonly operationId: number | null;
  readonly payload: EventPayload;
};

export type NewEvent = Omit<GameEvent, "id" | "productId" | "ruleId" | "operationId" | "shopId"> &
  Partial<Pick<GameEvent, "productId" | "ruleId" | "operationId" | "shopId">>;

export type EventQuery = PageRequest & {
  readonly types: readonly EventType[];
};
