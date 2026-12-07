import type { Scope } from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";

export type PeriodReport = {
  readonly scope: Scope;
  readonly from: number;
  readonly to: number;
  readonly revenue: Kopecks;
  readonly cogs: Kopecks;
  readonly grossProfit: Kopecks;
  readonly rent: Kopecks;
  readonly salary: Kopecks;
  readonly operatingExpenses: Kopecks;
  readonly result: Kopecks;
  readonly purchases: Kopecks;
  readonly expansion: Kopecks;
  readonly ownerTaken: Kopecks;
  readonly cashStart: Kopecks;
  readonly cashEnd: Kopecks;
  readonly cashFlow: Kopecks;
  readonly cashFlowMatches: boolean;
  readonly salesCount: number;
  readonly unitsSold: number;
  readonly operationsCount: number;
};
