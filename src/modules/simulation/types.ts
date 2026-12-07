import type { RuleCheck } from "~/modules/automation";
import type { ProductId } from "~/modules/catalog";
import type { GameEvent } from "~/modules/events";
import type { ShopId } from "~/modules/inventory";
import type { Operation } from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";

export type Offer = {
  readonly productId: ProductId;
  readonly demand: number;
  readonly basePrice: Kopecks;
  readonly price: Kopecks;
};

export type Wish = {
  readonly productId: ProductId;
  readonly qty: number;
};

export type CustomerOutcome = {
  readonly shopId: ShopId;
  readonly index: number;
  readonly productId: ProductId | null;
  readonly wanted: number;
  readonly sold: number;
  readonly lost: number;
  readonly operation: Operation | null;
  readonly lostEvent: GameEvent | null;
  readonly checks: readonly RuleCheck[];
};

export type SaleOutcome = {
  readonly operation: Operation;
  readonly checks: readonly RuleCheck[];
};

export type DaySummary = {
  readonly day: number;
  readonly customers: number;
  readonly sales: number;
  readonly unitsSold: number;
  readonly unitsLost: number;
  readonly rulesFired: number;
  readonly rulesSkipped: number;
  readonly operations: number;
  readonly revenue: Kopecks;
  readonly result: Kopecks;
  readonly unpaid: Kopecks;
};

export type GenerationSummary = {
  readonly days: number;
  readonly fromDay: number;
  readonly toDay: number;
  readonly customers: number;
  readonly sales: number;
  readonly unitsSold: number;
  readonly unitsLost: number;
  readonly rulesFired: number;
  readonly rulesSkipped: number;
  readonly operations: number;
  readonly revenue: Kopecks;
  readonly result: Kopecks;
  readonly cashBefore: Kopecks;
  readonly cashAfter: Kopecks;
  readonly elapsedMs: number;
};
