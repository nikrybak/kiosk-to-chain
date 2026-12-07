import type { ProductId } from "~/modules/catalog";
import type { ShopId } from "~/modules/inventory";
import type { OperationType, Scope, Totals } from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";

export type JournalOperation = {
  readonly id: number;
  readonly day: number;
  readonly shopId: ShopId;
  readonly type: OperationType;
  readonly amount: Kopecks;
  readonly cost: Kopecks;
  readonly units: number;
  readonly cashBefore: Kopecks;
  readonly cashAfter: Kopecks;
};

export type JournalLine = {
  readonly shopId: ShopId;
  readonly type: OperationType;
  readonly productId: ProductId;
  readonly qty: number;
  readonly stockBefore: number;
  readonly stockAfter: number;
};

export type StoredTotals = {
  readonly scope: Scope;
  readonly totals: Totals;
};

export type StoredDailyTotals = StoredTotals & {
  readonly day: number;
};

export type StoredStock = {
  readonly shopId: ShopId;
  readonly productId: ProductId;
  readonly qty: number;
};

export const checkUnits = ["money", "count"] as const;

export type CheckUnit = (typeof checkUnits)[number];

export type ReconciliationRow = {
  readonly metric: string;
  readonly scope: Scope;
  readonly unit: CheckUnit;
  readonly byTotals: number;
  readonly byRecords: number;
  readonly difference: number;
  readonly ok: boolean;
};

export type ReconciliationReport = {
  readonly ok: boolean;
  readonly operations: number;
  readonly lines: number;
  readonly days: number;
  readonly rows: readonly ReconciliationRow[];
  readonly mismatches: readonly ReconciliationRow[];
};
