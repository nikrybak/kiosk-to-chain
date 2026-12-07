import type { ProductId } from "~/modules/catalog";
import type { GameEvent } from "~/modules/events";
import type { ShopId } from "~/modules/inventory";
import type { Operation } from "~/modules/ledger";

export const targetModes = ["fixed", "forecast"] as const;

export type TargetMode = (typeof targetModes)[number];

export const skipReasons = ["no_cash", "stock_ok", "capacity"] as const;

export type SkipReason = (typeof skipReasons)[number];

export type RuleInput = {
  readonly shopId: ShopId;
  readonly productId: ProductId;
  readonly threshold: number;
  readonly targetMode: TargetMode;
  readonly target: number;
  readonly coverDays: number;
  readonly enabled: boolean;
};

export type Rule = RuleInput & {
  readonly id: number;
  readonly createdDay: number;
  readonly firedCount: number;
  readonly skippedCount: number;
  readonly lastSkipDay: number | null;
  readonly lastSkipReason: SkipReason | null;
};

export type RuleLimits = {
  readonly maxRulesPerShop: number;
  readonly capacity: number;
};

export type RuleCheck =
  | {
      readonly status: "fired";
      readonly rule: Rule;
      readonly operation: Operation;
      readonly event: GameEvent;
    }
  | {
      readonly status: "skipped";
      readonly rule: Rule;
      readonly reason: SkipReason;
      readonly event: GameEvent | null;
    };
