import type { ProductId } from "~/modules/catalog";
import type { ShopId } from "~/modules/inventory";
import type { Kopecks } from "~/modules/money";
import type { PageRequest } from "~/modules/paging";

export const operationTypes = [
  "purchase",
  "sale",
  "rent",
  "salary",
  "expansion",
  "withdrawal",
] as const;

export type OperationType = (typeof operationTypes)[number];

export const goodsOperationTypes = ["purchase", "sale"] as const;

export type GoodsOperationType = (typeof goodsOperationTypes)[number];

export type MoneyOperationType = Exclude<OperationType, GoodsOperationType>;

export const operationSources = ["player", "simulation", "automation", "system"] as const;

export type OperationSource = (typeof operationSources)[number];

export type Scope = number;

export const networkScope: Scope = 0;

export type ScopePair = readonly [Scope, Scope];

export type LineDraft = {
  readonly productId: ProductId;
  readonly qty: number;
  readonly unitPrice: Kopecks;
};

type DraftBase = {
  readonly day: number;
  readonly shopId: ShopId;
  readonly source: OperationSource;
  readonly ruleId: number | null;
};

export type GoodsDraft = DraftBase & {
  readonly type: GoodsOperationType;
  readonly lines: readonly LineDraft[];
};

export type MoneyDraft = DraftBase & {
  readonly type: MoneyOperationType;
  readonly amount: Kopecks;
};

export type OperationDraft = GoodsDraft | MoneyDraft;

export type OperationLine = {
  readonly productId: ProductId;
  readonly qty: number;
  readonly unitPrice: Kopecks;
  readonly unitCost: Kopecks;
  readonly stockBefore: number;
  readonly stockAfter: number;
};

export type Operation = {
  readonly id: number;
  readonly day: number;
  readonly shopId: ShopId;
  readonly type: OperationType;
  readonly source: OperationSource;
  readonly ruleId: number | null;
  readonly amount: Kopecks;
  readonly cost: Kopecks;
  readonly units: number;
  readonly cashBefore: Kopecks;
  readonly cashAfter: Kopecks;
  readonly lines: readonly OperationLine[];
};

export type NewOperation = Omit<Operation, "id">;

export const moneyTotalFields = [
  "cash",
  "ownerTaken",
  "revenue",
  "cogs",
  "purchases",
  "rent",
  "salary",
  "expansion",
] as const;

export const countTotalFields = [
  "salesCount",
  "operationsCount",
  "unitsSold",
  "unitsPurchased",
] as const;

export type MoneyTotalField = (typeof moneyTotalFields)[number];

export type CountTotalField = (typeof countTotalFields)[number];

export type Totals = Readonly<Record<MoneyTotalField, Kopecks>> &
  Readonly<Record<CountTotalField, number>>;

export type OperationQuery = PageRequest & {
  readonly shopId: ShopId | null;
  readonly types: readonly OperationType[];
  readonly sources: readonly OperationSource[];
  readonly dayFrom: number | null;
  readonly dayTo: number | null;
  readonly search: string;
};
