import { subtractTotals, type Scope, type Totals } from "~/modules/ledger";
import { add, subtract, sum } from "~/modules/money";

import type { PeriodReport } from "./types";

export function buildReport(
  scope: Scope,
  from: number,
  to: number,
  start: Totals,
  end: Totals,
): PeriodReport {
  const period = subtractTotals(end, start);
  const grossProfit = subtract(period.revenue, period.cogs);
  const operatingExpenses = add(period.rent, period.salary);
  const cashFlow = subtract(
    period.revenue,
    sum([period.purchases, period.rent, period.salary, period.expansion, period.ownerTaken]),
  );
  return {
    scope,
    from,
    to,
    revenue: period.revenue,
    cogs: period.cogs,
    grossProfit,
    rent: period.rent,
    salary: period.salary,
    operatingExpenses,
    result: subtract(grossProfit, operatingExpenses),
    purchases: period.purchases,
    expansion: period.expansion,
    ownerTaken: period.ownerTaken,
    cashStart: start.cash,
    cashEnd: end.cash,
    cashFlow,
    cashFlowMatches: cashFlow === period.cash,
    salesCount: period.salesCount,
    unitsSold: period.unitsSold,
    operationsCount: period.operationsCount,
  };
}
